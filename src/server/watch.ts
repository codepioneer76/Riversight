/**
 * What the server notices by itself, also while nobody has a page open: limits that are crossed, and stations that
 * fall silent. It uses the rules that a user sent to it, and invents none.
 */
import type { ThresholdMetric } from '@/config/demoThresholds';
import type { ServerEvent, ServerRule, Watch } from '@/lib/api/storageTypes';
import { STATION_CODE } from '@/lib/api/observations';
import { SENSOR_METRICS } from '@/lib/constants';
import { RULE_LIMITS, judge, readRule, type AlertRule, type KnownState } from '@/lib/rules/rules';
import { toMetric } from '@/lib/series/metricUnits';
import { serverConfig } from './config';
import { openStorage, type Storage } from './storage';

const RULES = 'alert-rules', WATCHES = 'watches', FROM = 'alert-rules-from';
export const WATCH_LIMITS = { watches: 200, minutes: [1, 43_200], tries: 5 } as const;
const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;

/** Null when anything about the rule is wrong. */
export function readServerRule(x: unknown): ServerRule | null {
  const { stations } = rec(x), codes = stations === null ? null : Array.isArray(stations) && stations.length > 0 && stations.length <= 200 && stations.every((s) => typeof s === 'string' && STATION_CODE.test(s)) ? (stations as string[]) : undefined;
  const r = codes === undefined ? null : readRule({ ...rec(x), stationIds: codes });
  if (!r) return null;
  const { stationIds, ...rest } = r;
  return { ...rest, stations: stationIds };
}
export function readWatch(x: unknown): Watch | null {
  const { station, everyMinutes: m } = rec(x);
  return typeof station === 'string' && STATION_CODE.test(station) && Number.isInteger(m) && (m as number) >= WATCH_LIMITS.minutes[0] && (m as number) <= WATCH_LIMITS.minutes[1] ? { station, everyMinutes: m as number } : null;
}
const list = <T,>(s: Storage, name: string, read: (x: unknown) => T | null): T[] => { const saved = s.setting(name); if (!saved) return []; try { const v: unknown = JSON.parse(saved.body); return Array.isArray(v) ? v.map(read).filter((r): r is T => r !== null) : []; } catch { return []; } };
export const rulesOf = (s: Storage) => list(s, RULES, readServerRule);
export const watchesOf = (s: Storage) => list(s, WATCHES, readWatch);
export const rulesSavedAt = (s: Storage) => s.setting(RULES)?.saved ?? null;
export function saveRules(s: Storage, rules: ServerRule[], watches: Watch[], now: number) {
  const before = JSON.stringify(rulesOf(s));
  s.saveSetting(RULES, JSON.stringify(rules), now);
  s.saveSetting(WATCHES, JSON.stringify(watches), now);
  // A silence that nobody watches any more is forgotten.
  for (const station of s.silences().keys()) if (!watches.some((w) => w.station === station)) s.setSilence(station, null);
  // Changed rules judge what arrives from now on. They do not go back over the past.
  if (JSON.stringify(rules) !== before) { s.forgetJudged(); s.saveSetting(FROM, String(s.newestSeq()), now); }
}

/** Where events are passed on to. Off unless the owner of the server names an address. */
export function notifyAddress(env: Record<string, string | undefined> = process.env): string | null {
  const v = env.RIVERSIGHT_NOTIFY_URL?.trim(), u = v ? URL.parse(v) : null;
  return u && (u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname))) ? u.href : null;
}
/** Simulated values, model output and values of unstated origin are never passed on as warnings. */
const delivery = (nature: string): ServerEvent['delivery'] => (nature === 'observed' && notifyAddress() ? 'waiting' : 'none');

/**
 * Judges the readings of one series that are newer than the last one judged, by the same rules and holds as the page.
 * A reading that arrives late, for a time already judged, changes no past event.
 */
