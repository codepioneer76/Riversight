import type { TelemetryReading } from '@/types/telemetry';
import { generateHistoricalData, generateTelemetryReading } from '@/data/mockTelemetry';
import { mockStations } from '@/data/mockStations';
import { CHART_MAX_POINTS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';

export interface TelemetryState {
  isLive: boolean;
  history: Record<string, TelemetryReading[]>;
}

/**
 * One simulated feed shared by all pages, so pausing or moving between pages
 * keeps the same state. The timer runs only while something is subscribed.
 * To connect a real source, replace the two generate* calls in this file.
 */
const EMPTY: TelemetryState = { isLive: true, history: {} };
const reporting = mockStations.filter((s) => s.status === 'active');
const listeners = new Set<() => void>();
let state: TelemetryState = EMPTY;
let timer: ReturnType<typeof setInterval> | null = null;

function publish(next: TelemetryState) {
  state = next;
  listeners.forEach((l) => l());
}

function backfill(): TelemetryState['history'] {
  const now = Date.now();
  return Object.fromEntries(reporting.map((s) => [s.id, generateHistoricalData(s.id, CHART_MAX_POINTS, TELEMETRY_UPDATE_INTERVAL, now)]));
}

function tick() {
  const now = Date.now();
  const history: TelemetryState['history'] = {};
  for (const { id } of reporting) {
    const past = state.history[id] ?? [];
    const last = past[past.length - 1];
    const next = generateTelemetryReading(id, now);
    // A throttled tab or a slow device leaves a gap: rebuild an evenly spaced window.
    if (!last || next.timestamp - last.timestamp > TELEMETRY_UPDATE_INTERVAL) {
      history[id] = generateHistoricalData(id, CHART_MAX_POINTS, TELEMETRY_UPDATE_INTERVAL, now);
    } else {
      history[id] = next.timestamp === last.timestamp ? past : [...past, next].slice(-CHART_MAX_POINTS);
    }
  }
  publish({ ...state, history });
}

function start() {
  if (!timer && state.isLive && listeners.size > 0) timer = setInterval(tick, TELEMETRY_UPDATE_INTERVAL);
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
    if (state.isLive) publish({ ...state, history: backfill() });
    start();
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) stop();
    };
  },
  setLive(isLive: boolean) {
    if (isLive === state.isLive) return;
    publish({ isLive, history: isLive ? backfill() : state.history });
    if (isLive) start();
    else stop();
  },
};
