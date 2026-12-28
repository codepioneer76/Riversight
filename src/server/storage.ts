import { existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { ThresholdMetric } from '@/config/demoThresholds';
import type { Nature } from '@/lib/datasets/dataset';
import type { Submission } from '@/lib/api/observations';
import type { HealthReport, SenderInfo, ServerEvent, ServerFault, SnapshotInfo, StoredSeries, WriteLogEntry } from '@/lib/api/storageTypes';
import { sqlite, type Database } from './config';

export interface AddResult { added: number; repeated: number; /** Readings refused because another value is already stored for that time. */ conflicts: Array<{ metric: ThresholdMetric; time: number; stored: number; sent: number }> }
export class StorageConflict extends Error {}

export const STORAGE_LIMITS = { series: 500, snapshots: 50, readings: 50_000, events: 5000, log: 5000, senders: 100, health: 20_000, faults: 500 } as const;

/**
 * The database, one step after another. A step is never changed once it has been released: a file made by any earlier
 * version is brought up to date by the steps it has not had. `user_version` counts the steps that were taken.
 */
export interface Upgrade { what: string; sql: string }
export const UPGRADES: readonly Upgrade[] = [
  { what: 'Readings, and copies of browsers', sql: `
CREATE TABLE IF NOT EXISTS series (id INTEGER PRIMARY KEY, station TEXT NOT NULL, metric TEXT NOT NULL, unit TEXT NOT NULL, nature TEXT NOT NULL, source TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE (station, metric));
CREATE TABLE IF NOT EXISTS reading (seq INTEGER PRIMARY KEY AUTOINCREMENT, series INTEGER NOT NULL REFERENCES series(id) ON DELETE CASCADE, time INTEGER NOT NULL, value REAL NOT NULL, received INTEGER NOT NULL, UNIQUE (series, time));
CREATE TABLE IF NOT EXISTS snapshot (id TEXT PRIMARY KEY, name TEXT NOT NULL, version TEXT NOT NULL, created INTEGER NOT NULL, bytes INTEGER NOT NULL, body TEXT NOT NULL);` },
  { what: 'Rules judged on the server, silent stations, and a log of writes', sql: `
CREATE TABLE setting (name TEXT PRIMARY KEY, body TEXT NOT NULL, saved INTEGER NOT NULL);
CREATE TABLE judged (series INTEGER PRIMARY KEY REFERENCES series(id) ON DELETE CASCADE, state TEXT NOT NULL, upto INTEGER NOT NULL);
CREATE TABLE event (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, station TEXT NOT NULL, metric TEXT, state TEXT NOT NULL, previous TEXT NOT NULL, value REAL, unit TEXT NOT NULL, limit_value REAL, rule TEXT NOT NULL, basis TEXT NOT NULL, nature TEXT NOT NULL, time INTEGER NOT NULL, noticed INTEGER NOT NULL, delivery TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0);
CREATE TABLE silence (station TEXT PRIMARY KEY, since INTEGER NOT NULL);
CREATE TABLE write_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, action TEXT NOT NULL, station TEXT NOT NULL, sender TEXT NOT NULL, result TEXT NOT NULL);` },
  { what: 'Senders with a key of their own, what devices report about themselves, and faults of the program', sql: `
CREATE TABLE sender (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, mark TEXT NOT NULL UNIQUE, station TEXT, created INTEGER NOT NULL, used INTEGER, ended INTEGER);
ALTER TABLE write_log ADD COLUMN proven INTEGER NOT NULL DEFAULT 0;
CREATE TABLE health (id INTEGER PRIMARY KEY AUTOINCREMENT, station TEXT NOT NULL, received INTEGER NOT NULL, clock INTEGER, volts REAL, percent REAL, signal REAL, celsius REAL, note TEXT NOT NULL, sender TEXT NOT NULL);
CREATE INDEX health_station ON health (station, id);
CREATE TABLE fault (id INTEGER PRIMARY KEY AUTOINCREMENT, message TEXT NOT NULL, page TEXT NOT NULL, version TEXT NOT NULL, browser TEXT NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL, times INTEGER NOT NULL, UNIQUE (message, page, version, browser));` },
];

const text = (v: unknown) => String(v), num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

const senderFrom = (r: Record<string, unknown>): SenderInfo => ({ id: Number(r.id), name: text(r.name), station: r.station === null ? null : text(r.station), created: Number(r.created), used: num(r.used), ended: num(r.ended) });

/** One file, opened once. Every statement takes its values as parameters, never as part of the SQL text. */
export class Storage {
  private readonly db: Database;
  /** Where the old file was copied to before an upgrade, or null when there was none. */
  readonly copiedTo: string | null = null;
  constructor(private readonly file: string, upgrades: readonly Upgrade[] = UPGRADES) {
    if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
    this.db = new (sqlite()!.DatabaseSync)(file);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    const version = Number(this.db.prepare('PRAGMA user_version').get()?.user_version ?? 0);
    if (version > upgrades.length) { this.db.close(); throw new Error('The database was made by a newer version of RIVERSIGHT.'); }
    if (version === upgrades.length) return;
    // A file that already holds something is copied before it is changed. The upgrade is one transaction: it happens wholly or not at all.
    if (version > 0 && file !== ':memory:') {
      const base = `${file}.before-step-${upgrades.length}`;
      this.copiedTo = existsSync(base) ? `${base}-${Date.now()}` : base;
      this.db.prepare('VACUUM INTO ?').run(this.copiedTo);
    }
    try { this.all(() => { for (let i = version; i < upgrades.length; i++) this.db.exec(`${upgrades[i].sql}\nPRAGMA user_version = ${i + 1};`); }); } catch (e) { this.db.close(); throw e; }
  }
  version(): number { return Number(this.db.prepare('PRAGMA user_version').get()!.user_version); }
  close() { this.db.close(); }
  bytes(): number { try { return this.file === ':memory:' ? 0 : statSync(this.file).size; } catch { return 0; } }

  private all<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try { const r = work(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }

  /** Counting takes time when there are millions of readings, and every open page asks every few seconds. Kept until something is written. */
  private counted: StoredSeries[] | null = null;
  series(): StoredSeries[] { return (this.counted ??= this.countSeries()); }
  /** One series, counted alone. */
  oneSeries(id: number): StoredSeries | null { return this.counted?.find((s) => s.id === id) ?? this.countSeries(id)[0] ?? null; }
  private countSeries(id?: number): StoredSeries[] {
    const one = id === undefined ? '' : 'WHERE s.id = ?';
    return this.db.prepare(`SELECT s.id, s.station, s.metric, s.unit, s.nature, s.source, COUNT(r.seq) AS n, MIN(r.time) AS first, MAX(r.time) AS last, MAX(r.received) AS received
      FROM series s LEFT JOIN reading r ON r.series = s.id ${one} GROUP BY s.id ORDER BY s.station, s.id`).all(...(id === undefined ? [] : [id]))
      .map((r) => ({ id: Number(r.id), station: text(r.station), metric: text(r.metric) as ThresholdMetric, unit: text(r.unit), nature: text(r.nature) as Nature, source: text(r.source), count: Number(r.n), first: num(r.first), last: num(r.last), received: num(r.received) }));
  }

  /** The series without counting their readings, which stays quick when there are millions. */
  heads(): Array<Pick<StoredSeries, 'id' | 'station' | 'metric' | 'unit' | 'nature' | 'last'>> {
    return this.db.prepare('SELECT s.id, s.station, s.metric, s.unit, s.nature, (SELECT MAX(time) FROM reading WHERE series = s.id) AS last FROM series s ORDER BY s.id').all()
      .map((r) => ({ id: Number(r.id), station: text(r.station), metric: text(r.metric) as ThresholdMetric, unit: text(r.unit), nature: text(r.nature) as Nature, last: num(r.last) }));
  }

  /** Stores a checked submission, wholly or not at all. A value already stored is never replaced. */
  add(s: Submission, now: number): AddResult {
    this.counted = null;
    return this.all(() => {
      const ids = new Map<ThresholdMetric, number>();
      for (const [metric, unit] of s.units) {
        const old = this.db.prepare('SELECT id, unit, nature, source FROM series WHERE station = ? AND metric = ?').get(s.station, metric);
        if (old) {
          if (text(old.unit) !== unit) throw new StorageConflict(`${metric} of ${s.station} is stored in ${text(old.unit)}. Send it in that unit.`);
          if (text(old.nature) !== s.nature) throw new StorageConflict(`${metric} of ${s.station} is stored as "${text(old.nature)}". Readings of another nature need another station code.`);
          ids.set(metric, Number(old.id));
          continue;
        }
        if (Number(this.db.prepare('SELECT COUNT(*) AS n FROM series').get()!.n) >= STORAGE_LIMITS.series) throw new StorageConflict(`At most ${STORAGE_LIMITS.series} series can be stored.`);
        ids.set(metric, Number(this.db.prepare('INSERT INTO series (station, metric, unit, nature, source, created) VALUES (?, ?, ?, ?, ?, ?)').run(s.station, metric, unit, s.nature, s.source, now).lastInsertRowid));
      }
      const find = this.db.prepare('SELECT value FROM reading WHERE series = ? AND time = ?'), put = this.db.prepare('INSERT INTO reading (series, time, value, received) VALUES (?, ?, ?, ?)');
      const out: AddResult = { added: 0, repeated: 0, conflicts: [] };
      for (const r of s.readings) {
        const id = ids.get(r.metric)!, old = find.get(id, r.time);
        if (!old) { put.run(id, r.time, r.value, now); out.added++; } else if (Number(old.value) === r.value) out.repeated++; else out.conflicts.push({ metric: r.metric, time: r.time, stored: Number(old.value), sent: r.value });
      }
      return out;
    });
  }

  /** The newest readings of one series within a period, oldest first. */
  readings(series: number, o: { from: number; to: number; limit: number }): Array<[time: number, value: number]> {
    return this.db.prepare('SELECT time, value FROM reading WHERE series = ? AND time BETWEEN ? AND ? ORDER BY time DESC LIMIT ?').all(series, o.from, o.to, o.limit).map((r): [number, number] => [Number(r.time), Number(r.value)]).reverse();
  }
  /** What arrived after a reading that the caller already has. */
  after(seq: number, limit: number): Array<{ seq: number; series: number; time: number; value: number }> {
    return this.db.prepare('SELECT seq, series, time, value FROM reading WHERE seq > ? ORDER BY seq LIMIT ?').all(seq, limit).map((r) => ({ seq: Number(r.seq), series: Number(r.series), time: Number(r.time), value: Number(r.value) }));
  }
  newestSeq(): number { return Number(this.db.prepare('SELECT COALESCE(MAX(seq), 0) AS n FROM reading').get()!.n); }
  removeSeries(id: number): boolean { this.counted = null; return Number(this.db.prepare('DELETE FROM series WHERE id = ?').run(id).changes) > 0; }

  snapshots(): SnapshotInfo[] { return this.db.prepare('SELECT id, name, version, created, bytes FROM snapshot ORDER BY created DESC').all().map((r) => ({ id: text(r.id), name: text(r.name), version: text(r.version), createdAt: Number(r.created), bytes: Number(r.bytes) })); }
  snapshot(id: string): string | null { const r = this.db.prepare('SELECT body FROM snapshot WHERE id = ?').get(id); return r ? text(r.body) : null; }
  addSnapshot(s: { id: string; name: string; version: string; body: string }, now: number) {
    if (this.snapshots().length >= STORAGE_LIMITS.snapshots) throw new StorageConflict(`At most ${STORAGE_LIMITS.snapshots} copies can be kept. Delete one first.`);
    this.db.prepare('INSERT INTO snapshot (id, name, version, created, bytes, body) VALUES (?, ?, ?, ?, ?, ?)').run(s.id, s.name, s.version, now, Buffer.byteLength(s.body), s.body);
  }
  /* ---------- rules, events and the log ---------- */

  setting(name: string): { body: string; saved: number } | null { const r = this.db.prepare('SELECT body, saved FROM setting WHERE name = ?').get(name); return r ? { body: text(r.body), saved: Number(r.saved) } : null; }
  saveSetting(name: string, body: string, now: number) { this.db.prepare('INSERT INTO setting (name, body, saved) VALUES (?, ?, ?) ON CONFLICT (name) DO UPDATE SET body = excluded.body, saved = excluded.saved').run(name, body, now); }
  /** The state a series was left in, and the time up to which it was judged. */
  judged(series: number): { state: string; upto: number } | null { const r = this.db.prepare('SELECT state, upto FROM judged WHERE series = ?').get(series); return r ? { state: text(r.state), upto: Number(r.upto) } : null; }
  saveJudged(series: number, state: string, upto: number) { this.db.prepare('INSERT INTO judged (series, state, upto) VALUES (?, ?, ?) ON CONFLICT (series) DO UPDATE SET state = excluded.state, upto = excluded.upto').run(series, state, upto); }
  /** Rules changed, so every series is judged afresh from its next reading on. */
  forgetJudged() { this.db.exec('DELETE FROM judged'); }
  /** Time of the newest reading among those that had arrived when `seq` was the last one. */
  newestAt(series: number, seq: number): number | null { const r = this.db.prepare('SELECT time FROM reading WHERE series = ? AND seq <= ? ORDER BY time DESC LIMIT 1').get(series, seq); return r ? Number(r.time) : null; }
  /** The last readings up to a time, oldest first. */
  before(series: number, time: number, count: number): Array<[time: number, value: number]> { return this.readings(series, { from: -8.64e15, to: time, limit: count }); }

  addEvent(e: Omit<ServerEvent, 'id'>) {
    this.db.prepare('INSERT INTO event (kind, station, metric, state, previous, value, unit, limit_value, rule, basis, nature, time, noticed, delivery) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(e.kind, e.station, e.metric, e.state, e.previous, e.value, e.unit, e.limit, e.rule, e.basis, e.nature, e.time, e.noticed, e.delivery);
    this.db.prepare('DELETE FROM event WHERE id <= (SELECT MAX(id) FROM event) - ?').run(STORAGE_LIMITS.events);
  }
  events(limit: number, delivery?: ServerEvent['delivery']): ServerEvent[] {
    const rows = delivery ? this.db.prepare('SELECT * FROM event WHERE delivery = ? ORDER BY id LIMIT ?').all(delivery, limit) : this.db.prepare('SELECT * FROM event ORDER BY id DESC LIMIT ?').all(limit);
    return rows.map((r) => ({ id: Number(r.id), kind: text(r.kind) as ServerEvent['kind'], station: text(r.station), metric: r.metric === null ? null : (text(r.metric) as ThresholdMetric), state: text(r.state), previous: text(r.previous), value: num(r.value), unit: text(r.unit), limit: num(r.limit_value), rule: text(r.rule), basis: text(r.basis), nature: text(r.nature) as ServerEvent['nature'], time: Number(r.time), noticed: Number(r.noticed), delivery: text(r.delivery) as ServerEvent['delivery'] }));
  }
  /** Notes one attempt to pass an event on. After the last one it is given up. */
  delivered(id: number, ok: boolean, most: number) { this.db.prepare("UPDATE event SET tries = tries + 1, delivery = CASE WHEN ? THEN 'sent' WHEN tries + 1 >= ? THEN 'failed' ELSE 'waiting' END WHERE id = ?").run(ok ? 1 : 0, most, id); }
  silences(): Map<string, number> { return new Map(this.db.prepare('SELECT station, since FROM silence').all().map((r) => [text(r.station), Number(r.since)])); }
  setSilence(station: string, since: number | null) { if (since === null) this.db.prepare('DELETE FROM silence WHERE station = ?').run(station); else this.db.prepare('INSERT OR REPLACE INTO silence (station, since) VALUES (?, ?)').run(station, since); }

  log(e: Omit<WriteLogEntry, 'id'>) {
    this.db.prepare('INSERT INTO write_log (at, action, station, sender, result, proven) VALUES (?, ?, ?, ?, ?, ?)').run(e.at, e.action, e.station.slice(0, 40), e.sender.slice(0, 80), e.result.slice(0, 300), e.proven ? 1 : 0);
    this.db.prepare('DELETE FROM write_log WHERE id <= (SELECT MAX(id) FROM write_log) - ?').run(STORAGE_LIMITS.log);
  }
  writes(limit: number): WriteLogEntry[] { return this.db.prepare('SELECT * FROM write_log ORDER BY id DESC LIMIT ?').all(limit).map((r) => ({ id: Number(r.id), at: Number(r.at), action: text(r.action), station: text(r.station), sender: text(r.sender), result: text(r.result), proven: Number(r.proven) === 1 })); }

  /* ---------- senders, devices and faults ---------- */

  /** Keeps a mark that recognises the key, never the key. */
  addSender(s: { name: string; mark: string; station: string | null }, now: number): number {
    if (Number(this.db.prepare('SELECT COUNT(*) AS n FROM sender WHERE ended IS NULL').get()!.n) >= STORAGE_LIMITS.senders) throw new StorageConflict(`At most ${STORAGE_LIMITS.senders} senders can have a key. End one first.`);
    if (this.db.prepare('SELECT 1 FROM sender WHERE name = ? AND ended IS NULL').get(s.name)) throw new StorageConflict('Another sender has this name. Two with one name could not be told apart in the log.');
    return Number(this.db.prepare('INSERT INTO sender (name, mark, station, created) VALUES (?, ?, ?, ?)').run(s.name, s.mark, s.station, now).lastInsertRowid);
  }
  senders(): SenderInfo[] { return this.db.prepare('SELECT * FROM sender ORDER BY ended IS NOT NULL, id DESC').all().map(senderFrom); }
  /** The sender a key belongs to, unless the key was ended. */
  senderOfMark(mark: string): SenderInfo | null { const r = this.db.prepare('SELECT * FROM sender WHERE mark = ? AND ended IS NULL').get(mark); return r ? senderFrom(r) : null; }
  senderUsed(id: number, now: number) { this.db.prepare('UPDATE sender SET used = ? WHERE id = ?').run(now, id); }
  /** The key stops working at once. The row stays, so that the log keeps its meaning. */
  endSender(id: number, now: number): boolean { return Number(this.db.prepare('UPDATE sender SET ended = ? WHERE id = ? AND ended IS NULL').run(now, id).changes) > 0; }

  addHealth(h: Omit<HealthReport, 'ahead'>) {
    this.db.prepare('INSERT INTO health (station, received, clock, volts, percent, signal, celsius, note, sender) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(h.station, h.received, h.clock, h.batteryVolts, h.batteryPercent, h.signalDbm, h.temperatureC, h.note, h.sender);
    this.db.prepare('DELETE FROM health WHERE id <= (SELECT MAX(id) FROM health) - ?').run(STORAGE_LIMITS.health);
  }
  /** The last report of every station, or the reports of one, newest first. */
  health(station?: string, limit = 200): HealthReport[] {
    const rows = station === undefined ? this.db.prepare('SELECT * FROM health WHERE id IN (SELECT MAX(id) FROM health GROUP BY station) ORDER BY station').all() : this.db.prepare('SELECT * FROM health WHERE station = ? ORDER BY id DESC LIMIT ?').all(station, limit);
    return rows.map((r) => ({ station: text(r.station), received: Number(r.received), clock: num(r.clock), ahead: r.clock === null ? null : Number(r.clock) - Number(r.received), batteryVolts: num(r.volts), batteryPercent: num(r.percent), signalDbm: num(r.signal), temperatureC: num(r.celsius), note: text(r.note), sender: text(r.sender) }));
  }

  /** The same fault in the same browser is counted, not repeated. */
  addFault(f: Pick<ServerFault, 'message' | 'page' | 'version' | 'browser' | 'times'>, at: number) {
    this.db.prepare('INSERT INTO fault (message, page, version, browser, first, last, times) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (message, page, version, browser) DO UPDATE SET last = excluded.last, times = times + excluded.times').run(f.message, f.page, f.version, f.browser, at, at, f.times);
    this.db.prepare('DELETE FROM fault WHERE id NOT IN (SELECT id FROM fault ORDER BY last DESC, id DESC LIMIT ?)').run(STORAGE_LIMITS.faults);
  }
  faults(): ServerFault[] { return this.db.prepare('SELECT * FROM fault ORDER BY last DESC, id DESC').all().map((r) => ({ id: Number(r.id), message: text(r.message), page: text(r.page), version: text(r.version), browser: text(r.browser), first: Number(r.first), last: Number(r.last), times: Number(r.times) })); }
  clearFaults(): number { return Number(this.db.prepare('DELETE FROM fault').run().changes); }

  removeSnapshot(id: string): boolean { return Number(this.db.prepare('DELETE FROM snapshot WHERE id = ?').run(id).changes) > 0; }
}

/** Kept outside the module, because the development server loads modules again after each edit. */
const shared = globalThis as typeof globalThis & { riversightStorage?: Map<string, Storage> };
export function openStorage(folder: string): Storage {
  const file = path.resolve(/* turbopackIgnore: true */ process.cwd(), folder, 'riversight.db'), open = (shared.riversightStorage ??= new Map());
  let s = open.get(file);
  if (!s) open.set(file, (s = new Storage(file)));
  return s;
}
