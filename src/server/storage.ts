import { mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { ThresholdMetric } from '@/config/demoThresholds';
import type { Nature } from '@/lib/datasets/dataset';
import type { Submission } from '@/lib/api/observations';
import type { SnapshotInfo, StoredSeries } from '@/lib/api/storageTypes';
import { sqlite, type Database } from './config';

export interface AddResult { added: number; repeated: number; /** Readings refused because another value is already stored for that time. */ conflicts: Array<{ metric: ThresholdMetric; time: number; stored: number; sent: number }> }
export class StorageConflict extends Error {}

export const STORAGE_LIMITS = { series: 500, snapshots: 50, readings: 50_000 } as const;
const SCHEMA = `
CREATE TABLE IF NOT EXISTS series (id INTEGER PRIMARY KEY, station TEXT NOT NULL, metric TEXT NOT NULL, unit TEXT NOT NULL, nature TEXT NOT NULL, source TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE (station, metric));
CREATE TABLE IF NOT EXISTS reading (seq INTEGER PRIMARY KEY AUTOINCREMENT, series INTEGER NOT NULL REFERENCES series(id) ON DELETE CASCADE, time INTEGER NOT NULL, value REAL NOT NULL, received INTEGER NOT NULL, UNIQUE (series, time));
CREATE TABLE IF NOT EXISTS snapshot (id TEXT PRIMARY KEY, name TEXT NOT NULL, version TEXT NOT NULL, created INTEGER NOT NULL, bytes INTEGER NOT NULL, body TEXT NOT NULL);
PRAGMA user_version = 1;`;

const text = (v: unknown) => String(v), num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** One file, opened once. Every statement takes its values as parameters, never as part of the SQL text. */
export class Storage {
  private readonly db: Database;
  constructor(private readonly file: string) {
    if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
    this.db = new (sqlite()!.DatabaseSync)(file);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    const version = Number(this.db.prepare('PRAGMA user_version').get()?.user_version ?? 0);
    if (version > 1) throw new Error('The database was made by a newer version of RIVERSIGHT.');
    this.db.exec(SCHEMA);
  }
  close() { this.db.close(); }
  bytes(): number { try { return this.file === ':memory:' ? 0 : statSync(this.file).size; } catch { return 0; } }

  private all<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try { const r = work(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }

  series(): StoredSeries[] {
    return this.db.prepare(`SELECT s.id, s.station, s.metric, s.unit, s.nature, s.source, COUNT(r.seq) AS n, MIN(r.time) AS first, MAX(r.time) AS last, MAX(r.received) AS received
      FROM series s LEFT JOIN reading r ON r.series = s.id GROUP BY s.id ORDER BY s.station, s.id`).all()
      .map((r) => ({ id: Number(r.id), station: text(r.station), metric: text(r.metric) as ThresholdMetric, unit: text(r.unit), nature: text(r.nature) as Nature, source: text(r.source), count: Number(r.n), first: num(r.first), last: num(r.last), received: num(r.received) }));
  }

  /** Stores a checked submission, wholly or not at all. A value already stored is never replaced. */
  add(s: Submission, now: number): AddResult {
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
  removeSeries(id: number): boolean { return Number(this.db.prepare('DELETE FROM series WHERE id = ?').run(id).changes) > 0; }

  snapshots(): SnapshotInfo[] { return this.db.prepare('SELECT id, name, version, created, bytes FROM snapshot ORDER BY created DESC').all().map((r) => ({ id: text(r.id), name: text(r.name), version: text(r.version), createdAt: Number(r.created), bytes: Number(r.bytes) })); }
  snapshot(id: string): string | null { const r = this.db.prepare('SELECT body FROM snapshot WHERE id = ?').get(id); return r ? text(r.body) : null; }
  addSnapshot(s: { id: string; name: string; version: string; body: string }, now: number) {
    if (this.snapshots().length >= STORAGE_LIMITS.snapshots) throw new StorageConflict(`At most ${STORAGE_LIMITS.snapshots} copies can be kept. Delete one first.`);
    this.db.prepare('INSERT INTO snapshot (id, name, version, created, bytes, body) VALUES (?, ?, ?, ?, ?, ?)').run(s.id, s.name, s.version, now, Buffer.byteLength(s.body), s.body);
  }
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
