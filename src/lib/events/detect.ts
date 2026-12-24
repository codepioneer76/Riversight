import { DEMO_THRESHOLDS, type ThresholdMetric } from '@/config/demoThresholds';
import { evaluateMetric, type ThresholdState } from '@/lib/thresholds/evaluate';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

type KnownState = Exclude<ThresholdState, 'unknown'>;

export interface LimitEvent {
  id: string;
  stationId: string;
  metric: ThresholdMetric;
  state: KnownState;
  previous: KnownState;
  value: number;
  /** The limit that was crossed. */
  limit: number;
  timestamp: number;
  acknowledged: boolean;
}

/** A state must hold for this many readings before it is reported, so noise near a limit does not flood the log. */
export const HOLD_READINGS = 3;

export type ConfirmedStates = Readonly<Record<string, KnownState>>;
export const stateKey = (stationId: string, metric: ThresholdMetric) => `${stationId}:${metric}`;

/** Updates the confirmed state of each measure from the latest readings, oldest first, and reports changes. */
export function detectEvents(station: Station, recent: TelemetryReading[], confirmed: ConfirmedStates): { confirmed: ConfirmedStates; events: LimitEvent[] } {
  if (recent.length < HOLD_READINGS) return { confirmed, events: [] };
  const window = recent.slice(-HOLD_READINGS);
  const last = window[window.length - 1];
  const next: Record<string, KnownState> = { ...confirmed };
  const events: LimitEvent[] = [];
  for (const metric of station.sensors) {
    const key = stateKey(station.id, metric);
    const previous = confirmed[key] ?? 'normal';
    const state = evaluateMetric(metric, last[metric]);
    if (state === 'unknown' || state === previous || window.some((r) => evaluateMetric(metric, r[metric]) !== state)) continue;
    next[key] = state;
    const t = DEMO_THRESHOLDS[metric];
    events.push({
      id: `${key}:${last.timestamp}`, stationId: station.id, metric, state, previous, value: last[metric],
      limit: state === 'critical' || previous === 'critical' ? t.critical : t.warning,
      timestamp: last.timestamp, acknowledged: state === 'normal',
    });
  }
  return { confirmed: next, events };
}
