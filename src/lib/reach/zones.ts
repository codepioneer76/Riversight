/**
 * Stretches of a reach where the bed changed by more than the user's own limit between two surveys. The program offers no
 * limit: what counts as a deposit worth attention depends on the river and on who asks, so the user writes it with its source.
 */
import type { ReachChange } from './change';

export const MEASURES = {
  mean: { label: 'Mean change of bed level across the section', unit: 'm' },
  peak: { label: 'Greatest change of bed level at one place', unit: 'm' },
  area: { label: 'Area of ground gained or lost in the section', unit: 'm²' },
} as const;
export type Measure = keyof typeof MEASURES;
export interface ZoneRule { change: 'risen' | 'lowered'; measure: Measure; /** The section counts from this value on. */ limit: number; /** Shortest stretch to report, m. */ least: number; basis: string }
export interface Zone { from: number; to: number; sections: number; /** Ground gained or lost between its first and last section, m³. */ volume: number; /** The greatest value of the measure, and where. */ worst: number; worstAt: number }

const valueOf = (r: Pick<ZoneRule, 'change' | 'measure'>, p: ReachChange['points'][number]) => {
  const up = r.change === 'risen';
  if (r.measure === 'area') return up ? p.risen : p.lowered;
  if (r.measure === 'peak') return up ? p.rise : p.fall;
  return ((up ? 1 : -1) * (p.risen - p.lowered)) / (p.to - p.from);
};

/** Neighbouring sections that meet the rule form one zone, from the first to the last of them. Nothing is guessed between sections. */
export function findZones(c: ReachChange, r: ZoneRule): Zone[] {
  // A change of exactly the limit counts, also when subtracting two levels left it a hair below.
  const zones: Zone[] = [], side = r.change, limit = r.limit * (1 - 1e-9);
  for (let i = 0; i < c.points.length;) {
    let j = i;
    while (j < c.points.length && valueOf(r, c.points[j]) >= limit) j++;
    if (j === i) { i++; continue; }
    const run = c.points.slice(i, j), values = run.map((p) => valueOf(r, p)), worst = Math.max(...values), from = run[0].chainage, to = run[run.length - 1].chainage;
    if (to - from >= r.least) zones.push({ from, to, sections: run.length, worst, worstAt: run[values.indexOf(worst)].chainage, volume: run.slice(1).reduce((v, p, k) => v + ((run[k][side] + p[side]) / 2) * (p.chainage - run[k].chainage), 0) });
    i = j;
  }
  return zones;
}
export const describeRule = (r: ZoneRule) => `${MEASURES[r.measure].label}, ${r.change === 'risen' ? 'risen' : 'fallen'} by at least ${r.limit} ${MEASURES[r.measure].unit}${r.least > 0 ? `, over at least ${r.least} m` : ''}`;

export interface RuleText { change: ZoneRule['change']; measure: Measure; limit: string; least: string; basis: string }
/** The rule as typed, or what is missing from it. */
export function readRule(t: RuleText): { ok: true; rule: ZoneRule } | { ok: false; missing: string } {
  const limit = t.limit.trim() === '' ? NaN : Number(t.limit), least = t.least.trim() === '' ? NaN : Number(t.least);
  if (!(limit > 0)) return { ok: false, missing: 'a limit above 0' };
  if (!(least >= 0)) return { ok: false, missing: 'the shortest length, or 0' };
  if (!t.basis.trim()) return { ok: false, missing: 'where the limit comes from' };
  return { ok: true, rule: { change: t.change, measure: t.measure, limit, least, basis: t.basis.trim() } };
}
