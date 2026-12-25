/** Alert rules: the only source of warning and critical states in the application. */
import { DEMO_THRESHOLDS, type ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';

export type Severity = 'warning' | 'critical';
export interface AlertRule {
  id: string;
  name: string;
  metric: ThresholdMetric;
  /** Null means every station. */
  stationIds: string[] | null;
  /** above: met when the value reaches the limit. below: met when the value is under it. */
  side: 'above' | 'below';
  value: number;
  severity: Severity;
  /** Readings in a row before the state changes, so noise near a limit does not flood the log. */
  hold: number;
  enabled: boolean;
  /** Where the limit comes from. Never empty for a rule the user writes. */
  basis: string;
}

/** `unset` means nothing was compared, because no rule applies. It must never be shown as normal. */
export type ThresholdState = 'normal' | 'warning' | 'critical' | 'unknown' | 'unset';
export type KnownState = 'normal' | 'warning' | 'critical';

export const RULE_LIMITS = { rules: 100, hold: [1, 48], name: 100, basis: 300 } as const;
export const HOLD_READINGS = 3;

const DEMO_BASIS = 'Demonstration value carried over from version 1. No source.';
/** The demonstration limits as rules. They apply to simulated data only. */
export const DEMO_RULES: AlertRule[] = SENSOR_METRICS.flatMap((m) => (['warning', 'critical'] as const).map((severity): AlertRule => {
  const t = DEMO_THRESHOLDS[m.key];
  return { id: `demo:${m.key}:${severity}`, name: `${m.shortLabel} ${severity}`, metric: m.key, stationIds: null, side: t.direction === 'low-is-worse' ? 'below' : 'above', value: t[severity], severity, hold: HOLD_READINGS, enabled: true, basis: DEMO_BASIS };
}));
export const isDemoRule = (r: { id: string }) => r.id.startsWith('demo:');

const RANK: Record<Severity, number> = { warning: 1, critical: 2 };
export const meets = (r: AlertRule, v: number) => (r.side === 'above' ? v >= r.value : v < r.value);

/** The state of one value, and the rule that decided it. */
export function judge(rules: AlertRule[], v: number): { state: ThresholdState; rule: AlertRule | null } {
  if (!Number.isFinite(v)) return { state: 'unknown', rule: null };
  if (rules.length === 0) return { state: 'unset', rule: null };
  let worst: AlertRule | null = null;
  for (const r of rules) if (meets(r, v) && (!worst || RANK[r.severity] > RANK[worst.severity])) worst = r;
  return { state: worst?.severity ?? 'normal', rule: worst };
}

/** Rules in force, looked up by station and measure. */
export interface RuleBook { rules: AlertRule[]; for: (stationId: string, metric: ThresholdMetric) => AlertRule[]; key: string }
export function ruleBook(rules: AlertRule[]): RuleBook {
  const active = rules.filter((r) => r.enabled), cache = new Map<string, AlertRule[]>();
  return {
    rules: active,
    key: active.map((r) => [r.id, r.metric, r.stationIds?.join('+') ?? '*', r.side, r.value, r.severity, r.hold].join('|')).join(';'),
    for(stationId, metric) {
      const k = `${stationId}:${metric}`;
      let hit = cache.get(k);
      if (!hit) cache.set(k, (hit = active.filter((r) => r.metric === metric && (r.stationIds === null || r.stationIds.includes(stationId)))));
      return hit;
    },
  };
}
export const DEMO_BOOK = ruleBook(DEMO_RULES);

export const describeLimit = (r: AlertRule) => `${r.side === 'above' ? 'at or above' : 'below'} ${r.value}`;
/** Lines for a chart: one for each rule in force. */
export const limitLines = (rules: AlertRule[]) => rules.map((r) => ({ value: r.value, label: `${isDemoRule(r) ? 'Demonstration' : ''} ${r.severity}`.trim().replace(/^./, (c) => c.toUpperCase()) + ` ${r.value}`, severity: r.severity, side: r.side }));

const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim() !== '' && v.length <= max;
/** Rebuilds a stored rule, or null when anything about it is wrong. */
export function readRule(x: unknown): AlertRule | null {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  if (!text(r.id, 100) || r.id.startsWith('demo:') || !text(r.name, RULE_LIMITS.name) || !text(r.basis, RULE_LIMITS.basis)) return null;
  const metric = SENSOR_METRICS.find((m) => m.key === r.metric)?.key;
  if (!metric || (r.side !== 'above' && r.side !== 'below') || (r.severity !== 'warning' && r.severity !== 'critical')) return null;
  if (typeof r.value !== 'number' || !Number.isFinite(r.value) || !Number.isInteger(r.hold) || (r.hold as number) < RULE_LIMITS.hold[0] || (r.hold as number) > RULE_LIMITS.hold[1]) return null;
  const stationIds = r.stationIds === null ? null : Array.isArray(r.stationIds) && r.stationIds.length > 0 && r.stationIds.every((s) => typeof s === 'string') ? (r.stationIds as string[]) : undefined;
  if (stationIds === undefined) return null;
  return { id: r.id, name: r.name, metric, stationIds, side: r.side, value: r.value, severity: r.severity, hold: r.hold as number, enabled: r.enabled !== false, basis: r.basis };
}
