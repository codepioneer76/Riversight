import type { ThresholdMetric } from '@/config/demoThresholds';
import { mockStations } from '@/data/mockStations';
import { generateTelemetryReading } from '@/data/mockTelemetry';
import { readShape } from '@/data/scenarioStore';
import { alertLogStore, logHandling } from '@/data/alertLogStore';
import { allDatasets, datasetCollection } from '@/data/datasetStore';
import { serverStore } from '@/data/serverStore';
import { QUIET, bookFor, handledStore, ruleStore } from '@/data/ruleStore';
import { listStations, stationStore } from '@/data/stationStore';
import { CHART_MAX_POINTS, SENSOR_METRICS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { detectEvents, mergeRepeats, scanEvents, stateKey, type ConfirmedStates, type LimitEvent } from '@/lib/events/detect';
import { describeEvent, isShelved } from '@/lib/events/shelf';
import { createPersistentStore } from '@/lib/persistentStore';
import { formatTimestamp } from '@/lib/formatters';
import { DEMO_BOOK, RULE_LIMITS, type RuleBook } from '@/lib/rules/rules';
import { firstAt, importedArchive, simulatedArchive, type Archive } from '@/lib/series/archive';
import { BASELINE, applyCondition, switchCondition, type ConditionId, type ConditionState } from '@/lib/simulation/conditions';
import { AS_DRAWN, DAY, FLOOD_PEAK_DAY, HOUR, RECORD_END, type RecordShape } from '@/lib/simulation/record';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

/** Hours of data played in one second. */
export const SPEEDS = [1, 6, 12, 24, 48, 168, 720] as const;
/** live and record are entirely simulated. data is entirely what the user imported. */
export type FeedMode = 'live' | 'record' | 'data';
interface Span { cursor: number; from: number; to: number }

/** The one clock of the application. Every map, chart and list reads it, so they always agree. */
export interface Timeline {
  mode: FeedMode;
  /** Time shown now, and the range that charts and statistics cover. In live mode these belong to the record. */
  cursor: number;
  from: number;
  to: number;
  speed: number;
  metric: ThresholdMetric;
  scenarioId: string;
  shape: RecordShape;
  /** Where the clock was in the view that is not on screen. */
  otherSpan: Span | null;
  /** Kept with a saved clock that stood at the newest imported reading, so that it opens at the newest one next time too. */
  atEnd?: boolean;
}

export interface TelemetryState extends Timeline {
  /** Live mode: the feed is running. */
  isLive: boolean;
  /** Record mode: the clock is running. */
  playing: boolean;
  condition: ConditionState;
  /** Recent readings of each reporting station, up to now or to the cursor. */
  history: Record<string, TelemetryReading[]>;
  /** Newest first. */
  events: LimitEvent[];
  /** State of each measure after the hold period, by `station:metric`. */
  confirmed: ConfirmedStates;
  /** Stations that this view can show: demonstration ones for simulated data, linked ones for imported data. */
  stations: Station[];
  /** Every station that is not archived. */
  allStations: Station[];
  /** The long series behind the view. In live mode, the record. */
  archive: Archive;
  /** Imported data was on screen last time and is still being read. */
  waiting: boolean;
  /** True when at least one station has imported readings. */
  hasData: boolean;
  /** Alert rules in force for the data on screen. */
  rules: RuleBook;
}

const TIMELINE: Timeline = { mode: 'live', cursor: 34 * DAY, from: 30 * DAY, to: 50 * DAY, speed: 6, metric: 'waterLevel', scenarioId: 'drawn', shape: AS_DRAWN, otherSpan: null };
const MIN_RANGE = DAY;
const clampTime = (t: number, lo = 0, hi = RECORD_END) => Math.round(Math.min(hi, Math.max(lo, t)) / HOUR) * HOUR;
const MINUTE = 60_000;

export function readTimeline(x: unknown): Timeline {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const span = (v: unknown): Span | null => { const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>; return [o.cursor, o.from, o.to].every((n) => typeof n === 'number' && Number.isFinite(n)) && (o.to as number) > (o.from as number) ? { cursor: o.cursor as number, from: o.from as number, to: o.to as number } : null; };
  const recordSpan = (v: Span | null): Span => {
    let from = clampTime(num(v?.from, TIMELINE.from)), to = clampTime(num(v?.to, TIMELINE.to));
    if (to - from < MIN_RANGE) [from, to] = [TIMELINE.from, TIMELINE.to];
    return { from, to, cursor: clampTime(num(v?.cursor, TIMELINE.cursor), from, to) };
  };
  const shape = readShape(r.shape), imported = r.mode === 'data' && span(r) !== null;
  // Imported data is loaded later and its limits are not known yet, so its span is only checked for being one.
  const here = imported ? span(r)! : recordSpan(span({ cursor: num(r.cursor, TIMELINE.cursor), from: num(r.from, TIMELINE.from), to: num(r.to, TIMELINE.to) }));
  return {
    mode: imported ? 'data' : r.mode === 'record' ? 'record' : 'live', ...here, otherSpan: imported ? recordSpan(span(r.otherSpan)) : span(r.otherSpan),
    speed: SPEEDS.find((s) => s === r.speed) ?? TIMELINE.speed,
    metric: SENSOR_METRICS.find((m) => m.key === r.metric)?.key ?? TIMELINE.metric,
    scenarioId: shape && typeof r.scenarioId === 'string' ? r.scenarioId : TIMELINE.scenarioId, shape: shape ?? AS_DRAWN,
    ...(imported && r.atEnd === true && { atEnd: true }),
  };
}
const saved = createPersistentStore<Timeline>('riversight.timeline.v1', TIMELINE, readTimeline);

const MAX_EVENTS = 300;
/** The state without what changes each time the clock moves. */
export type TelemetryFrame = Omit<TelemetryState, 'cursor' | 'history' | 'events' | 'confirmed'>;
const MOVING = new Set<string>(['cursor', 'history', 'events', 'confirmed'] satisfies Array<keyof TelemetryState>);
const frameOf = (s: TelemetryState) => Object.fromEntries(Object.entries(s).filter(([k]) => !MOVING.has(k))) as unknown as TelemetryFrame;

const EMPTY: TelemetryState = { ...TIMELINE, isLive: true, playing: false, condition: BASELINE, history: {}, events: [], confirmed: {}, stations: mockStations, allStations: mockStations, archive: simulatedArchive(AS_DRAWN), waiting: false, hasData: false, rules: DEMO_BOOK };
const listeners = new Set<() => void>();
let state: TelemetryState = EMPTY;
let loaded = false;
let timer: ReturnType<typeof setTimeout> | null = null;
/** Live readings are kept while the record is on screen. */
let live: Pick<TelemetryState, 'history' | 'events' | 'confirmed'> = { history: {}, events: [], confirmed: {} };
const acknowledged = new Set<string>(), resolved = new Set<string>();
let imported: Archive | null = null;
/** Event ids repeat between scenarios, so a handled one is remembered with its scenario. */
const handledKey = (id: string, a: Archive) => (a.kind === 'simulated' ? `${a.key}/${id}` : id);

/** Which readings a shelf belongs to. */
export const shelfScope = (mode: FeedMode, a: Archive) => (mode === 'live' ? 'live' : a.kind === 'imported' ? 'data' : a.key);
/** Notes on each event whether it is set aside. Events that did not change stay the same object. */
const shelveEvents = (l: LimitEvent[], scope: string): LimitEvent[] => { const { shelves } = alertLogStore.getSnapshot(); return l.map((e) => { const on = isShelved(shelves, scope, e); return on === (e.shelved === true) ? e : { ...e, shelved: on || undefined }; }); };

function publish(next: Partial<TelemetryState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}
const reporting = () => state.stations.filter((s) => s.status === 'active');
const save = () => { const { mode, cursor, from, to, speed, metric, scenarioId, shape, otherSpan } = state; saved.set({ mode, cursor, from, to, speed, metric, scenarioId, shape, otherSpan, ...(mode === 'data' && cursor === state.archive.end && { atEnd: true }) }); };

/* ---------- live feed ---------- */

/** The one place live readings enter the application. Replace it to connect a real source. */
const read = (id: string, at: number) => applyCondition(generateTelemetryReading(id, at), state.condition);

/** Extends every station to `now`, filling any gap left by a sleeping tab, and logs limit crossings. */
function advance() {
  const now = Date.now();
  const history: TelemetryState['history'] = {};
  const found: LimitEvent[] = [];
  let { confirmed } = live;
  for (const station of reporting()) {
    const past = live.history[station.id] ?? [];
    const last = past[past.length - 1];
    const end = Math.floor(now / TELEMETRY_UPDATE_INTERVAL);
    const start = Math.max(end - CHART_MAX_POINTS + 1, last ? last.timestamp / TELEMETRY_UPDATE_INTERVAL + 1 : 0);
    const added: TelemetryReading[] = [];
    for (let step = start; step <= end; step++) {
      added.push(read(station.id, step * TELEMETRY_UPDATE_INTERVAL));
      const r = detectEvents(station, [...past, ...added].slice(-RULE_LIMITS.hold[1]), confirmed, state.rules);
      confirmed = r.confirmed;
      found.push(...r.events);
    }
    history[station.id] = added.length ? [...past, ...added].slice(-CHART_MAX_POINTS) : past;
  }
  live = { history, confirmed, events: found.length ? [...shelveEvents(found.sort((a, b) => b.timestamp - a.timestamp), 'live'), ...live.events].slice(0, MAX_EVENTS) : live.events };
  if (state.mode === 'live') publish(live);
}

/* ---------- record and imported data ---------- */

let log: { key: string; events: LimitEvent[] } = { key: '', events: [] };

/** Every limit crossing in an archive, oldest first. */
export function archiveEvents(archive: Archive, stations: Station[], rules: RuleBook): LimitEvent[] {
  const key = JSON.stringify([archive.key, rules.key, stations.map((s) => [s.id, s.status, s.sensors])]);
  if (log.key === key) return log.events;
  const events = stations.filter((s) => s.status === 'active').flatMap((s) => scanEvents(s, archive.rows(s.id), rules)).sort((a, b) => a.timestamp - b.timestamp);
  log = { key, events };
  return events;
}

/** A station whose last reading is older than this many steps has no current reading. */
const STALE_STEPS = 3;
const quiet = () => (QUIET.find((q) => q === ruleStore.getSnapshot().quietHours) ?? 0) * HOUR;
const mark = (e: LimitEvent, a: Archive): LimitEvent => {
  const k = handledKey(e.id, a), done = resolved.has(k);
  return done || acknowledged.has(k) ? { ...e, acknowledged: true, ...(done && { resolved: true }) } : e;
};

/** What the network looked like at the cursor. */
function archiveView(t: Pick<TelemetryState, 'cursor' | 'archive' | 'stations' | 'rules'>): Pick<TelemetryState, 'history' | 'events' | 'confirmed'> {
  const past = archiveEvents(t.archive, t.stations, t.rules).filter((e) => e.timestamp <= t.cursor);
  return {
    history: Object.fromEntries(t.stations.filter((s) => s.status === 'active').map((s) => {
      const all = t.archive.rows(s.id), end = firstAt(all, t.cursor + 1), rows = all.slice(Math.max(0, end - CHART_MAX_POINTS), end);
      return [s.id, rows.length && t.cursor - rows[rows.length - 1].timestamp <= STALE_STEPS * t.archive.step(s.id) ? rows : []];
    })),
    events: shelveEvents(mergeRepeats(past, quiet()).map((e) => mark(e, t.archive)).reverse(), shelfScope('record', t.archive)),
    confirmed: Object.fromEntries(past.map((e) => [stateKey(e.stationId, e.metric), e.state])),
  };
}

/** Everything that follows from the mode, the stations, the scenario and the datasets. */
function derive(s: TelemetryState): Pick<TelemetryState, 'stations' | 'allStations' | 'archive' | 'hasData' | 'rules'> {
  const allStations = listStations(stationStore.getSnapshot());
  const archive = s.mode === 'data' && imported ? imported : simulatedArchive(s.shape);
  const stations = archive.kind === 'simulated' ? allStations.filter((x) => !x.own)
    : allStations.filter((x) => imported!.stationIds.includes(x.id)).map((x) => ({ ...x, sensors: imported!.metrics(x.id).filter((m) => x.own || x.sensors.includes(m) || !mockStations.find((d) => d.id === x.id)?.sensors.includes(m)) }));
  const rules = bookFor(ruleStore.getSnapshot(), archive.kind);
  return { allStations, archive, stations, hasData: imported !== null && allStations.some((x) => imported!.stationIds.includes(x.id)), rules: rules.key === s.rules.key ? s.rules : rules };
}
function setRecord(change: Partial<TelemetryState>) {
  const next = { ...state, ...change };
  publish({ ...change, ...(next.mode === 'live' ? live : archiveView(next)) });
}
/** Applies a change that can alter which stations, series or rules are in use. */
function rebuild(change: Partial<TelemetryState> = {}) {
  let next = { ...state, ...change };
  let d = derive(next);
  // Imported data can disappear while it is on screen, when its last dataset is unlinked or removed.
  if (next.mode === 'data' && (!d.hasData || d.stations.length === 0)) { next = { ...next, mode: 'record', playing: false, ...(next.otherSpan ?? spanOf(TIMELINE)), otherSpan: null }; stop(); d = derive(next); }
  next = { ...next, ...d };
  if (next.mode === 'data') {
    // A clock that stood at the newest reading stays with the newest reading when more arrive.
    const old = state.archive, end = next.archive.end, follow = state.mode === 'data' && !next.playing && old.kind === 'imported' && next.cursor === old.end && end > old.end;
    if (follow) next = { ...next, cursor: end, to: end };
    next = { ...next, ...fit(next, next.archive) };
    // A record of discharge alone must not open on an empty page about water level.
    if (!next.stations.some((x) => x.sensors.includes(next.metric))) next = { ...next, metric: next.stations[0].sensors[0] ?? next.metric };
  }
  setRecord(next);
}
const spanOf = ({ cursor, from, to }: Span): Span => ({ cursor, from, to });
/** Shortest range that can be chosen in an archive. */
const shortest = (a: Archive) => (a.kind === 'simulated' ? MIN_RANGE : Math.min(MIN_RANGE, a.end - a.start));
const snap = (t: number, a: Archive) => (a.kind === 'simulated' ? clampTime(t) : Math.min(a.end, Math.max(a.start, Math.round(t / MINUTE) * MINUTE)));
/** Moves a span inside an archive. One that lies wholly outside is replaced by the last part of the data. */
function fit(s: Span, a: Archive): Span {
  if (s.to <= a.start || s.from >= a.end) { const from = Math.max(a.start, a.end - 30 * DAY); return { from, to: a.end, cursor: a.end }; }
  const from = Math.max(a.start, Math.min(s.from, a.end - shortest(a))), to = Math.min(a.end, Math.max(s.to, from + shortest(a)));
  return { from, to, cursor: Math.min(to, Math.max(from, s.cursor)) };
}

/* ---------- clock ---------- */

/** Playing moves the clock ten times a second, or less often where a page takes longer to draw, so that at least half of the time stays free. */
const TICK = 100, MOST_STEP = 1000;
export const nextTick = (cost: number) => Math.max(TICK - cost, cost);
let position = 0;
function run() {
  const began = performance.now();
  tick(Math.min(MOST_STEP, began - ticked));
  ticked = began;
  if (!state.playing) return;
  // The page is drawn before the next task starts, so this measures the whole cost of one step.
  timer = setTimeout(() => { timer = setTimeout(run, nextTick(performance.now() - began)); }, 0);
}
let ticked = 0;
function tick(elapsed: number) {
  position += state.speed * HOUR * (elapsed / 1000);
  if (position >= state.to) { setRecord({ cursor: state.to, playing: false }); stop(); save(); return; }
  const cursor = snap(position, state.archive);
  if (cursor !== state.cursor) setRecord({ cursor });
}
function start() {
  if (timer || listeners.size === 0) return;
  if (state.mode === 'live' && state.isLive) timer = setInterval(advance, TELEMETRY_UPDATE_INTERVAL);
  if (state.mode !== 'live' && state.playing) { position = state.cursor; ticked = performance.now(); timer = setTimeout(run, TICK); }
}
function stop() {
  // One kind of timer may be cleared by either function.
  if (timer) clearTimeout(timer);
  timer = null;
}
const restart = () => { stop(); start(); };

function rescanLive() {
  // New rules judge the readings already on screen, not only the next ones.
  const stations = reporting(), events = stations.flatMap((s) => scanEvents(s, live.history[s.id] ?? [], state.rules)).sort((a, b) => a.timestamp - b.timestamp);
  live = { ...live, events: shelveEvents(events.map((e) => (acknowledged.has(e.id) || resolved.has(e.id) ? { ...e, acknowledged: true, ...(resolved.has(e.id) && { resolved: true }) } : e)).reverse(), 'live'), confirmed: Object.fromEntries(events.map((e) => [stateKey(e.stationId, e.metric), e.state])) };
}

function load() {
  loaded = true;
  const { atEnd, ...last } = saved.getSnapshot(), handled = handledStore.getSnapshot();
  handled.acknowledged.forEach((id) => acknowledged.add(id)); handled.resolved.forEach((id) => resolved.add(id));
  // Imported data is read a moment later. Until then every workspace says that it is reading, so simulated values never flash up in its place.
  const waiting = last.mode === 'data' ? last : null;
  state = { ...state, ...last, waiting: waiting !== null, ...(waiting && { mode: 'record' as const, ...(last.otherSpan ?? spanOf(TIMELINE)), otherSpan: atEnd ? { ...spanOf(last), cursor: Infinity, to: Infinity } : spanOf(last) }) };
  state = { ...state, ...derive(state) };
  if (state.mode === 'record') state = { ...state, ...archiveView(state) };
  stationStore.subscribe(() => { serverStore.rebuild(); rebuild(); });
  ruleStore.subscribe(() => { rebuild(); rescanLive(); if (state.mode === 'live') publish(live); });
  let shelves = alertLogStore.getSnapshot().shelves;
  alertLogStore.subscribe(() => {
    if (alertLogStore.getSnapshot().shelves === shelves) return;
    shelves = alertLogStore.getSnapshot().shelves;
    live = { ...live, events: shelveEvents(live.events, 'live') };
    publish(state.mode === 'live' ? live : archiveView(state));
  });
  // An imported file comes first: where a file and the server both hold a measure of a station, the file is shown.
  const gather = () => { imported = importedArchive([...allDatasets(), ...serverStore.datasets()]); };
  datasetCollection.subscribe(() => { gather(); rebuild(); });
  let sent = serverStore.datasets();
  serverStore.subscribe(() => { if (serverStore.datasets() === sent) return; sent = serverStore.datasets(); gather(); rebuild(); });
  if (waiting) void Promise.all([datasetCollection.ready(), serverStore.getSnapshot().on ? serverStore.refresh() : null]).then(() => { gather(); rebuild(); if (state.hasData) telemetryStore.setMode('data'); publish({ waiting: false }); });
}

function handle(ids: string[], close: boolean) {
  const about = state.events.filter((e) => ids.includes(e.id)), first = about[0];
  if (first) logHandling(close ? 'resolved' : 'acknowledged', `${state.allStations.find((s) => s.id === first.stationId)?.name ?? first.stationId}, ${describeEvent(first)}, ${formatTimestamp(first.timestamp)}${about.length > 1 ? `, and ${about.length - 1} more` : ''}${state.archive.kind === 'simulated' ? ' (simulated)' : ''}`);
  const set = new Set(ids), a = state.archive;
  const change = (l: LimitEvent[]) => l.map((e) => (set.has(e.id) ? { ...e, acknowledged: true, ...(close && { resolved: true }) } : e));
  for (const id of ids) { const k = state.mode === 'live' ? id : handledKey(id, a); acknowledged.add(k); if (close) resolved.add(k); }
  // Live events end with the page. Those of the record and of imported data come back, so they are remembered.
  if (state.mode !== 'live') handledStore.set((h) => { const add = ids.map((id) => handledKey(id, a)), join = (l: string[]) => [...new Set([...l, ...add])].slice(-3000); return { acknowledged: join(h.acknowledged), resolved: close ? join(h.resolved) : h.resolved }; });
  if (state.mode === 'live') live = { ...live, events: change(live.events) };
  publish({ events: change(state.events) });
}

const EMPTY_FRAME = frameOf(EMPTY);
let frame = EMPTY_FRAME;

export const telemetryStore = {
  getSnapshot: () => state,
  getServerSnapshot: () => EMPTY,
  /** The same object as long as only the clock and the readings up to it have changed. */
  getFrame() {
    const next = frameOf(state);
    if ((Object.keys(next) as Array<keyof TelemetryFrame>).some((k) => !Object.is(next[k], frame[k]))) frame = next;
    return frame;
  },
  getServerFrame: () => EMPTY_FRAME,
  subscribe(listener: () => void) {
    if (!loaded) load();
    listeners.add(listener);
    if (state.mode === 'live' && state.isLive && !timer) advance();
    start();
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) stop();
    };
  },
  setLive(isLive: boolean) {
    if (isLive === state.isLive) return;
    publish({ isLive });
    if (isLive && state.mode === 'live') advance();
    restart();
  },
  setCondition(to: ConditionId) {
    publish({ condition: switchCondition(state.condition, to, Date.now()) });
  },
  acknowledge(ids: string[]) { handle(ids, false); },
  /** Closes events. A resolved event is also acknowledged. */
  resolve(ids: string[]) { handle(ids, true); },

  setMode(mode: FeedMode) {
    if (mode === state.mode || (mode === 'data' && !state.hasData)) return;
    stop();
    const crossing = (mode === 'data') !== (state.mode === 'data');
    const span = !crossing ? {} : { ...(state.otherSpan ?? (mode === 'data' ? { cursor: Infinity, from: Infinity, to: Infinity } : spanOf(TIMELINE))), otherSpan: spanOf(state) };
    rebuild({ mode, playing: false, ...span });
    if (mode === 'live' && state.isLive) advance();
    start();
    save();
  },
  /** Moves the clock. A time outside the range widens it. */
  seek(t: number) {
    const cursor = snap(t, state.archive);
    setRecord({ cursor, from: Math.min(state.from, cursor), to: Math.max(state.to, cursor) });
    position = cursor;
    if (!state.playing) save();
  },
  setRange(from: number, to: number) {
    const { archive } = state, least = shortest(archive), a = snap(from, archive), end = Math.min(archive.end, Math.max(a + least, snap(to, archive))), begin = Math.max(archive.start, Math.min(a, end - least));
    setRecord({ from: begin, to: end, cursor: Math.min(end, Math.max(begin, state.cursor)) });
    position = state.cursor;
    save();
  },
  setPlaying(playing: boolean) {
    if (state.mode === 'live') return;
    if (playing && state.cursor >= state.to) setRecord({ cursor: state.from });
    publish({ playing });
    restart();
    if (!playing) save();
  },
  setSpeed(speed: number) { publish({ speed }); save(); },
  setMetric(metric: ThresholdMetric) { publish({ metric }); save(); },
  setScenario(scenarioId: string, shape: RecordShape) { rebuild({ scenarioId, shape }); save(); },
};
export const FLOOD_RANGE = [(FLOOD_PEAK_DAY - 5) * DAY, (FLOOD_PEAK_DAY + 13) * DAY] as const;
