/**
 * A methodology typed in by the user from their own reference. RIVERSIGHT supplies
 * no equation, coefficient or example. A draft compiles to the same definition the
 * engine runs, and always has the status "under review".
 */
import { ExpressionError, evaluate, isIdentifier, isPlainSI, namesIn, parseExpression, unitHint, type Node } from './expression';
import { bisect } from './iteration';
import type { CalculationStep, MethodologyDefinition, ParameterDefinition, SourceReference } from './types';
import { isUnit, type Quantity, type Unit } from './units';
import type { ReferenceCase } from './verification';

export interface DraftParameter { key: string; id: string; name: string; unit: Unit; locator: string; min: string; max: string }
export interface DraftStep {
  key: string; id: string; name: string; unit: Unit; locator: string;
  /** As printed, for the record. */
  equation: string;
  /** What is calculated. For a solved step, the expression that must equal zero. */
  expression: string;
  /** Solve for the result by bisection between two bounds. */
  solve: { low: string; high: string; tolerance: string } | null;
}
export interface DraftExpected { id: string; value: string; unit: Unit; tolerance: string; relative: boolean; reason: string }
export interface DraftCase { key: string; title: string; locator: string; inputs: Record<string, { value: string; unit: Unit }>; expected: DraftExpected[] }
export interface MethodDraft {
  id: string;
  title: string;
  version: string;
  reference: { title: string; authors: string; edition: string; year: string };
  parameters: DraftParameter[];
  steps: DraftStep[];
  cases: DraftCase[];
  updatedAt: string;
}

export const DRAFT_LIMITS = { drafts: 20, parameters: 60, steps: 80, cases: 40, text: 300, expression: 1000 } as const;
export const emptyDraft = (id: string, title: string, now: string): MethodDraft => ({ id, title, version: '0.1.0', reference: { title: '', authors: '', edition: '', year: '' }, parameters: [], steps: [], cases: [], updatedAt: now });

export interface DraftProblem { where: string; level: 'error' | 'hint'; message: string }
export interface CompiledDraft { method: MethodologyDefinition | null; cases: ReferenceCase[]; problems: DraftProblem[] }

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
export const toNumber = (s: string): number => (NUMBER.test(s.trim()) ? Number(s) : NaN);