export function judgeSeries(s: Storage, info: ReturnType<Storage['heads']>[number], now: number): number {
  const seriesId = info.id;
  if (info.last === null) return 0;
  const rules = rulesOf(s).filter((r) => r.enabled && r.metric === info.metric && (r.stations === null || r.stations.includes(info.station))).map((r): AlertRule => { const { stations, ...rest } = r; return { ...rest, stationIds: stations }; });
  if (rules.length === 0) return 0;
  const factor = toMetric(info.metric, info.unit), was = s.judged(seriesId);
  if (factor === null) return 0;
  // Readings that were there before the rules are not judged, but the last of them count towards the hold.
  const upto = was?.upto ?? s.newestAt(seriesId, Number(s.setting(FROM)?.body ?? 0)) ?? -8.64e15, rows = [...s.before(seriesId, upto, RULE_LIMITS.hold[1]), ...s.readings(seriesId, { from: upto + 1, to: info.last, limit: 50_000 })];
  const longest = Math.max(...rules.map((r) => r.hold));
  let confirmed = (was?.state ?? 'normal') as KnownState, state: KnownState = confirmed, run = 0, found = 0;
  for (const [time, raw] of rows) {
    const value = raw * factor, j = judge(rules, value);
    if (j.state === 'unknown' || j.state === 'unset') continue;
    run = j.state === state ? run + 1 : 1;
    state = j.state;
    if (time <= upto || state === confirmed || run < (state !== 'normal' && j.rule ? j.rule.hold : longest)) continue;
    const left = rules.find((r) => r.severity === confirmed), by = state === 'normal' || (state === 'warning' && confirmed === 'critical') ? (left ?? j.rule ?? rules[0]) : (j.rule ?? rules[0]);
    s.addEvent({ kind: 'limit', station: info.station, metric: info.metric, state, previous: confirmed, value, unit: SENSOR_METRICS.find((m) => m.key === info.metric)!.unit, limit: by.value, rule: by.name, basis: by.basis, nature: info.nature, time, noticed: now, delivery: delivery(info.nature) });
    confirmed = state; found++;
  }
  s.saveJudged(seriesId, confirmed, info.last);
  return found;
}
/** Judges everything a submission may have changed. */
export function judgeStation(s: Storage, station: string, metrics: Iterable<ThresholdMetric>, now: number) {
  const want = new Set(metrics);
  for (const x of s.heads()) if (x.station === station && want.has(x.metric)) judgeSeries(s, x, now);
  checkSilence(s, now);
}

/** Compares the newest reading of each watched station with the interval the user set. */
export function checkSilence(s: Storage, now: number) {
  const watches = watchesOf(s);
  if (watches.length === 0) return;
  const open = s.silences(), series = s.heads();
  for (const w of watches) {
    const own = series.filter((x) => x.station === w.station && x.last !== null), last = own.length ? Math.max(...own.map((x) => x.last!)) : null;
    // A station that has never sent anything has not fallen silent.
    if (last === null) continue;
    const quiet = now - last > w.everyMinutes * 60_000, since = open.get(w.station), nature = own.every((x) => x.nature === 'observed') ? 'observed' : own[0].nature;
    const base = { station: w.station, metric: null, value: null, unit: '', limit: w.everyMinutes, rule: `Expected every ${w.everyMinutes === 1 ? 'minute' : `${w.everyMinutes} minutes`}`, basis: 'Interval set by the user', nature, noticed: now, delivery: delivery(nature) } as const;
    if (quiet && since === undefined) { s.setSilence(w.station, last); s.addEvent({ ...base, kind: 'silence', state: 'silent', previous: 'reporting', time: last }); }
    else if (!quiet && since !== undefined) { s.setSilence(w.station, null); s.addEvent({ ...base, kind: 'back', state: 'reporting', previous: 'silent', time: last }); }
  }
}

/** Passes waiting events on, oldest first, as one JSON message each. A failure is tried again at the next round, up to five times. */
export async function deliver(s: Storage, now: number, send: typeof fetch = fetch): Promise<void> {
  const to = notifyAddress();
  if (!to) return;
  for (const e of s.events(20, 'waiting')) {
    const words = e.kind === 'limit' ? `${e.station}: ${e.metric} is ${e.state}, ${e.value} ${e.unit} (limit ${e.limit}, ${e.rule})` : e.kind === 'silence' ? `${e.station}: no reading since ${new Date(e.time).toISOString()}` : `${e.station}: reporting again`;
    let ok = false;
    try { ok = (await send(to, { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ application: 'RIVERSIGHT', text: words, notice: 'Research software. Not an official warning.', event: { ...e, delivery: undefined, time: new Date(e.time).toISOString(), noticed: new Date(e.noticed).toISOString() } }), signal: AbortSignal.timeout(10_000) })).ok; } catch { /* counted as a failed try */ }
    s.delivered(e.id, ok, WATCH_LIMITS.tries);
    s.log({ at: now, action: 'Passed an event on', station: e.station, sender: 'this server', result: ok ? 'Accepted by the receiver' : 'Not accepted. It is tried up to five times' });
    if (!ok) break;
  }
}

const EVERY = 60_000;
const shared = globalThis as typeof globalThis & { riversightWatch?: ReturnType<typeof setInterval> };
/** One round. Never throws: a fault is written to the server's own log. */
export async function round(now = Date.now()) {
  try { const c = serverConfig(); if (c.state !== 'ready') return; const s = openStorage(c.folder); checkSilence(s, now); await deliver(s, now); } catch (e) { console.error('The watch of the server failed', e); }
}
/** Begins once for each process. Does nothing while storage is off. */
export function startWatch() { shared.riversightWatch ??= setInterval(() => void round(), EVERY).unref(); }
