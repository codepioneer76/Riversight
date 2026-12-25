import type { ThresholdMetric } from '@/config/demoThresholds';
import { mockStations } from '@/data/mockStations';
import { generateTelemetryReading } from '@/data/mockTelemetry';
import { readShape } from '@/data/scenarioStore';
import { applyChanges, stationStore } from '@/data/stationStore';
import { CHART_MAX_POINTS, SENSOR_METRICS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { HOLD_READINGS, detectEvents, stateKey, type ConfirmedStates, type LimitEvent } from '@/lib/events/detect';
import { createPersistentStore } from '@/lib/persistentStore';
import { BASELINE, applyCondition, switchCondition, type ConditionId, type ConditionState } from '@/lib/simulation/conditions';
import { AS_DRAWN, DAY, FLOOD_PEAK_DAY, HOUR, RECORD_END, recordFor, type RecordShape } from '@/lib/simulation/record';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

/** Hours of record played in one second. */
export const SPEEDS = [1, 6, 12, 24, 48] as const;
export type FeedMode = 'live' | 'record';

/** The one clock of the application. Every map, chart and list reads it, so they always agree. */
export interface Timeline {
  mode: FeedMode;
  /** Record time shown now, and the range that charts and statistics cover. */
  cursor: number;
  from: number;
  to: number;
  speed: number;
  metric: ThresholdMetric;
  scenarioId: string;
  shape: RecordShape;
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
  /** Demonstration stations with the user's changes. */
  stations: Station[];
}

const TIMELINE: Timeline = { mode: 'live', cursor: 34 * DAY, from: 30 * DAY, to: 50 * DAY, speed: 6, metric: 'waterLevel', scenarioId: 'drawn', shape: AS_DRAWN };
const MIN_RANGE = DAY;
const clampTime = (t: number, lo = 0, hi = RECORD_END) => Math.round(Math.min(hi, Math.max(lo, t)) / HOUR) * HOUR;

export function readTimeline(x: unknown): Timeline {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  let from = clampTime(num(r.from, TIMELINE.from)), to = clampTime(num(r.to, TIMELINE.to));
  if (to - from < MIN_RANGE) [from, to] = [TIMELINE.from, TIMELINE.to];
  const shape = readShape(r.shape);
  return {
    mode: r.mode === 'record' ? 'record' : 'live', from, to, cursor: clampTime(num(r.cursor, TIMELINE.cursor), from, to),
    speed: SPEEDS.find((s) => s === r.speed) ?? TIMELINE.speed,
    metric: SENSOR_METRICS.find((m) => m.key === r.metric)?.key ?? TIMELINE.metric,
    scenarioId: shape && typeof r.scenarioId === 'string' ? r.scenarioId : TIMELINE.scenarioId, shape: shape ?? AS_DRAWN,
  };
}
const saved = createPersistentStore<Timeline>('riversight.timeline.v1', TIMELINE, readTimeline);

const MAX_EVENTS = 300;
const EMPTY: TelemetryState = { ...TIMELINE, isLive: true, playing: false, condition: BASELINE, history: {}, events: [], confirmed: {}, stations: mockStations };
const listeners = new Set<() => void>();
let state: TelemetryState = EMPTY;
let loaded = false;
let timer: ReturnType<typeof setInterval> | null = null;
/** Live readings are kept while the record is on screen. */
let live: Pick<TelemetryState, 'history' | 'events' | 'confirmed'> = { history: {}, events: [], confirmed: {} };
const acknowledged = new Set<string>();

function publish(next: Partial<TelemetryState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}
const reporting = () => state.stations.filter((s) => s.status === 'active');
const save = () => { const { mode, cursor, from, to, speed, metric, scenarioId, shape } = state; saved.set({ mode, cursor, from, to, speed, metric, scenarioId, shape }); };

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
      const r = detectEvents(station, [...past.slice(-HOLD_READINGS), ...added], confirmed);
      confirmed = r.confirmed;
      found.push(...r.events);
    }
    history[station.id] = added.length ? [...past, ...added].slice(-CHART_MAX_POINTS) : past;
  }
  live = { history, confirmed, events: found.length ? [...found.sort((a, b) => b.timestamp - a.timestamp), ...live.events].slice(0, MAX_EVENTS) : live.events };
  if (state.mode === 'live') publish(live);
}

/* ---------- synthetic record ---------- */

let log: { key: string; events: LimitEvent[] } = { key: '', events: [] };

