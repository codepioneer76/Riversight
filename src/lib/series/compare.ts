/** Comparison of two series that may have been read at different times and in different units. */
import type { Dataset } from '@/lib/datasets/dataset';
import { correlation } from '@/lib/stats';
import { usualStep } from './archive';
import { metricOf, toMetric } from './metricUnits';
import type { Point } from './prepare';

export interface ColumnSeries { id: string; name: string; dataset: string; column: string; unit: string; metric: string | null; points: Point[]; step: number }

/** One column of a time series, in the application's unit when its measure and unit are known. */
export function columnSeries(d: Dataset, column: number): ColumnSeries {
  const f = d.fields[column - 1], k = f?.metric ? toMetric(f.metric, f.unit) : null;
  const points = d.rows.flatMap((r) => (Number.isFinite(r[column]) ? [{ t: r[0], v: r[column] * (k ?? 1) }] : []));
  return { id: `${d.id}:${column}`, name: `${d.name}, ${d.columns[column]}`, dataset: d.name, column: d.columns[column], unit: k !== null && f.metric ? metricOf(f.metric).unit : (f?.unit ?? ''), metric: k !== null ? f.metric : null, points, step: usualStep(points.map((p) => p.t)) };
}

export interface Agreement { pairs: Array<{ t: number; a: number; b: number }>; bias: number; mae: number; rmse: number; r: number | null }
/**
 * How far B is from A at the same times. Each reading of A is paired with the nearest reading of B within
 * half the shorter step, and each reading of B is used at most once. Nothing is interpolated.
 */
export function agreement(a: ColumnSeries, b: ColumnSeries): Agreement | null {
  const [few, many, swap] = a.points.length <= b.points.length ? [a.points, b.points, false] : [b.points, a.points, true];
  const within = Math.min(a.step, b.step) / 2, pairs: Agreement['pairs'] = [];
  let j = 0, last = -1;
  for (const p of few) {
    while (j + 1 < many.length && Math.abs(many[j + 1].t - p.t) <= Math.abs(many[j].t - p.t)) j++;
    if (many.length === 0 || Math.abs(many[j].t - p.t) > within || j === last) continue;
    last = j;
    pairs.push(swap ? { t: p.t, a: many[j].v, b: p.v } : { t: p.t, a: p.v, b: many[j].v });
  }
  if (pairs.length < 3) return null;
  const e = pairs.map((p) => p.b - p.a), n = e.length;
  return { pairs, bias: e.reduce((x, y) => x + y, 0) / n, mae: e.reduce((x, y) => x + Math.abs(y), 0) / n, rmse: Math.sqrt(e.reduce((x, y) => x + y * y, 0) / n), r: correlation(pairs.map((p) => p.a), pairs.map((p) => p.b)) };
}