export function compileDraft(d: MethodDraft): CompiledDraft {
  const problems: DraftProblem[] = [];
  const error = (where: string, message: string) => void problems.push({ where, level: 'error', message });
  const hint = (where: string, message: string) => void problems.push({ where, level: 'hint', message });
  const doc = `draft:${d.id}`;
  const cite = (locator: string): SourceReference => ({ documentId: doc, locator: locator.trim() });

  if (!d.reference.title.trim() || !d.reference.authors.trim()) error('Reference', 'Enter the title and author of the document the equations come from.');
  const year = toNumber(d.reference.year);
  if (!Number.isInteger(year) || year < 1500 || year > 2200) error('Reference', 'Enter the year of the document.');
  if (d.steps.length === 0) error('Equations', 'Add at least one equation.');

  const units: Record<string, Unit> = {};
  const define = (where: string, id: string, unit: Unit) => {
    if (!isIdentifier(id)) error(where, `"${id}" cannot be a symbol. Use a letter, then letters, digits or _, and not a function name.`);
    else if (Object.hasOwn(units, id)) error(where, `The symbol ${id} is defined twice.`);
    units[id] = unit;
  };
  const parameters = d.parameters.map((p): ParameterDefinition => {
    const where = `Input ${p.id || '?'}`;
    define(where, p.id, p.unit);
    if (!p.name.trim()) error(where, 'Enter its name.');
    if (!p.locator.trim()) error(where, 'Enter the page, equation or table it comes from.');
    const bound = (s: string, label: string) => { if (!s.trim()) return undefined; const v = toNumber(s); if (Number.isNaN(v)) error(where, `Its ${label} limit is not a number.`); return v; };
    const min = bound(p.min, 'lower'), max = bound(p.max, 'upper');
    if (min !== undefined && max !== undefined && min > max) error(where, 'Its lower limit is above its upper limit.');
    if (!isPlainSI(p.unit)) hint(where, `The equations receive the number in ${p.unit}. Check that the source expects that unit.`);
    return { id: p.id, symbol: p.id, name: p.name.trim(), unit: p.unit, source: cite(p.locator), ...((min !== undefined || max !== undefined) && { validRange: { ...(min !== undefined && { min }), ...(max !== undefined && { max }) } }) };
  });

  const steps = d.steps.map((s): CalculationStep | null => {
    const where = `Equation for ${s.id || '?'}`;
    if (!s.name.trim()) error(where, 'Enter the name of the result.');
    if (!s.locator.trim()) error(where, 'Enter its page and equation number.');
    if (!s.equation.trim()) error(where, 'Enter the equation as printed.');
    const read = (text: string, label: string): Node | null => { try { return parseExpression(text); } catch (e) { if (e instanceof ExpressionError) { error(where, `${label}: ${e.message}`); return null; } throw e; } };
    const known = { ...units };
    const check = (n: Node, own: boolean) => {
      const missing = namesIn(n).filter((x) => !Object.hasOwn(known, x) && !(own && x === s.id));
      for (const x of missing) error(where, `${x} is not an input or an earlier result.`);
      return missing.length === 0;
    };
    const tree = read(s.expression, s.solve ? 'Expression that must be zero' : 'Expression');
    const bounds = s.solve && [read(s.solve.low, 'Lower bound'), read(s.solve.high, 'Upper bound')];
    const tolerance = s.solve ? toNumber(s.solve.tolerance) : 0;
    if (s.solve && !(tolerance > 0)) error(where, 'Enter a tolerance above zero.');
    let ok = tree !== null && check(tree, s.solve !== null);
    if (tree && s.solve && !namesIn(tree).includes(s.id)) { error(where, `The expression must contain ${s.id}, the value to solve for.`); ok = false; }
    if (bounds) for (const b of bounds) ok = b !== null && check(b, false) && ok;
    if (tree && ok) { const h = unitHint(tree, { ...known, [s.id]: s.unit }, s.solve ? 'zero' : s.unit); if (h) hint(where, `${h} This is normal for an empirical equation. Otherwise check the source.`); }
    define(where, s.id, s.unit);
    if (!tree || !ok || (s.solve && !(tolerance > 0))) return null;
    const uses = [...new Set([tree, ...(bounds ?? [])].flatMap((n) => (n ? namesIn(n) : [])))].filter((x) => x !== s.id);
    return {
      id: s.id, title: s.name.trim(), equation: s.equation.trim(), source: cite(s.locator), uses, result: { id: s.id, symbol: s.id, name: s.name.trim(), unit: s.unit },
      evaluate: (v) => {
        const values = Object.fromEntries(uses.map((u) => [u, v[u]]));
        if (!bounds) return evaluate(tree, values);
        return bisect((x) => evaluate(tree, { ...values, [s.id]: x }), evaluate(bounds[0]!, values), evaluate(bounds[1]!, values), { tolerance, maxIterations: 200 });
      },
    };
  });

  const cases = d.cases.map((c, i): ReferenceCase | null => {
    const where = c.title.trim() || `Example ${i + 1}`;
    const before = problems.length;
    if (!c.title.trim()) error(where, 'Enter a title.');
    if (!c.locator.trim()) error(where, 'Enter the page or example number.');
    const inputs: Record<string, Quantity> = {};
    for (const p of d.parameters) { const q = c.inputs[p.id], v = toNumber(q?.value ?? ''); if (Number.isNaN(v)) error(where, `Enter ${p.id}.`); else inputs[p.id] = { value: v, unit: q.unit }; }
    if (c.expected.length === 0) error(where, 'Add at least one published answer.');
    const expected = c.expected.flatMap((e) => {
      const value = toNumber(e.value), t = toNumber(e.tolerance);
      if (!d.steps.some((s) => s.id === e.id)) { error(where, `${e.id || 'An answer'} is not a result of this method.`); return []; }
      if (Number.isNaN(value)) { error(where, `Enter the published value of ${e.id}.`); return []; }
      if (!(t >= 0)) { error(where, `Enter a tolerance for ${e.id}.`); return []; }
      if (!e.reason.trim()) { error(where, `Explain the tolerance for ${e.id}, for example "printed to two decimals".`); return []; }
      return [{ resultId: e.id, value, unit: e.unit, tolerance: e.relative ? { relative: t / 100 } : { absolute: t }, toleranceReason: e.reason.trim() }];
    });
    return problems.slice(before).some((p) => p.level === 'error') ? null : { id: c.key, title: c.title.trim(), methodologyId: d.id, source: cite(c.locator), inputs, expected };
  });

  // A faulty example must not stop the method from running.
  const blocked = problems.some((p) => p.level === 'error' && !d.cases.some((c, i) => p.where === (c.title.trim() || `Example ${i + 1}`)));
  const good = steps.filter((s): s is CalculationStep => s !== null);
  return {
    problems,
    cases: cases.filter((c): c is ReferenceCase => c !== null),
    method: blocked || good.length !== d.steps.length ? null : {
      id: d.id, version: d.version, title: d.title, status: 'under-review', parameters, steps: good,
      reference: { id: doc, title: d.reference.title.trim(), authors: d.reference.authors.trim(), edition: d.reference.edition.trim() || 'not stated', year },
    },
  };
}

/* ---------- reading untrusted files ---------- */

