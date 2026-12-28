/** Measured discharges set against the one calculated for the same section at the same water level. */
import type { Dataset } from '@/lib/datasets/dataset';
import { sectionProperties, type GroundPoint } from '@/lib/section/geometry';
import { toMetric } from '@/lib/series/metricUnits';
import { sectionDischarge } from './hds4';

export interface Gauging { t: number; stage: number; measured: number; calculated: number }
export interface GaugingSummary { count: number; bias: number; mae: number; /** Mean of calculated over measured. */ ratio: number; above: number }

/** Whether a time series holds both water level and discharge with known units. */
export function gaugingColumns(d: Dataset): { level: number; levelFactor: number; flow: number; flowFactor: number } | null {
  const find = (m: 'waterLevel' | 'discharge') => { const i = d.fields.findIndex((f) => f.metric === m && toMetric(m, f.unit) !== null); return i < 0 ? null : { column: i + 1, factor: toMetric(m, d.fields[i].unit)! }; };
  const a = find('waterLevel'), b = find('discharge');
  return a && b ? { level: a.column, levelFactor: a.factor, flow: b.column, flowFactor: b.factor } : null;
}

/**
 * `zero` is the elevation of the gauge zero in the section's height reference, in metres.
 * Readings with the water below the bed or above the end of the survey are left out and counted.
 */
export function compareGaugings(d: Dataset, points: GroundPoint[], rough: number, slope: number, zero: number): { list: Gauging[]; below: number; above: number; missing: number } {
  const c = gaugingColumns(d), out = { list: [] as Gauging[], below: 0, above: 0, missing: 0 };
  if (!c) return out;
  const bed = Math.min(...points.map((p) => p.elevation));
  for (const r of d.rows) {
    const stage = r[c.level] * c.levelFactor + zero, measured = r[c.flow] * c.flowFactor;
    if (!Number.isFinite(stage) || !Number.isFinite(measured)) { out.missing++; continue; }
    if (stage <= bed) { out.below++; continue; }
    const p = sectionProperties(points, stage);
    if (p.overflowsSurvey) { out.above++; continue; }
    out.list.push({ t: r[0], stage, measured, calculated: sectionDischarge(p.area, p.hydraulicRadius, rough, slope) });
  }
  return out;
}
export function summariseGaugings(l: Gauging[]): GaugingSummary | null {
  if (l.length === 0) return null;
  const e = l.map((g) => g.calculated - g.measured), positive = l.filter((g) => g.measured > 0), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  return { count: l.length, bias: mean(e), mae: mean(e.map(Math.abs)), ratio: positive.length ? mean(positive.map((g) => g.calculated / g.measured)) : NaN, above: e.filter((x) => x > 0).length };
}
