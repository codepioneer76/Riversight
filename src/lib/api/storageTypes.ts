import type { ThresholdMetric } from '@/config/demoThresholds';
import type { Nature } from '@/lib/datasets/dataset';

/** One measure at one station code, as it is stored on the server. */
export interface StoredSeries { id: number; station: string; metric: ThresholdMetric; unit: string; nature: Nature; source: string; count: number; first: number | null; last: number | null; received: number | null }
/** A copy of everything one browser held, kept on the server. */
export interface SnapshotInfo { id: string; name: string; version: string; createdAt: number; bytes: number }
export type StorageState = 'off' | 'no-token' | 'old-node' | 'ready';
