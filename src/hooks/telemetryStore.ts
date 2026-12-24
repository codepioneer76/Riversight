import { mockStations } from '@/data/mockStations';
import { generateTelemetryReading } from '@/data/mockTelemetry';
import { CHART_MAX_POINTS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { HOLD_READINGS, detectEvents, type ConfirmedStates, type LimitEvent } from '@/lib/events/detect';
import { BASELINE, applyCondition, switchCondition, type ConditionId, type ConditionState } from '@/lib/simulation/conditions';
import type { TelemetryReading } from '@/types/telemetry';

export interface TelemetryState {
  isLive: boolean;
  condition: ConditionState;
  history: Record<string, TelemetryReading[]>;
  /** Newest first. */
  events: LimitEvent[];
  /** State of each measure after the hold period, by `station:metric`. */
  confirmed: ConfirmedStates;
}

const MAX_EVENTS = 300;
const EMPTY: TelemetryState = { isLive: true, condition: BASELINE, history: {}, events: [], confirmed: {} };
const reporting = mockStations.filter((s) => s.status === 'active');
const listeners = new Set<() => void>();
let state: TelemetryState = EMPTY;
let timer: ReturnType<typeof setInterval> | null = null;

/** The one place readings enter the application. Replace it to connect a real source. */
const read = (id: string, at: number) => applyCondition(generateTelemetryReading(id, at), state.condition);

function publish(next: Partial<TelemetryState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

/** Extends every station to `now`, filling any gap left by a sleeping tab, and logs limit crossings. */
function advance() {
  const now = Date.now();
  const history: TelemetryState['history'] = {};
  const found: LimitEvent[] = [];
  let { confirmed } = state;
  for (const station of reporting) {
    const past = state.history[station.id] ?? [];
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
  publish({ history, confirmed, events: found.length ? [...found.sort((a, b) => b.timestamp - a.timestamp), ...state.events].slice(0, MAX_EVENTS) : state.events });
}

function start() {
  if (!timer && state.isLive && listeners.size > 0) timer = setInterval(advance, TELEMETRY_UPDATE_INTERVAL);
}
function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}

export const telemetryStore = {
  getSnapshot: () => state,
  getServerSnapshot: () => EMPTY,
  subscribe(listener: () => void) {
    listeners.add(listener);
    if (state.isLive && !timer) advance();
    start();
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) stop();
    };
  },
  setLive(isLive: boolean) {
    if (isLive === state.isLive) return;
    publish({ isLive });
    if (isLive) { advance(); start(); } else stop();
  },
  setCondition(to: ConditionId) {
    publish({ condition: switchCondition(state.condition, to, Date.now()) });
  },
  acknowledge(ids: string[]) {
    const set = new Set(ids);
    publish({ events: state.events.map((e) => (set.has(e.id) ? { ...e, acknowledged: true } : e)) });
  },
};
