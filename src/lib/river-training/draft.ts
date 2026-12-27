/**
 * A methodology typed in by the user from their own reference. RIVERSIGHT supplies
 * no equation, coefficient or example. A draft compiles to the same definition the
 * engine runs, and always has the status "under review".
 */
import { ExpressionError, evaluate, isIdentifier, isPlainSI, namesIn, parseExpression, tablesIn, unitHint, type Node, type TableReaders } from './expression';
import { MOST_UNKNOWNS, bisect, solveTogether } from './iteration';
import { checkTable, makeLookup, type Lookup, type LookupTable } from './lookup';
import type { CalculationStep, ConditionDefinition, CurveDefinition, MethodologyDefinition, ParameterDefinition, SourceReference } from './types';
import { dimensionOf, isUnit, type Quantity, type Unit } from './units';
import { pointId, type ReferenceCase } from './verification';

export interface DraftParameter { key: string; id: string; name: string; unit: Unit; locator: string; min: string; max: string }
/** A fixed number that the source gives, such as a coefficient. Named, so that its page is on record and it appears in the trace. */
export interface DraftConstant { key: string; id: string; name: string; value: string; unit: Unit; locator: string }
/** Something the source takes for granted. It is reported with every result and not calculated. */
export interface DraftAssumption { key: string; text: string; locator: string }
export interface DraftStep {
  key: string; id: string; name: string; unit: Unit; locator: string;
  /** As printed, for the record. */
  equation: string;
  /** What is calculated. For a solved step, the expression that must equal zero. */
  expression: string;
  /**
   * Solve for the result between two bounds: by bisection, or together with the other equations that carry the
   * same mark, when each of them needs the result of another.
   */
  solve: { low: string; high: string; tolerance: string; together?: string } | null;
}
export interface DraftAxis { name: string; unit: Unit; log: boolean }
/** A printed table, or a chart read by eye or by marking a picture of it. Used in an expression like a function: k(x) or k(x, z). */
export interface DraftTable {
  key: string; id: string; name: string; locator: string; kind: 'table' | 'chart';
  x: DraftAxis; y: DraftAxis; z: DraftAxis; twoWay: boolean;
  /** One point on each line: x, y or, with two entries, z, x, y. */
  points: string;
  uncertainty: string;
  /** The same reading error as a number, in the unit of the value. Optional. With it, its effect on the results can be calculated. */
  error?: string;
}
/** A result that is a list: one equation, repeated while one quantity runs from one value to another. */
export interface DraftCurve { key: string; id: string; name: string; unit: Unit; locator: string; equation: string; expression: string; along: { id: string; name: string; unit: Unit; from: string; to: string; step: string } }
/** A relation that the source requires (stop) or that limits where its method applies (warn). */
export interface DraftCondition { key: string; title: string; locator: string; expression: string; severity: 'stop' | 'warn' }
export interface DraftExpected { id: string; value: string; unit: Unit; tolerance: string; relative: boolean; reason: string }
export interface DraftCase { key: string; title: string; locator: string; inputs: Record<string, { value: string; unit: Unit }>; expected: DraftExpected[]; /** What was found when an answer did not match, or a suspected misprint. */ notes: string }
export interface MethodDraft {
  id: string;
  title: string;
  version: string;
  reference: { title: string; authors: string; edition: string; year: string };
  parameters: DraftParameter[];
  constants: DraftConstant[];
  assumptions: DraftAssumption[];
  steps: DraftStep[];
  tables: DraftTable[];
  conditions: DraftCondition[];
  curves?: DraftCurve[];
  cases: DraftCase[];
  updatedAt: string;
}

