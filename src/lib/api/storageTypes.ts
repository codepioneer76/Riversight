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
/** `proven`: the sender used a key of its own, so its name is known. Otherwise the name is only what the request said. */
export interface WriteLogEntry { id: number; at: number; action: string; station: string; sender: string; result: string; proven?: boolean }
/** Someone or something with a key of its own, which can send readings and do nothing else. The key itself is not kept, only a mark that recognises it. */
export interface SenderInfo { id: number; name: string; /** The only station it may send for, or null for any. */ station: string | null; created: number; used: number | null; ended: number | null }
/** What a device said about itself, beside its readings. */
export interface HealthReport { station: string; received: number; /** The device's own clock when it sent, and how far that was ahead of the server, in ms. */ clock: number | null; ahead: number | null; batteryVolts: number | null; batteryPercent: number | null; signalDbm: number | null; temperatureC: number | null; note: string; sender: string }
/** A fault of the program in some browser, sent here because its user switched that on. */
export interface ServerFault { id: number; message: string; page: string; version: string; browser: string; first: number; last: number; times: number }
export type StorageState = 'off' | 'no-token' | 'old-node' | 'ready';