/** Every limit crossing in the whole record, oldest first. */
export function recordEvents(stations: Station[], shape: RecordShape): LimitEvent[] {
  const key = JSON.stringify([shape, stations.map((s) => [s.id, s.status, s.sensors])]);
  if (log.key === key) return log.events;
  const events: LimitEvent[] = [];
  for (const s of stations) {
    if (s.status !== 'active') continue;
    const rows = recordFor(s.id, shape);
    let confirmed: ConfirmedStates = {};
    for (let i = HOLD_READINGS; i <= rows.length; i++) {
      const r = detectEvents(s, rows.slice(i - HOLD_READINGS, i), confirmed);
      if (r.events.length) { confirmed = r.confirmed; events.push(...r.events); }
    }
  }
  events.sort((a, b) => a.timestamp - b.timestamp);
  log = { key, events };
  return events;
}

/** What the network looked like at the cursor. */
function recordView(t: Pick<TelemetryState, 'cursor' | 'shape' | 'stations'>): Pick<TelemetryState, 'history' | 'events' | 'confirmed'> {
  const at = Math.round(t.cursor / HOUR);
  const past = recordEvents(t.stations, t.shape).filter((e) => e.timestamp <= t.cursor);
  return {
    history: Object.fromEntries(t.stations.filter((s) => s.status === 'active').map((s) => [s.id, recordFor(s.id, t.shape).slice(Math.max(0, at - CHART_MAX_POINTS + 1), at + 1)])),
    events: past.map((e) => (acknowledged.has(e.id) ? { ...e, acknowledged: true } : e)).reverse(),
    confirmed: Object.fromEntries(past.map((e) => [stateKey(e.stationId, e.metric), e.state])),
  };
}
function setRecord(change: Partial<TelemetryState>) {
  const next = { ...state, ...change };
  publish({ ...change, ...(next.mode === 'record' ? recordView(next) : live) });
}

/* ---------- clock ---------- */

let position = 0;
function tick() {
  position += state.speed * HOUR * 0.1;
  if (position >= state.to) { setRecord({ cursor: state.to, playing: false }); stop(); save(); return; }
  const cursor = clampTime(position);
  if (cursor !== state.cursor) setRecord({ cursor });
}
function start() {
  if (timer || listeners.size === 0) return;
  if (state.mode === 'live' && state.isLive) timer = setInterval(advance, TELEMETRY_UPDATE_INTERVAL);
  if (state.mode === 'record' && state.playing) { position = state.cursor; timer = setInterval(tick, 100); }
}
function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}
const restart = () => { stop(); start(); };

function load() {
  loaded = true;
  state = { ...state, ...saved.getSnapshot(), stations: applyChanges(stationStore.getSnapshot().changes) };
  if (state.mode === 'record') state = { ...state, ...recordView(state) };
  stationStore.subscribe(() => setRecord({ stations: applyChanges(stationStore.getSnapshot().changes) }));
}

export const telemetryStore = {
  getSnapshot: () => state,
  getServerSnapshot: () => EMPTY,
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
  acknowledge(ids: string[]) {
    const set = new Set(ids);
    ids.forEach((id) => acknowledged.add(id));
    const mark = (l: LimitEvent[]) => l.map((e) => (set.has(e.id) ? { ...e, acknowledged: true } : e));
    live = { ...live, events: mark(live.events) };
    publish({ events: mark(state.events) });
  },

  setMode(mode: FeedMode) {
    if (mode === state.mode) return;
    stop();
    setRecord({ mode, playing: false });
    if (mode === 'live' && state.isLive) advance();
    start();
    save();
  },
  /** Moves the clock. A time outside the range widens it. */
  seek(t: number) {
    const cursor = clampTime(t);
    setRecord({ cursor, from: Math.min(state.from, cursor), to: Math.max(state.to, cursor) });
    position = cursor;
    if (!state.playing) save();
  },
  setRange(from: number, to: number) {
    const a = clampTime(from), b = Math.max(a + MIN_RANGE, clampTime(to));
    const end = Math.min(RECORD_END, b), begin = Math.min(a, end - MIN_RANGE);
    setRecord({ from: begin, to: end, cursor: clampTime(state.cursor, begin, end) });
    position = state.cursor;
    save();
  },
  setPlaying(playing: boolean) {
    if (state.mode !== 'record') return;
    if (playing && state.cursor >= state.to) setRecord({ cursor: state.from });
    publish({ playing });
    restart();
    if (!playing) save();
  },
  setSpeed(speed: number) { publish({ speed }); save(); },
  setMetric(metric: ThresholdMetric) { publish({ metric }); save(); },
  setScenario(scenarioId: string, shape: RecordShape) { setRecord({ scenarioId, shape }); save(); },
};
export const FLOOD_RANGE = [(FLOOD_PEAK_DAY - 5) * DAY, (FLOOD_PEAK_DAY + 13) * DAY] as const;
