/**
 * A saved calculation: the method exactly as it was, the inputs, and the results. Because the method travels
 * with it, a run can be repeated later and compared with what was saved.
 */
import { DRAFT_LIMITS, compileDraft, fingerprint, readDraft, shortMark, toNumber, type MethodDraft } from './draft';
import { runCalculation, type CalculationResult } from './engine';
import { convert, dimensionOf, isUnit, type Quantity, type Unit } from './units';
import { pointId, type CaseReport } from './verification';

export interface SavedOutput { id: string; name: string; value: number; unit: Unit }
export interface SavedRun {
  id: string;
  name: string;
  notes: string;
  at: string;
  appVersion: string;
  caseId: string;
  caseName: string;
  method: MethodDraft;
  fingerprint: string;
  inputs: Record<string, { value: string; unit: Unit }>;
  status: 'completed' | 'failed' | 'invalid-input';
  /** What was not met or stopped it, in words. */
  messages: string[];
  outputs: SavedOutput[];
}
/** A method as it was at one version, kept unchanged. */
export interface MethodVersion { id: string; methodId: string; version: string; note: string; at: string; fingerprint: string; method: MethodDraft }

/**
 * One short mark for everything that decides a result: the contents of the method, the inputs as given, and the version of the
 * program. Two records with the same mark describe the same calculation, and repeating it must give the same digits.
 */
export const runMark = (methodMark: string, inputs: Readonly<Record<string, Quantity>>, appVersion: string) => shortMark(JSON.stringify([methodMark, Object.entries(inputs).map(([k, q]) => [k, q.value, q.unit]).sort((a, b) => (a[0] < b[0] ? -1 : 1)), appVersion]));
export const markOfRun = (r: SavedRun) => runMark(r.fingerprint, quantities(r.method, r.inputs), r.appVersion);

const quantities = (d: MethodDraft, inputs: SavedRun['inputs']): Record<string, Quantity> => Object.fromEntries(d.parameters.flatMap((p) => { const e = inputs[p.id], v = toNumber(e?.value ?? ''); return Number.isNaN(v) ? [] : [[p.id, { value: v, unit: e.unit }]]; }));
const outputsOf = (r: CalculationResult): SavedOutput[] => [
  ...r.trace.map((t) => ({ id: t.result.id, name: t.result.name, value: t.result.value, unit: t.result.unit })),
  ...(r.status === 'completed' ? r.curves.flatMap((c) => c.points.map((p) => ({ id: pointId(c.id, p.x), name: `${c.title} at ${c.along.symbol} = ${Number(p.x.toPrecision(9))}`, value: p.y, unit: c.unit }))) : []),
];
const messagesOf = (r: CalculationResult) => [...(r.status === 'failed' ? [r.failure.message] : []), ...r.issues.map((i) => i.message)];

/** Calculates and keeps the result. Null when the method has errors. */
export function makeRun(o: Pick<SavedRun, 'id' | 'name' | 'at' | 'appVersion' | 'caseId' | 'caseName' | 'method' | 'inputs'>): SavedRun | null {
  const m = compileDraft(o.method).method;
  if (!m) return null;
  const r = runCalculation(m, quantities(o.method, o.inputs));
  if (r.status === 'awaiting-methodology') return null;
  return { ...structuredClone(o), notes: '', fingerprint: fingerprint(o.method), status: r.status, messages: messagesOf(r), outputs: outputsOf(r) };
}

export interface Repeat { result: CalculationResult | null; same: boolean; differences: string[] }
/** Calculates a saved run again from its own copy of the method. The results must be identical, digit for digit. */
export function repeatRun(run: SavedRun): Repeat {
  const m = compileDraft(run.method).method;
  if (!m) return { result: null, same: false, differences: ['The saved method no longer compiles in this version of the program.'] };
  const result = runCalculation(m, quantities(run.method, run.inputs)), now = outputsOf(result), differences: string[] = [];
  if (result.status !== run.status) differences.push(`It was ${run.status} and is now ${result.status}.`);
  for (const o of run.outputs) { const n = now.find((x) => x.id === o.id); if (!n) differences.push(`${o.id} is no longer calculated.`); else if (n.value !== o.value || n.unit !== o.unit) differences.push(`${o.id} was ${o.value} ${o.unit} and is now ${n.value} ${n.unit}.`); }
  for (const n of now) if (!run.outputs.some((o) => o.id === n.id)) differences.push(`${n.id} is new.`);
  return { result, same: differences.length === 0, differences };
}

