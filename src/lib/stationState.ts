import type { ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';
import { stateKey, type ConfirmedStates } from '@/lib/events/detect';
import type { RuleBook, ThresholdState } from '@/lib/rules/rules';
import { latestOf } from '@/lib/series/archive';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

const RANK: Record<ThresholdState, number> = { unknown: 0, unset: 1, normal: 2, warning: 3, critical: 4 };

/** The worst confirmed state among a station's measures. A station that is not reporting is unknown, not normal. */
export function stationState(s: Station, confirmed: ConfirmedStates, history: Record<string, TelemetryReading[]>, rules: RuleBook): ThresholdState {
  if (s.status !== 'active' || !history[s.id]?.length) return 'unknown';
  return s.sensors.map((m) => metricState(s.id, m, confirmed, rules)).reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'unset');
}
/** Confirmed state of one measure. Without a rule it is unset, never normal. */
export const metricState = (stationId: string, metric: ThresholdMetric, confirmed: ConfirmedStates, rules: RuleBook): ThresholdState =>
  (rules.for(stationId, metric).length === 0 ? 'unset' : (confirmed[stateKey(stationId, metric)] ?? 'normal'));
export const allStationStates = (stations: Station[], confirmed: ConfirmedStates, history: Record<string, TelemetryReading[]>, rules: RuleBook) =>
  Object.fromEntries(stations.map((s) => [s.id, stationState(s, confirmed, history, rules)])) as Record<string, ThresholdState>;

/** Latest value of one measure at every station that reports it, for labels on the map. */
export function stationLabels(stations: Station[], history: Record<string, TelemetryReading[]>, metric: ThresholdMetric): Record<string, string> {
  const m = SENSOR_METRICS.find((x) => x.key === metric)!;
  return Object.fromEntries(stations.flatMap((s) => { const last = latestOf(history[s.id] ?? [], metric); return last && s.status === 'active' && s.sensors.includes(metric) ? [[s.id, `${last.value.toFixed(m.decimals)} ${m.unit}`]] : []; }));
}
