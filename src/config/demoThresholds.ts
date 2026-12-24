/**
 * DEMONSTRATION THRESHOLDS — single source for the whole interface.
 *
 * No value here comes from a cited standard or agency. They are carried over from
 * the original project so that status colours keep working on simulated data.
 * Conflicts found in the original code are listed in THRESHOLD_CONFLICTS and in
 * docs/thresholds.md. Replace this file only with sourced values.
 */
export type ThresholdDirection = 'high-is-worse' | 'low-is-worse';

export interface DemoThreshold {
  warning: number;
  critical: number;
  unit: string;
  direction: ThresholdDirection;
}

export type ThresholdMetric =
  | 'waterLevel' | 'lad' | 'discharge' | 'turbidity'
  | 'sedimentConcentration' | 'rainfall' | 'flowVelocity';

export const DEMO_THRESHOLDS: Record<ThresholdMetric, DemoThreshold> = {
  waterLevel: { warning: 10, critical: 12, unit: 'm', direction: 'high-is-worse' },
  lad: { warning: 2.5, critical: 1.5, unit: 'm', direction: 'low-is-worse' },
  discharge: { warning: 3500, critical: 4000, unit: 'm³/s', direction: 'high-is-worse' },
  turbidity: { warning: 300, critical: 400, unit: 'NTU', direction: 'high-is-worse' },
  sedimentConcentration: { warning: 600, critical: 800, unit: 'mg/L', direction: 'high-is-worse' },
  rainfall: { warning: 50, critical: 75, unit: 'mm/hr', direction: 'high-is-worse' },
  flowVelocity: { warning: 3.5, critical: 4.0, unit: 'm/s', direction: 'high-is-worse' },
};

export const THRESHOLD_CONFLICTS = [
  {
    metric: 'lad',
    conflict: 'Warning level was 2.0 m on the metric cards but 2.5 m in the site configuration, LAD panel and overview.',
    demonstrationChoice: '2.5 m, because three of the four places used it. Not an authoritative value.',
  },
  {
    metric: 'discharge',
    conflict: 'Critical level was 4000 m³/s on the metric cards; an unused configuration listed flood at 4500 m³/s.',
    demonstrationChoice: '4000 m³/s, the only value the interface ever applied. Not an authoritative value.',
  },
] as const;
