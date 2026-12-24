import type { CalculationStep, ConvergenceRecord, MethodologyDefinition, SourceReference, Values } from './types';
import type { Quantity, Unit } from './units';
import { validateInputs, type Issue } from './validation';

export interface TraceEntry {
  stepId: string;
  title: string;
  equation: string;
  source: SourceReference;
  inputs: Array<{ id: string; symbol: string; value: number; unit: Unit }>;
  /** Full precision. Round only when displaying. */
  result: { id: string; symbol: string; name: string; value: number; unit: Unit };
  convergence?: ConvergenceRecord;
  readFromChart?: { uncertainty: string };
}

interface RunIdentity { methodologyId: string; methodologyVersion: string }

export type CalculationResult = RunIdentity & (
  | { status: 'awaiting-methodology'; issues: Issue[]; trace: [] }
  | { status: 'invalid-input'; issues: Issue[]; trace: [] }
  | { status: 'failed'; issues: Issue[]; trace: TraceEntry[]; failure: { stepId: string; message: string } }
  | { status: 'completed'; issues: Issue[]; trace: TraceEntry[]; outputs: Record<string, Quantity> }
);

export class MethodologyDefinitionError extends Error {}

/** Catches mistakes in how a methodology was transcribed, before any number is calculated. */
export function checkDefinition(m: MethodologyDefinition): void {
  const fail = (msg: string) => { throw new MethodologyDefinitionError(`${m.id}: ${msg}`); };
  if (m.status === 'awaiting-reference') {
    if (m.parameters.length || m.steps.length) fail('a method awaiting its reference cannot contain parameters or steps.');
    return;
  }
  if (!m.reference) return fail('a reference document is required.');
  if (m.steps.length === 0) fail('at least one step is required.');

  const cite = (s: SourceReference, what: string) => {
    if (s.documentId !== m.reference!.id) fail(`${what} cites an unknown document.`);
    if (!s.locator.trim()) fail(`${what} has no page, equation or table number.`);
  };
  const known = new Set<string>();
  const define = (id: string) => { if (known.has(id)) fail(`"${id}" is defined twice.`); known.add(id); };
  for (const p of m.parameters) {
    define(p.id);
    cite(p.source, `parameter "${p.id}"`);
    if (p.applicability) cite(p.applicability.source, `applicability of "${p.id}"`);
  }
  const stepIds = new Set<string>();
  for (const s of m.steps) {
    if (stepIds.has(s.id)) fail(`step "${s.id}" is defined twice.`);
    stepIds.add(s.id);
    cite(s.source, `step "${s.id}"`);
    if (!s.equation.trim()) fail(`step "${s.id}" has no equation text.`);
    for (const u of s.uses) if (!known.has(u)) fail(`step "${s.id}" uses "${u}" before it is known.`);
    define(s.result.id);
  }
}

/** Gives a step only the values it declared, so the trace always shows every input. */
function scopedValues(step: CalculationStep, all: Values): Values {
  const allowed = Object.fromEntries(step.uses.map((id) => [id, all[id]]));
  return new Proxy(allowed, {
    get(target, key) {
      if (typeof key === 'string' && !Object.hasOwn(target, key)) throw new Error(`Step read "${key}" without declaring it.`);
      return Reflect.get(target, key);
    },
  });
}

/** Deterministic: the same methodology and inputs always give the same result. */
export function runCalculation(m: MethodologyDefinition, inputs: Readonly<Record<string, Quantity>>): CalculationResult {
  checkDefinition(m);
  const identity: RunIdentity = { methodologyId: m.id, methodologyVersion: m.version };
  if (m.status === 'awaiting-reference') return { ...identity, status: 'awaiting-methodology', issues: [], trace: [] };

  const checked = validateInputs(m, inputs);
  if (!checked.ok) return { ...identity, status: 'invalid-input', issues: checked.issues, trace: [] };

  const labels = new Map(m.parameters.map((p) => [p.id, { symbol: p.symbol, unit: p.unit }]));
  const values: Record<string, number> = { ...checked.values };
  const trace: TraceEntry[] = [];
  const outputs: Record<string, Quantity> = {};

  for (const step of m.steps) {
    const failure = (message: string): CalculationResult => ({ ...identity, status: 'failed', issues: checked.issues, trace, failure: { stepId: step.id, message } });
    let raw: ReturnType<CalculationStep['evaluate']>;
    try {
      raw = step.evaluate(scopedValues(step, values));
    } catch (e) {
      return failure(e instanceof Error ? e.message : 'The step could not be calculated.');
    }
    const { value, convergence } = typeof raw === 'number' ? { value: raw, convergence: undefined } : raw;
    if (!Number.isFinite(value)) return failure('The step did not produce a finite number.');
    if (convergence && !convergence.converged) return failure(`The iteration did not converge in ${convergence.iterations} iterations.`);

    trace.push({
      stepId: step.id, title: step.title, equation: step.equation, source: step.source,
      inputs: step.uses.map((id) => ({ id, value: values[id], ...labels.get(id)! })),
      result: { ...step.result, value },
      ...(convergence && { convergence }),
      ...(step.readFromChart && { readFromChart: step.readFromChart }),
    });
    values[step.result.id] = value;
    labels.set(step.result.id, { symbol: step.result.symbol, unit: step.result.unit });
    outputs[step.result.id] = { value, unit: step.result.unit };
  }
  return { ...identity, status: 'completed', issues: checked.issues, trace, outputs };
}
