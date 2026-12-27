/**
 * How far the results could be off because the inputs and the values read from charts are only known to within
 * something. The whole calculation is repeated with each doubtful value a little lower and a little higher.
 * It says nothing about whether the method itself fits the river.
 */
import { compileDraft, readPoints, toNumber, type DraftTable, type MethodDraft } from './draft';
import { runCalculation } from './engine';
import type { Quantity, Unit } from './units';

export interface Doubt { kind: 'input' | 'chart'; id: string; name: string; by: number; unit: Unit }
export interface Shift { doubt: Doubt; /** Change of the result with the value lower and higher. Null when the method cannot be calculated there. */ lower: number | null; higher: number | null }
export interface DoubtRow { id: string; name: string; unit: Unit; value: number; shifts: Shift[]; /** Half-width of the range, taking the doubts as independent of each other. Null when one of them could not be calculated. */ around: number | null }

/** Charts whose reading error is stated as a number. */
export const chartDoubts = (d: MethodDraft): Doubt[] => d.tables.flatMap((t) => { const by = toNumber(t.error ?? ''); return t.kind === 'chart' && by > 0 ? [{ kind: 'chart' as const, id: t.id, name: t.name, by, unit: t.y.unit }] : []; });

/** Every point of a chart moved up or down by the same amount, written out in full precision. */
const moved = (t: DraftTable, by: number): DraftTable => ({ ...t, points: readPoints(t.points, t.twoWay).points.map((p) => [...(p.z === null ? [] : [p.z]), p.x, p.y + by].join(', ')).join('\n') });

export function resultRanges(d: MethodDraft, inputs: Readonly<Record<string, Quantity>>, doubts: readonly Doubt[]): DoubtRow[] | null {
  const run = (method: MethodDraft, q: Readonly<Record<string, Quantity>>) => { const m = compileDraft(method).method; if (!m) return null; const r = runCalculation(m, q); return r.status === 'completed' ? r : null; };
  const base = run(d, inputs);
  if (!base) return null;
  const at = (x: Doubt, sign: 1 | -1) => (x.kind === 'chart'
    ? run({ ...d, tables: d.tables.map((t) => (t.id === x.id ? moved(t, sign * x.by) : t)) }, inputs)
    : run(d, { ...inputs, [x.id]: { value: inputs[x.id].value + sign * x.by, unit: inputs[x.id].unit } }));
  const runs = doubts.map((x) => ({ x, low: at(x, -1), high: at(x, 1) }));
  return base.trace.filter((t) => d.steps.some((s) => s.id === t.result.id)).map((t) => {
    const { id, name, unit, value } = t.result;
    const shifts = runs.map(({ x, low, high }): Shift => ({ doubt: x, lower: low ? low.outputs[id].value - value : null, higher: high ? high.outputs[id].value - value : null }));
    return { id, name, unit, value, shifts, around: shifts.some((s) => s.lower === null || s.higher === null) ? null : Math.hypot(...shifts.map((s) => Math.max(Math.abs(s.lower!), Math.abs(s.higher!)))) };
  });
}
