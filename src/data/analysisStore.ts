'use client';
import { useSyncExternalStore } from 'react';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';
import { createPersistentStore } from '@/lib/persistentStore';
import { PERIODS, type Period } from '@/lib/timeAxis';

/** Choices that Telemetry and Historical analytics share, so that both describe the same readings. */
export interface AnalysisPreferences { metrics: ThresholdMetric[]; compare: string[]; dropFlagged: boolean; period: Period | null; pair: [ThresholdMetric, ThresholdMetric]; reference: string }
const INITIAL: AnalysisPreferences = { metrics: ['waterLevel', 'discharge', 'turbidity'], compare: [], dropFlagged: false, period: null, pair: ['discharge', 'sedimentConcentration'], reference: 'STN-005' };
const KEYS = SENSOR_METRICS.map((m) => m.key);
const metric = (v: unknown, d: ThresholdMetric) => KEYS.find((k) => k === v) ?? d;

const store = createPersistentStore<AnalysisPreferences>('riversight.analysis.v1', INITIAL, (x) => {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  const metrics = KEYS.filter((k) => Array.isArray(r.metrics) && r.metrics.includes(k)), pair = Array.isArray(r.pair) ? r.pair : [];
  return {
    metrics: metrics.length ? metrics : INITIAL.metrics, compare: (Array.isArray(r.compare) ? r.compare : []).filter((v): v is string => typeof v === 'string').slice(0, 2),
    dropFlagged: r.dropFlagged === true, period: typeof r.period === 'string' && Object.hasOwn(PERIODS, r.period) ? (r.period as Period) : null,
    pair: [metric(pair[0], INITIAL.pair[0]), metric(pair[1], INITIAL.pair[1])], reference: typeof r.reference === 'string' ? r.reference : INITIAL.reference,
  };
});
export function useAnalysis() {
  const p = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return { ...p, change: (c: Partial<AnalysisPreferences>) => store.set((s) => ({ ...s, ...c })) };
}