export const DRAFT_LIMITS = { drafts: 20, parameters: 60, steps: 80, cases: 40, tables: 30, conditions: 40, constants: 60, assumptions: 60, notes: 2000, points: 40_000, curves: 20, curvePoints: 500, text: 300, expression: 1000 } as const;
export const emptyDraft = (id: string, title: string, now: string): MethodDraft => ({ id, title, version: '0.1.0', reference: { title: '', authors: '', edition: '', year: '' }, parameters: [], constants: [], assumptions: [], steps: [], tables: [], conditions: [], cases: [], updatedAt: now });
export const emptyAxis = (): DraftAxis => ({ name: '', unit: '1', log: false });

export interface DraftProblem { where: string; level: 'error' | 'hint'; message: string }
export interface CompiledDraft { method: MethodologyDefinition | null; cases: ReferenceCase[]; problems: DraftProblem[] }

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
export const toNumber = (s: string): number => (NUMBER.test(s.trim()) ? Number(s) : NaN);

/** Reads the points of a table. Lines may use commas, semicolons, tabs or spaces. */
export function readPoints(text: string, twoWay: boolean): { points: Array<{ z: number | null; x: number; y: number }>; problems: string[] } {
  const points: Array<{ z: number | null; x: number; y: number }> = [], problems: string[] = [], want = twoWay ? 3 : 2;
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const cells = line.trim().split(/\s*[,;\t]\s*|\s+/).filter(Boolean), v = cells.map(toNumber);
    if (v.length !== want || v.some(Number.isNaN)) { if (problems.length < 5) problems.push(`Line ${i + 1} needs ${want} numbers: ${twoWay ? 'curve, across, value' : 'across, value'}.`); return; }
    points.push(twoWay ? { z: v[0], x: v[1], y: v[2] } : { z: null, x: v[0], y: v[1] });
  });
  return { points, problems };
}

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
    if (!id) error(where, 'Enter a symbol.');
    else if (!isIdentifier(id)) error(where, `"${id}" cannot be a symbol. Use a letter, then letters, digits or _, and not a function name.`);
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

  const constants = d.constants.map((c): CalculationStep => {
    const where = `Constant ${c.id || '?'}`, value = toNumber(c.value);
    define(where, c.id, c.unit);
    if (!c.name.trim()) error(where, 'Enter its name.');
    if (!c.locator.trim()) error(where, 'Enter the page, equation or table it comes from.');
    if (Number.isNaN(value)) error(where, 'Enter its value as a number.');
    return { id: c.id, title: `${c.name.trim()} (constant)`, equation: `${c.id} = ${c.value.trim()}`, source: cite(c.locator), uses: [], result: { id: c.id, symbol: c.id, name: c.name.trim(), unit: c.unit }, evaluate: () => value };
  });
  d.assumptions.forEach((a, i) => { if (!a.text.trim()) error(`Assumption ${i + 1}`, 'Enter what is assumed.'); if (!a.locator.trim()) error(`Assumption ${i + 1}`, 'Enter the page it comes from.'); });

  const tables: LookupTable[] = [], arity: Record<string, number> = {}, shapes: Record<string, LookupTable> = {}, readers: Record<string, (...x: number[]) => number> = {};
  for (const t of d.tables) {
    const where = `Table ${t.id || '?'}`, before = problems.length;
    if (!t.id) error(where, 'Enter a name to use in equations.');
    else if (!isIdentifier(t.id)) error(where, `"${t.id}" cannot be a name. Use a letter, then letters, digits or _, and not a function name.`);
    else if (Object.hasOwn(units, t.id) || Object.hasOwn(arity, t.id)) error(where, `The name ${t.id} is used twice.`);
    if (!t.name.trim()) error(where, 'Enter what it gives.');
    if (!t.locator.trim()) error(where, 'Enter the table or figure number and page.');
    if (!t.x.name.trim() || !t.y.name.trim() || (t.twoWay && !t.z.name.trim())) error(where, 'Name every entry and the value it gives.');
    const read = readPoints(t.points, t.twoWay);
    read.problems.forEach((p) => error(where, p));
    if (isIdentifier(t.id)) arity[t.id] = t.twoWay ? 2 : 1;
    const axis = (a: DraftAxis) => ({ name: a.name.trim(), unit: a.unit, log: a.log });
    const table: LookupTable = { id: t.id, name: t.name.trim(), source: cite(t.locator), kind: t.kind, x: axis(t.x), y: axis(t.y), z: t.twoWay ? axis(t.z) : null, points: read.points, uncertainty: t.uncertainty.trim() };
    shapes[t.id] = table;
    if (read.problems.length === 0) checkTable(table).forEach((p) => error(where, p));
    if (problems.slice(before).some((p) => p.level === 'error')) continue;
    tables.push(table);
    readers[t.id] = makeLookup(table);
  }
  const usable = (n: Node) => tablesIn(n).every((t) => Object.hasOwn(readers, t));
  /** Evaluates and notes every value read from a table on the way. */
  const noting = (into: Lookup[]): TableReaders => Object.fromEntries(tables.map((t) => [t.id, (x: number, z?: number) => { const y = readers[t.id](x, z as number); into.push({ table: t.id, name: t.name, kind: t.kind, locator: t.source.locator, x, z: z ?? null, y }); return y; }]));

  const togetherOf = (s: DraftStep) => s.solve?.together?.trim() ?? '';
  const steps = d.steps.map((s): CalculationStep | null => {
    const where = `Equation for ${s.id || '?'}`;
    // Equations with the same mark are solved at once. They may read each other's results, so they must stand next to each other.
    const mark = togetherOf(s), group = mark ? d.steps.filter((x) => togetherOf(x) === mark) : [s], solo = group.length < 2;
    if (mark && solo) error(where, `No other equation is marked “${mark}”. Solving together needs at least two.`);
    if (!solo) {
      const first = d.steps.indexOf(group[0]);
      if (group.length > MOST_UNKNOWNS) error(where, `At most ${MOST_UNKNOWNS} equations can be solved together.`);
      if (d.steps.slice(first, first + group.length).some((x) => togetherOf(x) !== mark)) error(where, `Put the equations marked “${mark}” directly below each other.`);
      if (new Set(group.map((x) => x.id)).size !== group.length) error(where, 'Each equation of a set needs its own unknown.');
    }
    if (!s.name.trim()) error(where, 'Enter the name of the result.');
    if (!s.locator.trim()) error(where, 'Enter its page and equation number.');
    if (!s.equation.trim()) error(where, 'Enter the equation as printed.');
    const read = (text: string, label: string): Node | null => { try { return parseExpression(text, arity); } catch (e) { if (e instanceof ExpressionError) { error(where, `${label}: ${e.message}`); return null; } throw e; } };
    const known = { ...units }, partners = new Set(group.map((x) => x.id));
    for (const x of group) if (x !== s) known[x.id] = x.unit;
    const check = (n: Node, own: boolean) => {
      const missing = namesIn(n).filter((x) => (own ? !Object.hasOwn(known, x) && x !== s.id : !Object.hasOwn(known, x) || (!solo && partners.has(x))));
      for (const x of missing) error(where, `${x} is not an input or an earlier result.`);
      return missing.length === 0;
    };
    const tree = read(s.expression, s.solve ? 'Expression that must be zero' : 'Expression');
    const bounds = s.solve && [read(s.solve.low, 'Lower bound'), read(s.solve.high, 'Upper bound')];
    const tolerance = s.solve ? toNumber(s.solve.tolerance) : 0;
    if (s.solve && !(tolerance > 0)) error(where, 'Enter a tolerance above zero.');
    let ok = tree !== null && check(tree, s.solve !== null);
    if (tree && s.solve && !namesIn(tree).some((x) => partners.has(x))) { error(where, `The expression must contain ${s.id}, the value to solve for.`); ok = false; }
    if (bounds) for (const b of bounds) ok = b !== null && check(b, false) && ok;
    if (tree && ok) { const h = unitHint(tree, { ...known, [s.id]: s.unit }, s.solve ? 'zero' : s.unit, shapes); if (h) hint(where, `${h} This is normal for an empirical equation. Otherwise check the source.`); }
    if (Object.hasOwn(arity, s.id)) error(where, `The name ${s.id} is used twice.`);
    define(where, s.id, s.unit);
    if (!tree || !ok || (s.solve && !(tolerance > 0))) return null;
    if (![tree, ...(bounds ?? [])].every((n) => n === null || usable(n))) return null;
    if (!solo) {
      // Every equation of the set is read again here, because each step carries the whole set. The same set always gives the same answer.
      const quiet = (text: string): Node | null => { try { return parseExpression(text, arity); } catch (e) { if (e instanceof ExpressionError) return null; throw e; } };
      const set = group.map((x) => ({ f: quiet(x.expression), low: quiet(x.solve!.low), high: quiet(x.solve!.high), tolerance: toNumber(x.solve!.tolerance) }));
      if (group.length > MOST_UNKNOWNS || set.some((x) => !x.f || !x.low || !x.high || !(x.tolerance > 0) || ![x.f, x.low, x.high].every((n) => usable(n!)))) return null;
      const reads = [...new Set(set.flatMap((x) => [x.f!, x.low!, x.high!].flatMap(namesIn)))].filter((x) => !partners.has(x)), at = group.indexOf(s);
      const drawn = tablesIn(tree).map((t) => shapes[t]).filter((t) => t.kind === 'chart');
      return {
        id: s.id, title: s.name.trim(), equation: s.equation.trim(), source: cite(s.locator), uses: reads, result: { id: s.id, symbol: s.id, name: s.name.trim(), unit: s.unit },
        ...(drawn.length && { readFromChart: { uncertainty: drawn.map((t) => t.uncertainty).join('; ') } }),
        evaluate: (v) => {
          const values = Object.fromEntries(reads.map((u) => [u, v[u]])), withThese = (x: number[]) => ({ ...values, ...Object.fromEntries(group.map((g, i) => [g.id, x[i]])) });
          const r = solveTogether(set.map((q) => (x: number[]) => evaluate(q.f!, withThese(x), readers)), set.map((q) => ({ low: evaluate(q.low!, values, readers), high: evaluate(q.high!, values, readers), tolerance: q.tolerance })));
          const lookups: Lookup[] = [];
          evaluate(tree, withThese(r.values), noting(lookups));
          return { value: r.values[at], convergence: r.convergence, lookups };
        },
      };
    }
    const charts = tablesIn(tree).map((t) => shapes[t]).filter((t) => t.kind === 'chart');
    const uses = [...new Set([tree, ...(bounds ?? [])].flatMap((n) => (n ? namesIn(n) : [])))].filter((x) => x !== s.id);
    return {
      id: s.id, title: s.name.trim(), equation: s.equation.trim(), source: cite(s.locator), uses, result: { id: s.id, symbol: s.id, name: s.name.trim(), unit: s.unit },
      ...(charts.length && { readFromChart: { uncertainty: charts.map((t) => t.uncertainty).join('; ') } }),
      evaluate: (v) => {
        const lookups: Lookup[] = [];
        const values = Object.fromEntries(uses.map((u) => [u, v[u]]));
        if (!bounds) return { value: evaluate(tree, values, noting(lookups)), lookups };
        const solved = bisect((x) => evaluate(tree, { ...values, [s.id]: x }, readers), evaluate(bounds[0]!, values, readers), evaluate(bounds[1]!, values, readers), { tolerance, maxIterations: 200 });
        // The tables are read once more at the answer, so that the trace shows the values that belong to it.
        evaluate(tree, { ...values, [s.id]: solved.value }, noting(lookups));
        return { ...solved, lookups };
      },
    };
  });

  const conditions = d.conditions.map((c, i): ConditionDefinition | null => {
    const where = c.title.trim() ? `Condition ${c.title.trim()}` : `Condition ${i + 1}`;
    if (!c.title.trim()) error(where, 'Enter what it requires.');
    if (!c.locator.trim()) error(where, 'Enter the page or clause it comes from.');
    let tree: Node;
    try { tree = parseExpression(c.expression, arity); } catch (e) { if (e instanceof ExpressionError) { error(where, e.message); return null; } throw e; }
    if (tree.t !== 'bin' || !['<', '<=', '>', '>='].includes(tree.op)) { error(where, 'Write a comparison, for example a/b <= 0.4.'); return null; }
    const uses = namesIn(tree), missing = uses.filter((x) => !Object.hasOwn(units, x));
    for (const x of missing) error(where, `${x} is not an input or a result.`);
    if (uses.length === 0) error(where, 'It compares no input or result.');
    if (missing.length || uses.length === 0 || !usable(tree)) return null;
    const h = unitHint(tree, units, 'zero', shapes);
    if (h && !h.startsWith('The right side')) hint(where, h);
    return { id: `condition:${c.key}`, title: c.title.trim(), text: c.expression.trim(), source: cite(c.locator), uses, severity: c.severity, holds: (v) => evaluate(tree, Object.fromEntries(uses.map((u) => [u, v[u]])), readers) === 1 };
  });

  const curves = (d.curves ?? []).map((c): CurveDefinition | null => {
    const where = `List ${c.id || '?'}`, before = problems.length;
    if (!c.name.trim()) error(where, 'Enter what the list gives.');
    if (!c.locator.trim()) error(where, 'Enter its page and equation number.');
    if (!c.equation.trim()) error(where, 'Enter the equation as printed.');
    if (!c.along.name.trim()) error(where, 'Name the quantity that runs.');
    if (!isIdentifier(c.along.id)) error(where, 'Enter a symbol for the quantity that runs.');
    else if (Object.hasOwn(units, c.along.id) || Object.hasOwn(arity, c.along.id)) error(where, `The symbol ${c.along.id} is already used. Choose another for the quantity that runs.`);
    const read = (text: string, label: string, own: boolean): Node | null => {
      let n: Node;
      try { n = parseExpression(text, arity); } catch (e) { if (e instanceof ExpressionError) { error(where, `${label}: ${e.message}`); return null; } throw e; }
      for (const x of namesIn(n)) if (!Object.hasOwn(units, x) && !(own && x === c.along.id)) error(where, `${label}: ${x} is not an input or a result.`);
      return n;
    };
    const f = read(c.expression, 'Formula', true), from = read(c.along.from, 'From', false), to = read(c.along.to, 'To', false), step = read(c.along.step, 'Step', false);
    if (f && problems.length === before) { const h = unitHint(f, { ...units, [c.along.id]: c.along.unit }, c.unit, shapes); if (h) hint(where, `${h} This is normal for an empirical equation. Otherwise check the source.`); }
    const wrong = problems.slice(before).some((p) => p.level === 'error');
    if (!wrong || !Object.hasOwn(units, c.id)) define(where, c.id, c.unit);
    if (problems.slice(before).some((p) => p.level === 'error') || !f || !from || !to || !step || ![f, from, to, step].every(usable)) return null;
    const uses = [...new Set([f, from, to, step].flatMap(namesIn))].filter((x) => x !== c.along.id);
    return {
      id: c.id, title: c.name.trim(), equation: c.equation.trim(), source: cite(c.locator), uses, unit: c.unit, along: { symbol: c.along.id, name: c.along.name.trim(), unit: c.along.unit },
      points: (v) => {
        const values = Object.fromEntries(uses.map((u) => [u, v[u]])), [a, b, h] = [from, to, step].map((n) => evaluate(n, values, readers));
        if (!(h > 0) || !(b >= a)) throw new RangeError('A list needs a step above zero, and an end that is not before its start.');
        const n = Math.floor((b - a) / h + 1e-9) + 1;
        if (n > DRAFT_LIMITS.curvePoints) throw new RangeError(`The list would hold ${n} values. The most is ${DRAFT_LIMITS.curvePoints}: use a larger step.`);
        return Array.from({ length: n }, (_, i) => { const x = a + i * h; return { x, y: evaluate(f, { ...values, [c.along.id]: x }, readers) }; });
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
      // S@30 is the value of the list S where the running quantity is 30.
      const [list, place] = e.id.split('@'), point = (d.curves ?? []).some((q) => q.id === list) && !Number.isNaN(toNumber(place ?? ''));
      if (!point && !d.steps.some((s) => s.id === e.id)) { error(where, `${e.id || 'An answer'} is not a result of this method.`); return []; }
      if (Number.isNaN(value)) { error(where, `Enter the published value of ${e.id}.`); return []; }
      if (!(t >= 0)) { error(where, `Enter a tolerance for ${e.id}.`); return []; }
      const made = point ? d.curves!.find((q) => q.id === list)!.unit : d.steps.find((s) => s.id === e.id)!.unit;
      if (dimensionOf(made) !== dimensionOf(e.unit)) { error(where, `The published value of ${e.id} is in ${e.unit === '1' ? 'no unit' : e.unit}, but the method gives ${e.id} in ${made === '1' ? 'no unit' : made}.`); return []; }
      if (!e.reason.trim()) { error(where, `Explain the tolerance for ${e.id}, for example "printed to two decimals".`); return []; }
      return [{ resultId: point ? pointId(list, toNumber(place)) : e.id, value, unit: e.unit, tolerance: e.relative ? { relative: t / 100 } : { absolute: t }, toleranceReason: e.reason.trim(), printed: e.value.trim() }];
    });
    return problems.slice(before).some((p) => p.level === 'error') ? null : { id: c.key, title: c.title.trim(), methodologyId: d.id, source: cite(c.locator), inputs, expected, ...(c.notes.trim() && { notes: [c.notes.trim()] }) };
  });

  // A faulty example must not stop the method from running.
  const blocked = problems.some((p) => p.level === 'error' && !d.cases.some((c, i) => p.where === (c.title.trim() || `Example ${i + 1}`)));
  const good = steps.filter((s): s is CalculationStep => s !== null);
  return {
    problems,
    cases: cases.filter((c): c is ReferenceCase => c !== null),
    method: blocked || good.length !== d.steps.length || curves.some((c) => c === null) ? null : {
      id: d.id, version: d.version, title: d.title, status: 'under-review', parameters, steps: [...constants, ...good], tables, assumptions: d.assumptions.map((a) => ({ text: a.text.trim(), source: cite(a.locator) })), conditions: conditions.filter((c): c is ConditionDefinition => c !== null), ...(curves.length && { curves: curves.filter((c): c is CurveDefinition => c !== null) }),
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
    constants: list(r.constants, L.constants).map((c, i) => ({ key: str(c.key, 100) || `n${i}`, id: str(c.id, 32), name: str(c.name), value: str(c.value, 40), unit: unit(c.unit), locator: str(c.locator) })),
    assumptions: list(r.assumptions, L.assumptions).map((a, i) => ({ key: str(a.key, 100) || `a${i}`, text: str(a.text, L.notes), locator: str(a.locator) })),
    steps: list(r.steps, L.steps).map((s, i) => { const v = rec(s.solve); return { key: str(s.key, 100) || `s${i}`, id: str(s.id, 32), name: str(s.name), unit: unit(s.unit), locator: str(s.locator), equation: str(s.equation, L.expression), expression: str(s.expression, L.expression), solve: s.solve ? { low: str(v.low), high: str(v.high), tolerance: str(v.tolerance, 40), ...(str(v.together, 40).trim() && { together: str(v.together, 40) }) } : null }; }),
    tables: list(r.tables, L.tables).map((t, i) => { const axis = (x: unknown): DraftAxis => { const a = rec(x); return { name: str(a.name), unit: unit(a.unit), log: a.log === true }; }; return { key: str(t.key, 100) || `t${i}`, id: str(t.id, 32), name: str(t.name), locator: str(t.locator), kind: t.kind === 'chart' ? 'chart' as const : 'table' as const, x: axis(t.x), y: axis(t.y), z: axis(t.z), twoWay: t.twoWay === true, points: str(t.points, L.points), uncertainty: str(t.uncertainty), ...(str(t.error, 40).trim() && { error: str(t.error, 40) }) }; }),
    conditions: list(r.conditions, L.conditions).map((c, i) => ({ key: str(c.key, 100) || `k${i}`, title: str(c.title), locator: str(c.locator), expression: str(c.expression, L.expression), severity: c.severity === 'stop' ? 'stop' as const : 'warn' as const })),
    ...(list(r.curves, L.curves).length && { curves: list(r.curves, L.curves).map((c, i) => { const a = rec(c.along); return { key: str(c.key, 100) || `l${i}`, id: str(c.id, 32), name: str(c.name), unit: unit(c.unit), locator: str(c.locator), equation: str(c.equation, L.expression), expression: str(c.expression, L.expression), along: { id: str(a.id, 32), name: str(a.name), unit: unit(a.unit), from: str(a.from), to: str(a.to), step: str(a.step) } }; }) }),
    cases: list(r.cases, L.cases).map((c, i) => ({
      key: str(c.key, 100) || `c${i}`, title: str(c.title), locator: str(c.locator),
      inputs: Object.fromEntries(Object.entries(rec(c.inputs)).filter(([k]) => isIdentifier(k)).slice(0, L.parameters).map(([k, q]) => [k, { value: str(rec(q).value, 40), unit: unit(rec(q).unit) }])),
      expected: list(c.expected, L.steps).map((e) => ({ id: str(e.id, 32), value: str(e.value, 40), unit: unit(e.unit), tolerance: str(e.tolerance, 40), relative: e.relative === true, reason: str(e.reason) })), notes: str(c.notes, L.notes),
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
    cases: [{ key: 'c1', title: 'Sides 3 m and 4 m', locator: 'Practice example', inputs: { a: { value: '3', unit: 'm' }, b: { value: '4', unit: 'm' } }, expected: [{ id: 'A', value: '12', unit: 'm²', tolerance: '0', relative: false, reason: 'Exact' }, { id: 'd', value: '5', unit: 'm', tolerance: '1e-9', relative: false, reason: 'Exact apart from rounding' }, { id: 's', value: '3.464', unit: 'm', tolerance: '0.0005', relative: false, reason: 'Written to three decimals' }], notes: '' }],
  };
}

/* ---------- order and versions ---------- */

const reads = (s: DraftStep, tables: Record<string, number>): string[] => [s.expression, s.solve?.low ?? '', s.solve?.high ?? ''].flatMap((t) => { if (!t.trim()) return []; try { return namesIn(parseExpression(t, tables)); } catch (e) { if (e instanceof ExpressionError) return []; throw e; } }).filter((x) => x !== s.id);

/** Puts equations in an order in which each one reads only what is already known, changing as little as possible. */
export function orderSteps(d: MethodDraft): { ok: true; steps: DraftStep[]; moved: number } | { ok: false; circle: string[] } {
  const tables = Object.fromEntries(d.tables.map((t) => [t.id, t.twoWay ? 2 : 1])), results = new Set(d.steps.map((s) => s.id));
  // Equations that are solved together move as one, and what they read from each other is not a circle.
  const set = (s: DraftStep) => { const m = s.solve?.together?.trim(); return m ? d.steps.filter((x) => x.solve?.together?.trim() === m) : [s]; };
  const needs = new Map(d.steps.map((s) => { const own = set(s), ids = new Set(own.map((x) => x.id)); return [s.key, own.flatMap((x) => reads(x, tables)).filter((x) => results.has(x) && !ids.has(x))]; }));
  const done = new Set<string>(), out: DraftStep[] = [];
  let left = [...d.steps];
  while (left.length) {
    const next = left.find((s) => needs.get(s.key)!.every((x) => done.has(x)));
    if (!next) return { ok: false, circle: left.map((s) => s.id) };
    const now = set(next);
    for (const s of now) { out.push(s); done.add(s.id); }
    left = left.filter((s) => !now.includes(s));
  }
  return { ok: true, steps: out, moved: out.filter((s, i) => s !== d.steps[i]).length };
}

/** The parts of a method that decide its results, in a fixed form. */
const essence = (d: MethodDraft) => ({
  reference: d.reference, parameters: d.parameters.map(({ id, name, unit: u, locator, min, max }) => ({ id, name, unit: u, locator, min, max })), steps: d.steps.map(({ id, name, unit: u, locator, equation, expression, solve }) => ({ id, name, unit: u, locator, equation, expression, solve })),
  tables: d.tables.map(({ id, name, locator, kind, x, y, z, twoWay, points, uncertainty }) => ({ id, name, locator, kind, x, y, z: twoWay ? z : null, points: readPoints(points, twoWay).points, uncertainty })), conditions: d.conditions.map(({ title, locator, expression, severity }) => ({ title, locator, expression, severity })),
  // Left out when empty, so that methods kept before these existed keep their mark.
  ...(d.constants.length && { constants: d.constants.map(({ id, name, value, unit: u, locator }) => ({ id, name, value, unit: u, locator })) }), ...(d.assumptions.length && { assumptions: d.assumptions.map(({ text, locator }) => ({ text, locator })) }),
  ...(d.curves?.length && { curves: d.curves.map(({ id, name, unit: u, locator, equation, expression, along }) => ({ id, name, unit: u, locator, equation, expression, along })) }),
});
/** A short mark that changes when anything that decides the results changes. It finds changes; it is not a security signature. */
export const fingerprint = (d: MethodDraft): string => shortMark(JSON.stringify(essence(d)));
export function shortMark(text: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const c of text) { const n = c.codePointAt(0)!; a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16).padStart(14, '0');
}

/** What changed from one version of a method to another, in words. */
export function diffDrafts(from: MethodDraft, to: MethodDraft): string[] {
  const out: string[] = [], a = essence(from), b = essence(to);
  if (JSON.stringify(a.reference) !== JSON.stringify(b.reference)) out.push('The reference document changed.');
  const lists: Array<[string, Array<{ name: string; body: string }>, Array<{ name: string; body: string }>]> = ([['Input', a.parameters, b.parameters, 'id'], ['Constant', a.constants || [], b.constants || [], 'id'], ['Assumption', a.assumptions || [], b.assumptions || [], 'text'], ['Equation for', a.steps, b.steps, 'id'], ['Table', a.tables, b.tables, 'id'], ['List', a.curves || [], b.curves || [], 'id'], ['Condition', a.conditions, b.conditions, 'title']] as const)
    .map(([what, x, y, key]) => { const flat = (l: readonly object[]) => l.map((i) => ({ name: String((i as Record<string, unknown>)[key]), body: JSON.stringify(i) })); return [what, flat(x), flat(y)]; });
  for (const [what, x, y] of lists) {
    for (const i of y) { const old = x.find((o) => o.name === i.name); if (!old) out.push(`${what} ${i.name} added.`); else if (old.body !== i.body) out.push(`${what} ${i.name} changed.`); }
    for (const i of x) if (!y.some((o) => o.name === i.name)) out.push(`${what} ${i.name} removed.`);
  }
  if (!out.length && JSON.stringify(a.steps.map((s) => s.id)) !== JSON.stringify(b.steps.map((s) => s.id))) out.push('The order of the equations changed.');
  return out;
}
