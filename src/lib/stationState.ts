import { mockStations } from '@/data/mockStations';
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
export const allStationStates = (confirmed: ConfirmedStates, history: Record<string, TelemetryReading[]>) =>
  Object.fromEntries(mockStations.map((s) => [s.id, stationState(s, confirmed, history)])) as Record<string, ThresholdState>;
