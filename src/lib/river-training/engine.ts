import { LookupError, checkTable, type Lookup } from './lookup';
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
  /** Values read from tables and charts in this step. */
  lookups?: Lookup[];
}

/** One condition of the method, checked as soon as everything it needs is known. */
export interface CheckEntry { id: string; title: string; text: string; source: SourceReference; severity: 'stop' | 'warn'; holds: boolean }
/** Why a calculation stopped. `math` covers division by zero, roots of negative numbers and overflow. */
export type FailureCode = 'math' | 'no-solution' | 'outside-table' | 'condition' | 'definition';
/** A result that is a list. Every point was calculated; none is interpolated. */
export interface CurveResult { id: string; title: string; equation: string; source: SourceReference; along: { symbol: string; name: string; unit: Unit }; unit: Unit; inputs: Array<{ id: string; symbol: string; value: number; unit: Unit }>; points: Array<{ x: number; y: number }> }
export interface Failure { stepId: string; code: FailureCode; message: string }

/** An input as it was typed, and the number that went into the equations. */
export interface GivenInput { id: string; symbol: string; name: string; given: Quantity; used: Quantity }
interface RunIdentity { methodologyId: string; methodologyVersion: string }

export type CalculationResult = RunIdentity & (
  | { status: 'awaiting-methodology'; issues: Issue[]; trace: [] }
  | { status: 'invalid-input'; issues: Issue[]; trace: [] }
  | { status: 'failed'; given: GivenInput[]; issues: Issue[]; trace: TraceEntry[]; checks: CheckEntry[]; failure: Failure }
  | { status: 'completed'; given: GivenInput[]; issues: Issue[]; trace: TraceEntry[]; checks: CheckEntry[]; outputs: Record<string, Quantity>; curves: CurveResult[] }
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
  for (const t of m.tables ?? []) { cite(t.source, `table "${t.id}"`); const wrong = checkTable(t); if (wrong.length) fail(`table "${t.id}": ${wrong[0]}`); }
  const stepIds = new Set<string>();
  for (const s of m.steps) {
    if (stepIds.has(s.id)) fail(`step "${s.id}" is defined twice.`);
    stepIds.add(s.id);
    cite(s.source, `step "${s.id}"`);
    if (!s.equation.trim()) fail(`step "${s.id}" has no equation text.`);
    for (const u of s.uses) if (!known.has(u)) fail(`step "${s.id}" uses "${u}" before it is known.`);
    define(s.result.id);
  }
  for (const c of m.conditions ?? []) {
    if (stepIds.has(c.id)) fail(`condition "${c.id}" has the name of a step.`);
    stepIds.add(c.id);
    cite(c.source, `condition "${c.id}"`);
    if (c.uses.length === 0) fail(`condition "${c.id}" uses no value.`);
    for (const u of c.uses) if (!known.has(u)) fail(`condition "${c.id}" uses "${u}", which is not known.`);
  }
  for (const c of m.curves ?? []) {
    cite(c.source, `list "${c.id}"`);
    if (!c.equation.trim()) fail(`list "${c.id}" has no equation text.`);
    for (const u of c.uses) if (!known.has(u)) fail(`list "${c.id}" uses "${u}", which is not known.`);
  }
  for (const c of m.curves ?? []) define(c.id);
}

/** Gives a step only the values it declared, so the trace always shows every input. */
function scopedValues(step: Pick<CalculationStep, 'uses'>, all: Values): Values {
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

  const given = m.parameters.map((p): GivenInput => ({ id: p.id, symbol: p.symbol, name: p.name, given: { value: inputs[p.id].value, unit: inputs[p.id].unit }, used: { value: values[p.id], unit: p.unit } }));
  const checks: CheckEntry[] = [], issues = [...checked.issues];
  const stopped = (stepId: string, code: FailureCode, message: string): CalculationResult => ({ ...identity, status: 'failed', given, issues, trace, checks, failure: { stepId, code, message } });
  /** Checks every condition whose values are all known by now. Returns a failure when one must stop the calculation. */
  const checkConditions = (): CalculationResult | null => {
    for (const c of m.conditions ?? []) {
      if (checks.some((x) => x.id === c.id) || !c.uses.every((u) => Object.hasOwn(values, u))) continue;
      let holds: boolean;
      try { holds = c.holds(scopedValues(c, values)); } catch (e) { return stopped(c.id, e instanceof LookupError ? 'outside-table' : 'math', e instanceof Error ? e.message : 'The condition could not be checked.'); }
      const { id, title, text, source, severity } = c;
      checks.push({ id, title, text, source, severity, holds });
      if (holds) continue;
      const message = `${title}: ${text} is not met (${source.locator}).`;
      if (severity === 'stop') return stopped(id, 'condition', message);
      issues.push({ severity: 'warning', code: 'CONDITION_NOT_MET', parameterId: id, message });
    }
    return null;
  };
  const early = checkConditions();
  if (early) return early;

  for (const step of m.steps) {
    const failure = (code: FailureCode, message: string) => stopped(step.id, code, message);
    let raw: ReturnType<CalculationStep['evaluate']>;
    try {
      raw = step.evaluate(scopedValues(step, values));
    } catch (e) {
      return failure(e instanceof LookupError ? 'outside-table' : e instanceof RangeError ? 'no-solution' : 'definition', e instanceof Error ? e.message : 'The step could not be calculated.');
    }
    const { value, convergence, lookups } = typeof raw === 'number' ? { value: raw, convergence: undefined, lookups: undefined } : raw;
    if (!Number.isFinite(value)) return failure('math', 'The step did not produce a finite number. Look for a division by zero, a root or logarithm of a negative number, or a result that is too large.');
    if (convergence && !convergence.converged) return failure('no-solution', `The iteration did not converge in ${convergence.iterations} iterations.`);

    trace.push({
      stepId: step.id, title: step.title, equation: step.equation, source: step.source,
      inputs: step.uses.map((id) => ({ id, value: values[id], ...labels.get(id)! })),
      result: { ...step.result, value },
      ...(convergence && { convergence }),
      ...(step.readFromChart && { readFromChart: step.readFromChart }),
      ...(lookups?.length && { lookups }),
    });
    values[step.result.id] = value;
    labels.set(step.result.id, { symbol: step.result.symbol, unit: step.result.unit });
    outputs[step.result.id] = { value, unit: step.result.unit };
    const broken = checkConditions();
    if (broken) return broken;
  }
  const curves: CurveResult[] = [];
  for (const c of m.curves ?? []) {
    let points: CurveResult['points'];
    try { points = c.points(scopedValues(c, values)); } catch (e) { return stopped(c.id, e instanceof LookupError ? 'outside-table' : e instanceof RangeError ? 'no-solution' : 'definition', e instanceof Error ? e.message : 'The list could not be calculated.'); }
    if (points.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return stopped(c.id, 'math', 'The list holds a value that is not a finite number.');
    curves.push({ id: c.id, title: c.title, equation: c.equation, source: c.source, along: c.along, unit: c.unit, inputs: c.uses.map((id) => ({ id, value: values[id], ...labels.get(id)! })), points });
  }
  return { ...identity, status: 'completed', given, issues, trace, checks, outputs, curves };
}
