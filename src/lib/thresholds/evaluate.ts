import { DEMO_THRESHOLDS, type DemoThreshold, type ThresholdMetric } from '@/config/demoThresholds';

export type ThresholdState = 'normal' | 'warning' | 'critical' | 'unknown';

/**
 * high-is-worse: a value equal to a limit has reached it.
 * low-is-worse: a value equal to a limit still satisfies it (2.5 m meets a 2.5 m minimum).
 */
export function evaluateThreshold(value: number, t: DemoThreshold): ThresholdState {
  if (!Number.isFinite(value)) return 'unknown';
  if (t.direction === 'low-is-worse') {
    if (value < t.critical) return 'critical';
    return value < t.warning ? 'warning' : 'normal';
  }
  if (value >= t.critical) return 'critical';
  return value >= t.warning ? 'warning' : 'normal';
}

export function evaluateMetric(metric: ThresholdMetric, value: number): ThresholdState {
  return evaluateThreshold(value, DEMO_THRESHOLDS[metric]);
}

export function toBadgeStatus(state: ThresholdState): 'online' | 'warning' | 'critical' | 'offline' {
  return state === 'normal' ? 'online' : state === 'unknown' ? 'offline' : state;
}
