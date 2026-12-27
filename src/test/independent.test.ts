/**
 * The program against independent/recalculate.py, which works out the same quantities with NumPy, SciPy and GEOS and never
 * calls this code. The results were saved in data/independent.json; `python independent/recalculate.py` checks them again.
 */
import { expect, it } from 'vitest';
import { HYDRAULIC_CASES, HYDRAULIC_METHODS } from '@/lib/hydraulics/hds4';
import { INDEPENDENT, worstDifferences } from './independent';
import { publishedSuites, runCalculation } from '@/lib/river-training';

it('every group agrees within its limit', () => {
  const rows = worstDifferences();
  expect(rows.map((r) => r.group)).toHaveLength(10);
  expect(rows.filter((r) => !(r.worst <= r.allowed))).toEqual([]);
  expect(rows.every((r) => r.values > 0)).toBe(true);
});
it('the saved inputs hold what makes the comparison worth something', () => {
  // Real ground with both gain and loss, more than one zone, a dry crest and a drowned one, and pulses of several lengths.
  expect(INDEPENDENT.change.risen).toBeGreaterThan(1000); expect(INDEPENDENT.change.lowered).toBeGreaterThan(1000);
  expect(INDEPENDENT.zones.found.length).toBeGreaterThan(1);
  expect(new Set(INDEPENDENT.spurs.map((s) => s.crest > s.stage)).size).toBe(2); expect(new Set(INDEPENDENT.spurs.map((s) => s.bank)).size).toBe(2);
  expect(new Set(INDEPENDENT.pressure.pulses.map((p) => p.readings)).size).toBeGreaterThan(3);
});
it('covers every example of both documents', () => {
  expect(Object.keys(INDEPENDENT.channels).sort()).toEqual(HYDRAULIC_CASES.map((c) => c.id).sort());
  expect(HYDRAULIC_METHODS).toHaveLength(3);
  for (const s of publishedSuites) { const r = runCalculation(s.method, s.cases[0].inputs), mine = INDEPENDENT.handbook[s.method.id.includes('spur') ? 'spur' : 'revetment']; expect(r.trace.filter((t) => t.inputs.length).map((t) => t.result.id).sort()).toEqual(Object.keys(mine).sort()); }
});
