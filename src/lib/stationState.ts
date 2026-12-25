import type { ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';
import { stateKey, type ConfirmedStates } from '@/lib/events/detect';
import type { ThresholdState } from '@/lib/thresholds/evaluate';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

const RANK: Record<ThresholdState, number> = { unknown: 0, normal: 1, warning: 2, critical: 3 };

/** The worst confirmed state among a station's measures. A station that is not reporting is unknown, not normal. */
export function stationState(s: Station, confirmed: ConfirmedStates, history: Record<string, TelemetryReading[]>): ThresholdState {
  if (s.status !== 'active' || !history[s.id]?.length) return 'unknown';
  return s.sensors.map((m): ThresholdState => confirmed[stateKey(s.id, m)] ?? 'normal').reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'normal');
}
export const allStationStates = (stations: Station[], confirmed: ConfirmedStates, history: Record<string, TelemetryReading[]>) =>
  Object.fromEntries(stations.map((s) => [s.id, stationState(s, confirmed, history)])) as Record<string, ThresholdState>;

/** Latest value of one measure at every station that reports it, for labels on the map. */
export function stationLabels(stations: Station[], history: Record<string, TelemetryReading[]>, metric: ThresholdMetric): Record<string, string> {
  const m = SENSOR_METRICS.find((x) => x.key === metric)!;
  return Object.fromEntries(stations.flatMap((s) => { const last = history[s.id]?.at(-1); return last && s.status === 'active' && s.sensors.includes(metric) ? [[s.id, `${last[metric].toFixed(m.decimals)} ${m.unit}`]] : []; }));
}
