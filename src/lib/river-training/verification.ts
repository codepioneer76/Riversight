/**
 * Numerical VERIFICATION: does the program reproduce a published solved example?
 * It says nothing about whether a design would perform in a real river. That is
 * engineering VALIDATION, which needs field evidence and is outside this module.
 */
import { runCalculation } from './engine';
import type { MethodologyDefinition, SourceReference } from './types';
import { convert, dimensionOf, type Quantity } from './units';

export interface ExpectedValue extends Quantity {
  resultId: string;
  /** At least one is required. A result passes if it is within EVERY tolerance given. */
  tolerance: { absolute?: number; relative?: number };
  /** Why this tolerance is fair, for example "source prints two decimals". */
  toleranceReason: string;
  /** The value as printed, digit for digit, so that a tolerance can be judged against the last digit. */
  printed?: string;
}

export interface ReferenceCase {
  id: string;
  title: string;
  methodologyId: string;
  source: SourceReference;
  inputs: Record<string, Quantity>;
  expected: ExpectedValue[];
  /** Suspected misprints or ambiguities in the source. */
  notes?: string[];
}

export interface Comparison {
  resultId: string;
  expected: Quantity;
  /** In the unit of the expected value. Null when the program produced no value. */
  actual: number | null;
  absoluteError: number | null;
  /** Null when the expected value is zero. */
  relativeError: number | null;
  passed: boolean;
  toleranceReason: string;
}

export interface CaseReport {
  caseId: string;
  title: string;
  source: SourceReference;
  methodologyVersion: string;
  outcome: 'passed' | 'failed' | 'not-run';
  message?: string;
  comparisons: Comparison[];
}

/** Names one point of a list, for example S@30. The place is rounded to nine digits so that 0.1 + 0.2 is 0.3. */
export const pointId = (list: string, x: number) => `${list}@${Number(x.toPrecision(9))}`;

export function compare(e: ExpectedValue, actual: Quantity | undefined): Comparison {
  const { absolute, relative } = e.tolerance;
  if (absolute === undefined && relative === undefined) throw new Error(`${e.resultId}: a tolerance is required.`);
  if ([absolute, relative].some((t) => t !== undefined && !(t >= 0))) throw new Error(`${e.resultId}: tolerances cannot be negative.`);
  if (!e.toleranceReason.trim()) throw new Error(`${e.resultId}: the tolerance must be justified.`);
  const base = { resultId: e.resultId, expected: { value: e.value, unit: e.unit }, toleranceReason: e.toleranceReason };
  // A published value in the unit of another kind of quantity can never be matched.
  if (!actual || dimensionOf(actual.unit) !== dimensionOf(e.unit)) return { ...base, actual: null, absoluteError: null, relativeError: null, passed: false };

  const value = convert(actual.value, actual.unit, e.unit);
  const absoluteError = Math.abs(value - e.value);
  const relativeError = e.value === 0 ? null : absoluteError / Math.abs(e.value);
  const passed =
    (absolute === undefined || absoluteError <= absolute) &&
    (relative === undefined || (relativeError === null ? absoluteError === 0 : relativeError <= relative));
  return { ...base, actual: value, absoluteError, relativeError, passed };
}

export function verifyCase(m: MethodologyDefinition, c: ReferenceCase): CaseReport {
  const base = { caseId: c.id, title: c.title, source: c.source, methodologyVersion: m.version };
  const notRun = (message: string): CaseReport => ({ ...base, outcome: 'not-run', message, comparisons: [] });
  if (c.methodologyId !== m.id) return notRun('This case belongs to a different method.');
  if (c.expected.length === 0) return notRun('This case lists no expected values.');

  const run = runCalculation(m, c.inputs);
  if (run.status === 'awaiting-methodology') return notRun('The reference methodology has not been supplied.');
  if (run.status === 'invalid-input') return { ...base, outcome: 'failed', message: run.issues.map((i) => i.message).join(' '), comparisons: [] };

  const outputs: Record<string, Quantity> = Object.fromEntries(run.trace.map((t) => [t.result.id, { value: t.result.value, unit: t.result.unit }]));
  if (run.status === 'completed') for (const l of run.curves) for (const p of l.points) outputs[pointId(l.id, p.x)] = { value: p.y, unit: l.unit };
  const comparisons = c.expected.map((e) => compare(e, outputs[e.resultId]));
  return {
    ...base,
    outcome: run.status === 'completed' && comparisons.every((x) => x.passed) ? 'passed' : 'failed',
    ...(run.status === 'failed' && { message: `Stopped at ${run.failure.stepId}: ${run.failure.message}` }),
    comparisons,
  };
}

export interface VerificationSummary { passed: number; failed: number; notRun: number; verified: boolean }

/** `verified` is true only when there is at least one case and every case ran and passed. */
export function summarise(reports: CaseReport[]): VerificationSummary {
  const n = (o: CaseReport['outcome']) => reports.filter((r) => r.outcome === o).length;
  return { passed: n('passed'), failed: n('failed'), notRun: n('not-run'), verified: reports.length > 0 && n('passed') === reports.length };
}
