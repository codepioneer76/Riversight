/** The steps between raw readings and what is charted and summarised, so that both always use the same values. */
import type { ThresholdMetric } from '@/config/demoThresholds';
import { QUALITY_DEFAULTS, checkQuality, type QualityFlag } from '@/lib/analysis/quality';
import { aggregate } from '@/lib/analysis/history';
import type { Period } from '@/lib/timeAxis';
import type { TelemetryReading } from '@/types/telemetry';
import { gaps, pointsOf } from './archive';

export interface Point { t: number; v: number }
export interface Preparation {
  /** Leaves out readings flagged as stuck or as spikes. */
  dropFlagged: boolean;
  /** Mean of each hour or day, or every reading. */
  period: Period | null;
}
export const RAW: Preparation = { dropFlagged: false, period: null };
export interface Prepared {
  points: Point[];
  /** Usual time between points after preparation. */
  step: number;
  /** Readings before preparation, and how many were left out as flagged. */
  read: number;
  dropped: number;
  flags: QualityFlag[];
  gaps: Array<{ from: number; to: number }>;
  /** Mean share of expected readings behind each period, from 0 to 1. One when readings are used as they are. */
  coverage: number;
}
const LENGTH: Record<Period, number> = { hour: 3_600_000, day: 86_400_000, week: 604_800_000, month: 2_629_800_000 };

export function prepare(rows: TelemetryReading[], metric: ThresholdMetric, step: number, o: Preparation): Prepared {
  const raw = pointsOf(rows, metric), flags = checkQuality(raw, step, { ...QUALITY_DEFAULTS, zeroIsNormal: metric === 'rainfall' });
  let kept = raw;
  if (o.dropFlagged) {
    const bad = flags.filter((f) => f.kind !== 'missing');
    kept = bad.length ? raw.filter((p) => !bad.some((f) => p.t >= f.from && p.t <= f.to)) : raw;
  }
  // A period shorter than the step between readings would only copy them.
  const period = o.period && LENGTH[o.period] > step ? o.period : null;
  if (!period) return { points: kept, step, read: raw.length, dropped: raw.length - kept.length, flags, gaps: gaps(kept, step), coverage: 1 };
  const groups = aggregate(kept, period, step), points = groups.map((g) => ({ t: g.t, v: g.mean }));
  return { points, step: LENGTH[period], read: raw.length, dropped: raw.length - kept.length, flags, gaps: gaps(points, LENGTH[period]), coverage: groups.length ? groups.reduce((a, g) => a + g.coverage, 0) / groups.length : 0 };
}

/** Values of two series at the same times. Times that only one of them has are left out. */
export function pairUp(a: Point[], b: Point[]): Array<{ t: number; a: number; b: number }> {
  const other = new Map(b.map((p) => [p.t, p.v]));
  return a.flatMap((p) => { const v = other.get(p.t); return v === undefined ? [] : [{ t: p.t, a: p.v, b: v }]; });
}

/** Several series on one axis for a chart, with at most about `most` points. Every value drawn is a real one. */
export function chartRows(series: Record<string, Point[]>, step: number, most = 400): Array<{ x: number } & Record<string, number | null>> {
  const keys = Object.keys(series), all = keys.flatMap((k) => (series[k].length ? [series[k][0].t, series[k][series[k].length - 1].t] : []));
  if (all.length === 0) return [];
  const from = Math.min(...all), to = Math.max(...all), bucket = step * Math.max(1, Math.ceil((to - from) / step / most));
  const slots = new Map<number, { x: number } & Record<string, number | null>>(), nearest = new Map<string, number>();
  const n = Math.round((to - from) / bucket);
  // Months are uneven, so their slots come from the points themselves instead of an even grid.
  const even = step < LENGTH.month;
  if (even) for (let i = 0; i <= n; i++) slots.set(i, { x: from + i * bucket, ...Object.fromEntries(keys.map((k) => [k, null])) } as { x: number } & Record<string, number | null>);
  for (const k of keys) for (const p of series[k]) {
    const i = even ? Math.round((p.t - from) / bucket) : p.t, away = even ? Math.abs(p.t - (from + i * bucket)) : 0;
    let s = slots.get(i);
    if (!s) slots.set(i, (s = { x: p.t, ...Object.fromEntries(keys.map((q) => [q, null])) } as { x: number } & Record<string, number | null>));
    if (away >= (nearest.get(`${k}${i}`) ?? Infinity)) continue;
    nearest.set(`${k}${i}`, away);
    s[k] = p.v;
    if (keys.length === 1) s.x = p.t;
  }
  return [...slots.values()].sort((a, b) => a.x - b.x);
}