const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const str = (x: unknown, max: number = DRAFT_LIMITS.text) => (typeof x === 'string' ? x.slice(0, max) : '');
const unit = (x: unknown): Unit => (isUnit(x) ? x : '1');
const list = (x: unknown, max: number) => (Array.isArray(x) ? x.slice(0, max).map(rec) : []);

export function readDraft(x: unknown): MethodDraft | null {
  const r = rec(x), ref = rec(r.reference);
  if (typeof r.id !== 'string' || !r.id || !str(r.title).trim() || !Array.isArray(r.parameters) || !Array.isArray(r.steps) || !Array.isArray(r.cases)) return null;
  const L = DRAFT_LIMITS;
  return {
    id: r.id.slice(0, 100), title: str(r.title), version: str(r.version, 20) || '0.1.0', updatedAt: str(r.updatedAt, 40),
    reference: { title: str(ref.title), authors: str(ref.authors), edition: str(ref.edition), year: str(ref.year, 10) },
    parameters: list(r.parameters, L.parameters).map((p, i) => ({ key: str(p.key, 100) || `p${i}`, id: str(p.id, 32), name: str(p.name), unit: unit(p.unit), locator: str(p.locator), min: str(p.min, 40), max: str(p.max, 40) })),
    steps: list(r.steps, L.steps).map((s, i) => { const v = rec(s.solve); return { key: str(s.key, 100) || `s${i}`, id: str(s.id, 32), name: str(s.name), unit: unit(s.unit), locator: str(s.locator), equation: str(s.equation, L.expression), expression: str(s.expression, L.expression), solve: s.solve ? { low: str(v.low), high: str(v.high), tolerance: str(v.tolerance, 40) } : null }; }),
    cases: list(r.cases, L.cases).map((c, i) => ({
      key: str(c.key, 100) || `c${i}`, title: str(c.title), locator: str(c.locator),
      inputs: Object.fromEntries(Object.entries(rec(c.inputs)).filter(([k]) => isIdentifier(k)).slice(0, L.parameters).map(([k, q]) => [k, { value: str(rec(q).value, 40), unit: unit(rec(q).unit) }])),
      expected: list(c.expected, L.steps).map((e) => ({ id: str(e.id, 32), value: str(e.value, 40), unit: unit(e.unit), tolerance: str(e.tolerance, 40), relative: e.relative === true, reason: str(e.reason) })),
    })),
  };
}
export const exportDraft = (d: MethodDraft) => JSON.stringify({ format: 'riversight-method', schema: 1, method: d }, null, 2);
export function importDraft(text: string): { ok: true; draft: MethodDraft } | { ok: false; error: string } {
  let file: Record<string, unknown>;
  try { file = rec(JSON.parse(text)); } catch { return { ok: false, error: 'This file is not valid JSON.' }; }
  if (file.format !== 'riversight-method' || file.schema !== 1) return { ok: false, error: 'This is not a RIVERSIGHT method file.' };
  const draft = readDraft(file.method);
  return draft ? { ok: true, draft } : { ok: false, error: 'The method file is incomplete or damaged.' };
}

/** Rectangle arithmetic, to learn the editor with. It is not river engineering. */
export function practiceDraft(id: string, now: string): MethodDraft {
  const p = (key: string, sym: string, name: string): DraftParameter => ({ key, id: sym, name, unit: 'm', locator: 'Practice', min: '0', max: '' });
  return {
    ...emptyDraft(id, 'Practice: a rectangle', now), reference: { title: 'Practice arithmetic, not engineering', authors: 'RIVERSIGHT', edition: '1', year: '2026' },
    parameters: [p('p1', 'a', 'Side a'), p('p2', 'b', 'Side b')],
    steps: [
      { key: 's1', id: 'A', name: 'Area', unit: 'm²', locator: 'Practice 1', equation: 'A = a b', expression: 'a*b', solve: null },
      { key: 's2', id: 'd', name: 'Diagonal', unit: 'm', locator: 'Practice 2', equation: 'd = √(a² + b²)', expression: 'sqrt(a^2 + b^2)', solve: null },
      { key: 's3', id: 's', name: 'Side of the square with the same area', unit: 'm', locator: 'Practice 3', equation: 's² − A = 0', expression: 's^2 - A', solve: { low: '0', high: 'a + b', tolerance: '1e-9' } },
    ],
    cases: [{ key: 'c1', title: 'Sides 3 m and 4 m', locator: 'Practice example', inputs: { a: { value: '3', unit: 'm' }, b: { value: '4', unit: 'm' } }, expected: [{ id: 'A', value: '12', unit: 'm²', tolerance: '0', relative: false, reason: 'Exact' }, { id: 'd', value: '5', unit: 'm', tolerance: '1e-9', relative: false, reason: 'Exact apart from rounding' }, { id: 's', value: '3.464', unit: 'm', tolerance: '0.0005', relative: false, reason: 'Written to three decimals' }] }],
  };
}
