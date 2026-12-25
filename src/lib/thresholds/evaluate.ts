import type { ThresholdMetric } from '@/config/demoThresholds';
import { DEMO_BOOK, judge, type ThresholdState } from '@/lib/rules/rules';

export type { ThresholdState } from '@/lib/rules/rules';

/** State of a value under the demonstration limits. For simulated data only. */
export const evaluateMetric = (metric: ThresholdMetric, value: number): ThresholdState => judge(DEMO_BOOK.for('', metric), value).state;