export interface RunRow { id: string; name: string; unit: Unit; kind: 'input' | 'result'; values: Array<number | null> }
/** Inputs and results of several runs side by side, in the unit of the first run that has each one. */
export function compareRuns(runs: SavedRun[]): RunRow[] {
  const rows: RunRow[] = [];
  const add = (kind: RunRow['kind'], i: number, id: string, name: string, value: number, unit: Unit) => {
    let row = rows.find((r) => r.kind === kind && r.id === id && dimensionOf(r.unit) === dimensionOf(unit));
    if (!row) rows.push((row = { id, name, unit, kind, values: runs.map(() => null) }));
    row.values[i] = convert(value, unit, row.unit);
  };
  runs.forEach((r, i) => r.method.parameters.forEach((p) => { const e = r.inputs[p.id], v = toNumber(e?.value ?? ''); if (!Number.isNaN(v)) add('input', i, p.id, p.name, v, e.unit); }));
  runs.forEach((r, i) => r.outputs.forEach((o) => add('result', i, o.id, o.name, o.value, o.unit)));
  return rows;
}

/* ---------- reading what was saved ---------- */

/** Every step, and every point of every list. */
const MOST_OUTPUTS = DRAFT_LIMITS.steps + DRAFT_LIMITS.constants + DRAFT_LIMITS.curves * DRAFT_LIMITS.curvePoints;
const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
export function readRun(x: unknown): SavedRun | null {
  const r = rec(x), method = readDraft(r.method);
  if (typeof r.id !== 'string' || !text(r.name, 160).trim() || !method || (r.status !== 'completed' && r.status !== 'failed' && r.status !== 'invalid-input')) return null;
  return {
    id: r.id, name: text(r.name, 160), notes: text(r.notes, 4000), at: text(r.at, 40), appVersion: text(r.appVersion, 40), caseId: text(r.caseId, 200), caseName: text(r.caseName, 200), method, fingerprint: fingerprint(method), status: r.status,
    inputs: Object.fromEntries(Object.entries(rec(r.inputs)).slice(0, 100).flatMap(([k, v]) => { const e = rec(v); return typeof e.value === 'string' && isUnit(e.unit) ? [[k, { value: e.value.slice(0, 40), unit: e.unit }]] : []; })),
    messages: (Array.isArray(r.messages) ? r.messages : []).slice(0, 50).map((m) => text(m, 1000)),
    outputs: (Array.isArray(r.outputs) ? r.outputs : []).slice(0, MOST_OUTPUTS).map(rec).flatMap((o): SavedOutput[] => (typeof o.id === 'string' && typeof o.value === 'number' && Number.isFinite(o.value) && isUnit(o.unit) ? [{ id: o.id, name: text(o.name, 300), value: o.value, unit: o.unit }] : [])),
  };
}
export function readVersion(x: unknown): MethodVersion | null {
  const r = rec(x), method = readDraft(r.method);
  return typeof r.id === 'string' && method ? { id: r.id, methodId: text(r.methodId, 100), version: text(r.version, 20), note: text(r.note, 500), at: text(r.at, 40), fingerprint: fingerprint(method), method } : null;
}

/* ---------- verification results as files ---------- */

/** One row for each published answer, including those that failed or did not run. */
export const verificationRows = (reports: CaseReport[]): Array<Array<string | number>> => [
  ['example', 'source', 'method_version', 'outcome', 'result', 'published', 'calculated', 'unit', 'absolute_error', 'relative_error', 'passed', 'tolerance_basis', 'message'],
  ...reports.flatMap((r): Array<Array<string | number>> => (r.comparisons.length ? r.comparisons.map((c) => [r.title, r.source.locator, r.methodologyVersion, r.outcome, c.resultId, c.expected.value, c.actual ?? '', c.expected.unit, c.absoluteError ?? '', c.relativeError ?? '', c.passed ? 'yes' : 'no', c.toleranceReason, r.message ?? '']) : [[r.title, r.source.locator, r.methodologyVersion, r.outcome, '', '', '', '', '', '', 'no', '', r.message ?? '']])),
];
