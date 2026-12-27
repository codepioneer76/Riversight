import type { ThresholdMetric } from '@/config/demoThresholds';
import type { Nature } from '@/lib/datasets/dataset';
import type { AlertRule } from '@/lib/rules/rules';

/** One measure at one station code, as it is stored on the server. */
export interface StoredSeries { id: number; station: string; metric: ThresholdMetric; unit: string; nature: Nature; source: string; count: number; first: number | null; last: number | null; received: number | null }
/** A copy of everything one browser held, kept on the server. */
export interface SnapshotInfo { id: string; name: string; version: string; createdAt: number; bytes: number }
/** A rule as the server keeps it. It names station codes, because the server does not know the stations of any browser. */
export type ServerRule = Omit<AlertRule, 'stationIds'> & { stations: string[] | null };
/** How often a station is expected to report. */
export interface Watch { station: string; everyMinutes: number }
/** Something the server noticed by itself. `limit`: a rule changed the state of a measure. `silence` and `back`: a watched station stopped or started again. */
export interface ServerEvent {
  id: number; kind: 'limit' | 'silence' | 'back'; station: string; metric: ThresholdMetric | null; state: string; previous: string;
  value: number | null; unit: string; limit: number | null; rule: string; basis: string; nature: Nature | '';
  /** Time of the reading, or of the last reading before a silence. */
  time: number; noticed: number;
  /** Whether it was passed on: not meant to be, still to do, done, or given up. */
  delivery: 'none' | 'waiting' | 'sent' | 'failed';
}
export interface WriteLogEntry { id: number; at: number; action: string; station: string; sender: string; result: string }
export type StorageState = 'off' | 'no-token' | 'old-node' | 'ready';
