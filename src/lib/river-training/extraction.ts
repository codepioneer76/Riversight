/**
 * Compares two independent readings of the same reference, item by item, so that a copying mistake by one
 * reader is found before anything is calculated. It decides nothing: every difference is settled by a person
 * who looks at the original document, and the basis of each decision is kept.
 */
import type { Block, ReportDocument } from '../report/document';
import { emptyDraft, readDraft, readPoints, shortMark, toNumber, type DraftCase, type DraftStep, type DraftTable, type MethodDraft } from './draft';
import { ExpressionError, FUNCTION_NAMES, branches, branchCount, evaluate, namesIn, parseExpression, tablesIn, type Node, type TableReaders } from './expression';
import { bisect } from './iteration';
import { checkTable, makeLookup } from './lookup';
import { UNITS, convert, dimensionOf, type Unit } from './units';

export type ItemKind = 'reference' | 'parameter' | 'constant' | 'assumption' | 'table' | 'step' | 'condition' | 'curve' | 'case';
export const KIND_LABEL: Record<ItemKind, string> = { reference: 'Document', parameter: 'Input', constant: 'Constant', assumption: 'Assumption', table: 'Table or chart', step: 'Equation', condition: 'Condition', curve: 'List of results', case: 'Solved example' };
export type Side = 'a' | 'b';
/** `matters` is false for wording that cannot change a result, such as the name of an input. */
export interface Field { name: string; a: string; b: string; same: boolean; matters: boolean; note?: string }
export type ItemStatus = 'agree' | 'wording' | 'differs' | 'only-a' | 'only-b';
export interface Item { id: string; kind: ItemKind; label: string; a: string | null; b: string | null; status: ItemStatus; fields: Field[]; /** Changes when either reading of this item changes. */ mark: string }

export interface Resolution { choice: Side | 'omit'; /** What was looked at, such as "p. 42 of the original". */ basis: string; by: string; at: string; mark: string }
/** Says that two items with different symbols are the same thing. */
export interface Link { kind: ItemKind; a: string; b: string }
export interface Extraction {
  id: string; title: string; readerA: string; readerB: string; a: MethodDraft; b: MethodDraft;
  links: Link[]; resolutions: Record<string, Resolution>; createdAt: string; updatedAt: string;
}

/* ---------- matching ---------- */

type Entry = { key: string; id: string; locator: string; body: unknown; /** Its own words, for items without a symbol. */ text?: string };
const plain = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
/** "p. 42, Eq. 3.7" and "Eq 3.7 (page 42)" name the same place. */
const place = (s: string) => (plain(s).replace(/\btab(?:les?)?\.?\s*(?=\d)/g, 't').replace(/\bfig(?:ures?|s)?\.?\s*(?=\d)/g, 'f').match(/[a-z]*\d+(?:[.\-–]\d+)*[a-z]?/g) ?? []).map((x) => x.replace(/^(?:p|pp|page|eq|eqn|no)(?=\d)/, '')).sort().join(' ');
const squash = (s: string) => s.toLowerCase().replace(/_/g, '');
const entries = (d: MethodDraft, kind: ItemKind): Entry[] => {
  switch (kind) {
    case 'reference': return [{ key: 'reference', id: 'reference', locator: '', body: d.reference }];
    case 'parameter': return d.parameters.map((p) => ({ key: p.key, id: p.id, locator: p.locator, body: { ...p, key: 0 } }));
    case 'constant': return d.constants.map((p) => ({ key: p.key, id: p.id, locator: p.locator, body: { ...p, key: 0 } }));
    case 'table': return d.tables.map((p) => ({ key: p.key, id: p.id, locator: p.locator, body: { ...p, key: 0 } }));
    case 'step': return d.steps.map((p) => ({ key: p.key, id: p.id, locator: p.locator, body: { ...p, key: 0 } }));
    case 'assumption': return d.assumptions.map((p) => ({ key: p.key, id: '', locator: p.locator, text: p.text, body: { ...p, key: 0 } }));
    case 'condition': return d.conditions.map((p) => ({ key: p.key, id: '', locator: p.locator, text: p.title, body: { ...p, key: 0 } }));
    case 'curve': return (d.curves ?? []).map((p) => ({ key: p.key, id: p.id, locator: p.locator, body: { ...p, key: 0 } }));
    case 'case': return d.cases.map((p) => ({ key: p.key, id: '', locator: p.locator, text: p.title, body: { ...p, key: 0 } }));
  }
};
const KINDS: ItemKind[] = ['reference', 'parameter', 'constant', 'assumption', 'table', 'step', 'condition', 'curve', 'case'];

interface Pair { kind: ItemKind; a: Entry | null; b: Entry | null }
function pairUp(x: Extraction): Pair[] {
  return KINDS.flatMap((kind) => {
    const left = entries(x.a, kind), right = entries(x.b, kind), taken = new Set<Entry>(), used = new Set<Entry>(), out = new Map<Entry, Entry>();
    const join = (a: Entry | undefined, b: Entry | undefined) => { if (a && b && !used.has(a) && !taken.has(b)) { out.set(a, b); used.add(a); taken.add(b); } };
    for (const l of x.links) if (l.kind === kind) join(left.find((e) => e.key === l.a), right.find((e) => e.key === l.b));
    // First the same symbol, then a symbol that differs in case or underscores, then the only item at the same place in the document.
    for (const a of left) if (a.id) join(a, right.find((b) => b.id === a.id));
    for (const a of left) if (a.id) join(a, right.find((b) => squash(b.id) === squash(a.id) && !taken.has(b)));
    for (const a of left) if (place(a.locator)) { const same = (list: Entry[]) => list.filter((e) => place(e.locator) === place(a.locator)); if (same(left).length === 1 && same(right).length === 1) join(a, same(right)[0]); }
    for (const a of left) if (a.text?.trim()) join(a, right.find((b) => !taken.has(b) && plain(b.text ?? '') === plain(a.text!)));
    return [...left.map((a) => ({ kind, a, b: out.get(a) ?? null })), ...right.filter((b) => !taken.has(b)).map((b) => ({ kind, a: null, b }))];
  });
}

/* ---------- comparing formulas by calculating with them ---------- */

const IDENTIFIER = /[A-Za-z][A-Za-z0-9_]*/g;
const FUNCTIONS = new Set([...FUNCTION_NAMES, 'pi']);
/** Changes symbols in a formula. Numbers such as 1e5 and function names are left alone. */
export const renameSymbols = (text: string, to: Readonly<Record<string, string>>) => text.replace(/(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/gi, (m) => m.replace(/e/i, '\u0001')).replace(IDENTIFIER, (m) => (FUNCTIONS.has(m) ? m : (Object.hasOwn(to, m) ? to[m] : m))).replace(/\u0001/g, 'e');

const tableReaders = (tables: DraftTable[], name: (id: string) => string): { arity: Record<string, number>; readers: TableReaders; points: Record<string, ReturnType<typeof readPoints>['points']> } => {
  const arity: Record<string, number> = {}, readers: Record<string, (...x: number[]) => number> = {}, points: Record<string, ReturnType<typeof readPoints>['points']> = {};
  for (const t of tables) {
    const id = name(t.id); arity[id] = t.twoWay ? 2 : 1;
    const p = readPoints(t.points, t.twoWay), table = { id, name: t.name, source: { documentId: '', locator: '' }, kind: t.kind, x: t.x, y: t.y, z: t.twoWay ? t.z : null, points: p.points, uncertainty: t.uncertainty };
    if (p.problems.length === 0 && checkTable(table).filter((m) => !/uncertainty|reading/i.test(m)).length === 0) { readers[id] = makeLookup(table); points[id] = p.points; }
  }
  return { arity, readers, points };
};

/** The same numbers every time, so that a comparison can be repeated. */
function sequence(seed: number) { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

type Agreement = { outcome: 'same' | 'different' | 'unknown'; tried: number; example?: string };
const NEEDED = 12, TRIES = 400, ENOUGH = 60;
const digits = (v: number) => String(Number(v.toPrecision(6))).replace('-', '−');

/** The places where a formula changes its rule: comparisons, and the arguments of min and max against each other. */
function turns(n: Node): Array<[Node, Node]> {
  const own: Array<[Node, Node]> = n.t === 'bin' && (n.op === '<' || n.op === '<=' || n.op === '>' || n.op === '>=') ? [[n.a, n.b]]
    : n.t === 'call' && (n.fn === 'min' || n.fn === 'max') ? n.args.flatMap((a, i) => n.args.slice(i + 1).map((b): [Node, Node] => [a, b]))
      : n.t === 'call' && n.fn === 'abs' ? [[n.args[0], { t: 'num', v: 0 }]] : [];
  return [...own, ...(n.t === 'neg' ? turns(n.a) : n.t === 'bin' ? [...turns(n.a), ...turns(n.b)] : n.t === 'call' || n.t === 'table' ? n.args.flatMap(turns) : [])];
}
/**
 * Two formulas may be written differently and mean the same. Both are calculated at the same made-up
 * values: some drawn at random, some on both sides of every limit that either formula contains and exactly
 * on it, and some below zero where no limit forbids that. Equal results at all of them, with every branch
 * visited, is strong evidence that they are the same, though not a proof.
 */
function sameResult(a: DraftStep, b: DraftStep, x: Extraction, toA: Record<string, string>): Agreement {
  const T = [tableReaders(x.a.tables, (id) => id), tableReaders(x.b.tables, (id) => toA[id] ?? id)];
  const parts = (s: DraftStep, map: Record<string, string>, arity: Record<string, number>) => { const p = (t: string) => parseExpression(renameSymbols(t, map), arity); return { f: p(s.expression), solve: s.solve && { low: p(s.solve.low), high: p(s.solve.high), tolerance: toNumber(s.solve.tolerance) } }; };
  let A: ReturnType<typeof parts>, B: ReturnType<typeof parts>;
  try { A = parts(a, {}, T[0].arity); B = parts(b, toA, T[1].arity); } catch (e) { if (e instanceof ExpressionError) return { outcome: 'unknown', tried: 0 }; throw e; }
  const names = (p: typeof A): string[] => [p.f, ...(p.solve ? [p.solve.low, p.solve.high] : [])].flatMap((n: Node) => namesIn(n)).filter((n) => n !== a.id);
  const ids = [...new Set([...names(A), ...names(B)])], next = sequence(20261226);
  if (ids.length === 0) { const [u, v] = [A.f, B.f].map((n, i) => evaluate(n, {}, T[i].readers)); return { outcome: close(u, v) ? 'same' : 'different', tried: 1 }; }
  // Values are drawn where both readings allow them. An entry of a table is drawn from the printed range.
  const entry = new Map<string, number[]>();
  for (const [i, p] of [A, B].entries()) for (const t of tablesIn(p.f)) for (const q of T[i].points[t] ?? []) { visit(p.f, t, (axis, name) => { const v = axis === 0 ? q.x : q.z; if (v !== null) entry.set(name, [...(entry.get(name) ?? []), v]); }); }
  const limits = new Map(ids.map((id) => { const p = x.a.parameters.find((q) => q.id === id), lo = toNumber(p?.min ?? ''), hi = toNumber(p?.max ?? ''), k = entry.get(id); return [id, k ? [Math.min(...k), Math.max(...k)] : [Number.isNaN(lo) ? null : lo, Number.isNaN(hi) ? null : hi]]; }));
  const fixed = Object.fromEntries(x.a.constants.map((c) => [c.id, toNumber(c.value)]));
  const draw = (id: string) => {
    if (Number.isFinite(fixed[id])) return fixed[id];
    const [lo, hi] = limits.get(id)!, r = next();
    if (lo !== null && hi !== null) return lo + (hi - lo) * r;
    const v = 10 ** (-1.5 + 3.5 * r);
    return lo !== null && lo > 0 ? lo + v : hi !== null ? Math.min(v, hi) : v;
  };
  const result = (p: typeof A, i: number, v: Record<string, number>) => { try { const r = T[i].readers; const y = p.solve ? bisect((q) => evaluate(p.f, { ...v, [a.id]: q }, r), evaluate(p.solve.low, v, r), evaluate(p.solve.high, v, r), { tolerance: p.solve.tolerance, maxIterations: 200 }) : { value: evaluate(p.f, v, r) }; return Number.isFinite(y.value) ? y.value : null; } catch { return null; } };
  const loose = Math.max(A.solve?.tolerance ?? 0, B.solve?.tolerance ?? 0) * 2;
  const free = ids.filter((id) => !Number.isFinite(fixed[id])), say = (v: Record<string, number>) => `With ${ids.map((id) => `${id} = ${digits(v[id])}`).join(', ')}, `;
  const visited = [new Set<string>(), new Set<string>()], whole = [A, B].map((p) => branchCount(p.f));
  let tried = 0;
  /** Gives an example when the two readings disagree at these values. */
  const test = (v: Record<string, number>, strict: boolean): Agreement | null => {
    const p = result(A, 0, v), q = result(B, 1, v);
    // One formula with a value and the other without is a difference too, unless the search for a solution or the range of a table explains it.
    if ((p === null) !== (q === null) && strict && !A.solve && !B.solve && !tablesIn(A.f).length && !tablesIn(B.f).length) return { outcome: 'different', tried, example: `${say(v)}the ${p === null ? 'second' : 'first'} gives ${digits((p ?? q)!)} and the ${p === null ? 'first' : 'second'} has no value.` };
    if (p === null || q === null) return null;
    tried++;
    const at = [p, q].map((y) => ({ ...v, ...(A.solve || B.solve ? { [a.id]: y } : {}) }));
    [A, B].forEach((f, i) => { try { branches(f.f, at[i], T[i].readers, '', visited[i]); } catch { /* outside a table */ } });
    return !close(p, q) && Math.abs(p - q) > loose ? { outcome: 'different', tried, example: `${say(v)}the first gives ${digits(p)} and the second ${digits(q)}.` } : null;
  };
  const points = (): Record<string, number> => Object.fromEntries(ids.map((id) => [id, draw(id)]));
  for (let k = 0; k < TRIES && tried < ENOUGH; k++) { const d = test(points(), true); if (d) return d; }
  // Both sides of every limit, and the limit itself.
  for (const [i, p] of [A, B].entries()) for (const [u, w] of turns(p.f)) for (const id of namesIn({ t: 'bin', op: '-', a: u, b: w }).filter((x) => free.includes(x))) for (let k = 0; k < 4; k++) {
    const v = points(), gap = (x: number) => { try { return evaluate(u, { ...v, [id]: x }, T[i].readers) - evaluate(w, { ...v, [id]: x }, T[i].readers); } catch { return NaN; } };
    const [lo, hi] = limits.get(id)!, edge = u.t === 'id' && w.t === 'num' ? w.v : w.t === 'id' && u.t === 'num' ? u.v : crossing(gap, lo ?? 1e-9, hi ?? 1e12);
    if (edge === null || !Number.isFinite(edge)) continue;
    for (const x of [...[0.5, 0.05, 1e-3, 1e-7].flatMap((e) => [edge * (1 + e), edge * (1 - e)]), edge, Number(edge.toPrecision(9))]) if ((lo === null || x >= lo) && (hi === null || x <= hi)) { const d = test({ ...v, [id]: x }, true); if (d) return d; }
  }
  // Where nothing forbids a negative value, it is tried as well.
  const signed = free.filter((id) => limits.get(id)![0] === null);
  if (signed.length) for (let k = 0; k < 24; k++) { const v = points(); for (const id of signed) if (next() < 0.5) v[id] = -v[id]; const d = test(v, false); if (d) return d; }
  if (tried < NEEDED) return { outcome: 'unknown', tried };
  const left = whole.reduce((n, w, i) => n + w - visited[i].size, 0);
  return left ? { outcome: 'unknown', tried, example: `Equal at ${tried} test points, but ${left} ${left === 1 ? 'branch' : 'branches'} of an if(…) could not be reached. Compare that part by eye.` } : { outcome: 'same', tried };
}
/** A place where a difference changes sign, looked for on a logarithmic scale. */
function crossing(gap: (x: number) => number, low: number, high: number): number | null {
  const from = Math.max(low, 1e-9), N = 84;
  if (!(high > from)) return null;
  const x = (i: number) => from * (high / from) ** (i / N);
  for (let i = 0, last = gap(x(0)); i < N; i++) {
    const here = gap(x(i + 1));
    if (here === 0) return x(i + 1);
    if (last * here < 0) { let a = x(i), b = x(i + 1), fa = last; for (let k = 0; k < 80; k++) { const mid = (a + b) / 2, fm = gap(mid); if (fm === 0) return mid; if (fa * fm < 0) b = mid; else { a = mid; fa = fm; } } return (a + b) / 2; }
    last = here;
  }
  return null;
}
const close = (a: number, b: number) => a === b || Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b));
/** Calls back for each symbol that enters a table directly. */
function visit(n: Node, table: string, found: (axis: number, name: string) => void) {
  if (n.t === 'table') { if (n.id === table) n.args.forEach((a, i) => { if (a.t === 'id') found(i, a.name); }); n.args.forEach((a) => visit(a, table, found)); }
  else if (n.t === 'call') n.args.forEach((a) => visit(a, table, found));
  else if (n.t === 'bin') { visit(n.a, table, found); visit(n.b, table, found); } else if (n.t === 'neg') visit(n.a, table, found);
}

/* ---------- comparing items ---------- */

const words = (name: string, a: string, b: string, matters = false): Field => ({ name, a, b, same: plain(a) === plain(b), matters });
const number = (name: string, a: string, b: string): Field => { const u = toNumber(a), v = toNumber(b); return { name, a, b, same: Number.isNaN(u) || Number.isNaN(v) ? plain(a) === plain(b) : close(u, v), matters: true }; };
const where = (a: string, b: string): Field => ({ name: 'Place in the document', a, b, same: plain(a) === plain(b) || (place(a) !== '' && place(a) === place(b)), matters: true });
const unitText = (u: Unit) => (u === '1' ? 'none' : u);
const unitField = (name: string, a: Unit, b: Unit): Field => ({ name, a: unitText(a), b: unitText(b), same: a === b, matters: true });
const quantity = (name: string, a: { value: string; unit: Unit } | undefined, b: { value: string; unit: Unit } | undefined): Field => {
  const show = (q: typeof a) => (q ? `${q.value || 'blank'}${q.unit === '1' ? '' : ` ${q.unit}`}` : 'not given'), u = toNumber(a?.value ?? ''), v = toNumber(b?.value ?? '');
  const same = a && b && !Number.isNaN(u) && !Number.isNaN(v) ? dimensionOf(a.unit) === dimensionOf(b.unit) && close(u, convert(v, b.unit, a.unit)) : show(a) === show(b);
  return { name, a: show(a), b: show(b), same, matters: true };
};
const EMPTY: Field[] = [];
const tolerances = (c: DraftCase) => c.expected.map((e) => `${e.id} ${e.tolerance || '?'}${e.relative ? ' %' : ''}`).join(', ');

function fieldsOf(kind: ItemKind, x: Extraction, ka: string, kb: string, toA: Record<string, string>): Field[] {
  const get = <T extends { key: string }>(f: (d: MethodDraft) => T[]): [T, T] => [f(x.a).find((i) => i.key === ka)!, f(x.b).find((i) => i.key === kb)!];
  const formula = (name: string, a: string, b: string): Field => ({ name, a, b, same: plain(a) === plain(renameSymbols(b, toA)) || a.replace(/\s/g, '') === renameSymbols(b, toA).replace(/\s/g, ''), matters: true });
  const symbol = (a: string, b: string): Field[] => (a === b ? EMPTY : [{ name: 'Symbol', a, b, same: false, matters: false, note: 'Taken as the same item. The agreed method uses the symbol of the reading that is chosen.' }]);
  switch (kind) {
    case 'reference': { const [a, b] = [x.a.reference, x.b.reference]; return [words('Title', a.title, b.title, true), words('Authors', a.authors, b.authors, true), words('Edition', a.edition, b.edition, true), number('Year', a.year, b.year)]; }
    case 'parameter': { const [a, b] = get((d) => d.parameters); return [...symbol(a.id, b.id), unitField('Unit', a.unit, b.unit), number('Lowest value', a.min, b.min), number('Highest value', a.max, b.max), where(a.locator, b.locator), words('Name', a.name, b.name)]; }
    case 'constant': { const [a, b] = get((d) => d.constants); return [...symbol(a.id, b.id), number('Value', a.value, b.value), unitField('Unit', a.unit, b.unit), where(a.locator, b.locator), words('Name', a.name, b.name)]; }
    case 'assumption': { const [a, b] = get((d) => d.assumptions); const f = words('Text', a.text, b.text, true); return [{ ...f, note: f.same ? undefined : 'Only a person can tell whether two sentences mean the same.' }, where(a.locator, b.locator)]; }
    case 'table': {
      const [a, b] = get((d) => d.tables), P = [a, b].map((t) => readPoints(t.points, t.twoWay).points.map((p) => [p.z ?? 0, p.x, p.y]).sort((p, q) => p[0] - q[0] || p[1] - q[1])), text = P.map((l) => l.map((p) => p.map(digits).join('/')));
      const missing = [text[0].filter((p) => !text[1].includes(p)), text[1].filter((p) => !text[0].includes(p))], say = (l: string[], n: number) => `${n} points${l.length ? `, of which ${l.slice(0, 4).join('; ')}${l.length > 4 ? ' and others' : ''} not in the other` : ''}`;
      const axes = (t: DraftTable) => [t.x, t.y, ...(t.twoWay ? [t.z] : [])].map((i) => `${unitText(i.unit)}${i.log ? ', logarithmic' : ''}`).join(' | ');
      return [...symbol(a.id, b.id), { name: 'Points', a: say(missing[0], P[0].length), b: say(missing[1], P[1].length), same: P[0].length === P[1].length && P[0].every((p, i) => p.every((v, j) => close(v, P[1][i][j]))), matters: true, ...(a.kind === 'chart' || b.kind === 'chart' ? { note: 'Two readings of a printed chart never match exactly. Compare the difference with the stated reading error.' } : {}) },
        { name: 'Units and scales', a: axes(a), b: axes(b), same: axes(a) === axes(b), matters: true }, where(a.locator, b.locator), words('Reading error', a.uncertainty, b.uncertainty), ...(a.error || b.error ? [number('Reading error as a number', a.error ?? '', b.error ?? '')] : []), words('What it gives', a.name, b.name)];
    }
    case 'step': {
      const [a, b] = get((d) => d.steps), f = formula('Formula', a.expression, b.expression), bounds = (s: DraftStep) => (s.solve ? `solved ${s.solve.together?.trim() ? 'together with others, ' : ''}between ${s.solve.low || '?'} and ${s.solve.high || '?'}, within ${s.solve.tolerance || '?'}` : 'direct');
      const how: Field = { name: 'How it is solved', a: bounds(a), b: bounds(b), same: bounds(a) === bounds({ ...b, solve: b.solve && { ...b.solve, low: renameSymbols(b.solve.low, toA), high: renameSymbols(b.solve.high, toA) } }), matters: false };
      if (!f.same || !how.same) {
        const r = a.unit === b.unit ? sameResult(a, b, x, toA) : { outcome: 'unknown' as const, tried: 0 };
        f.same = r.outcome === 'same';
        f.note = r.outcome === 'same' ? `Written differently, but equal at ${r.tried} test points, on both sides of every limit.` : r.outcome === 'different' ? (r as Agreement).example ?? 'They give different values.' : a.unit === b.unit ? (r as Agreement).example ?? 'They could not be compared by calculation. Compare them by eye.' : 'Settle the unit first.';
      }
      return [...symbol(a.id, b.id), f, how, unitField('Unit of the result', a.unit, b.unit), where(a.locator, b.locator), words('As printed', a.equation, b.equation), words('Name', a.name, b.name)];
    }
    case 'condition': { const [a, b] = get((d) => d.conditions); return [formula('Comparison', a.expression, b.expression), { name: 'When not met', a: a.severity, b: b.severity, same: a.severity === b.severity, matters: true }, where(a.locator, b.locator), words('What it requires', a.title, b.title)]; }
    case 'curve': {
      const [a, b] = get((d) => d.curves ?? []), own = { ...toA, [b.along.id]: a.along.id };
      const as = (step: typeof a, f: string): DraftStep => ({ key: step.key, id: step.id, name: '', unit: step.unit, locator: '', equation: '', expression: f, solve: null });
      const f: Field = { ...formula('Formula', a.expression, renameSymbols(b.expression, { [b.along.id]: a.along.id })) };
      if (!f.same) { const r = a.unit === b.unit ? sameResult(as(a, a.expression), as(b, b.expression), x, own) : { outcome: 'unknown' as const, tried: 0 }; f.same = r.outcome === 'same'; f.note = r.outcome === 'same' ? `Written differently, but equal at ${r.tried} test points, on both sides of every limit.` : r.outcome === 'different' ? (r as Agreement).example ?? 'They give different values.' : (r as Agreement).example ?? 'They could not be compared by calculation. Compare them by eye.'; }
      const run = (c: typeof a) => `${unitText(c.along.unit)}: from ${c.along.from || '?'} to ${c.along.to || '?'}, step ${c.along.step || '?'}`;
      return [...symbol(a.id, b.id), f, { name: 'What runs', a: run(a), b: run(b), same: run(a) === run({ ...b, along: { ...b.along, from: renameSymbols(b.along.from, toA), to: renameSymbols(b.along.to, toA), step: renameSymbols(b.along.step, toA) } }), matters: true }, unitField('Unit of the values', a.unit, b.unit), where(a.locator, b.locator), words('As printed', a.equation, b.equation), words('Name', a.name, b.name)];
    }
    case 'case': {
      const [a, b] = get((d) => d.cases), back = Object.fromEntries(Object.entries(toA).map(([q, p]) => [p, q]));
      const ids = [...new Set([...Object.keys(a.inputs), ...Object.keys(b.inputs).map((i) => toA[i] ?? i)])], want = [...new Set([...a.expected.map((e) => e.id), ...b.expected.map((e) => toA[e.id] ?? e.id)])];
      return [...ids.map((i) => quantity(`Given ${i}`, a.inputs[i], b.inputs[back[i] ?? i])), ...want.map((i) => quantity(`Answer ${i}`, a.expected.find((e) => e.id === i), b.expected.find((e) => (toA[e.id] ?? e.id) === i))), { ...words('Tolerances', tolerances(a), tolerances(b)), note: 'Agree on tolerances before calculating anything.' }, where(a.locator, b.locator), words('Title', a.title, b.title)];
    }
  }
}

const labelOf = (kind: ItemKind, d: MethodDraft, key: string): string => {
  switch (kind) {
    case 'reference': return d.reference.title || 'Document';
    case 'parameter': { const p = d.parameters.find((i) => i.key === key)!; return `${p.id}, ${p.name}`; }
    case 'constant': { const p = d.constants.find((i) => i.key === key)!; return `${p.id}, ${p.name}`; }
    case 'table': { const p = d.tables.find((i) => i.key === key)!; return `${p.id}, ${p.name}`; }
    case 'step': { const p = d.steps.find((i) => i.key === key)!; return `${p.id}, ${p.name}`; }
    case 'curve': { const p = d.curves!.find((i) => i.key === key)!; return `${p.id}, ${p.name}`; }
    case 'assumption': { const t = d.assumptions.find((i) => i.key === key)!.text; return t.length > 80 ? `${t.slice(0, 80)}…` : t; }
    case 'condition': { const c = d.conditions.find((i) => i.key === key)!; return c.title || c.expression; }
    case 'case': return d.cases.find((i) => i.key === key)!.title || 'Example';
  }
};

/** The symbols of the second reading in terms of the first. */
const symbolMap = (pairs: Pair[]): Record<string, string> => Object.fromEntries(pairs.flatMap((p) => (p.a?.id && p.b?.id && p.kind !== 'reference' && p.a.id !== p.b.id ? [[p.b.id, p.a.id]] : [])));

export function compareExtractions(x: Extraction): Item[] {
  const pairs = pairUp(x), toA = symbolMap(pairs);
  return pairs.map((p): Item => {
    const id = `${p.kind}:${p.a?.key ?? ''}:${p.b?.key ?? ''}`, label = labelOf(p.kind, p.a ? x.a : x.b, (p.a ?? p.b)!.key), mark = shortMark(JSON.stringify([p.a?.body ?? null, p.b?.body ?? null]));
    if (!p.a || !p.b) return { id, kind: p.kind, label, a: p.a?.key ?? null, b: p.b?.key ?? null, status: p.a ? 'only-a' : 'only-b', fields: [], mark };
    const fields = fieldsOf(p.kind, x, p.a.key, p.b.key, toA), off = fields.filter((f) => !f.same);
    return { id, kind: p.kind, label, a: p.a.key, b: p.b.key, status: off.some((f) => f.matters) ? 'differs' : off.length ? 'wording' : 'agree', fields, mark };
  });
}

/** A decision counts only while both readings of that item are as they were when it was made. */
export const resolutionOf = (x: Extraction, i: Item): Resolution | null => { const r = x.resolutions[i.id]; return r && r.mark === i.mark && (r.choice === 'omit' || i[r.choice] !== null) ? r : null; };
export const needsDecision = (i: Item) => i.status === 'differs' || i.status === 'only-a' || i.status === 'only-b';
export const openItems = (x: Extraction, items: Item[]) => items.filter((i) => needsDecision(i) && !resolutionOf(x, i));

/* ---------- the agreed method ---------- */

/** Puts the settled items together. Null while anything is still open. */
export function agreedMethod(x: Extraction, id: string, now: string): MethodDraft | null {
  const items = compareExtractions(x);
  if (openItems(x, items).length) return null;
  const taken = items.map((i) => { const r = resolutionOf(x, i), side: Side | 'omit' = r?.choice ?? (i.a ? 'a' : 'b'); return { i, side }; }).filter((t): t is { i: Item; side: Side } => t.side !== 'omit');
  // Where the two readings use different symbols, the symbol of the chosen reading is used throughout.
  const rename: Record<Side, Record<string, string>> = { a: {}, b: {} };
  for (const { i, side } of taken) if (i.a && i.b && ['parameter', 'constant', 'table', 'step', 'curve'].includes(i.kind)) {
    const sym = (d: MethodDraft, key: string) => entries(d, i.kind).find((e) => e.key === key)!.id, [p, q] = [sym(x.a, i.a), sym(x.b, i.b)];
    if (p !== q) { if (side === 'a') rename.b[q] = p; else rename.a[p] = q; }
  }
  const pick = <T extends { key: string }>(kind: ItemKind, f: (d: MethodDraft) => T[], change: (t: T, side: Side) => T): T[] => taken.filter((t) => t.i.kind === kind).map(({ i, side }) => { const t = f(x[side]).find((e) => e.key === i[side])!; return { ...change(t, side), key: `${side}-${t.key}` }; });
  const same = <T,>(t: T) => t, re = (t: string, side: Side) => renameSymbols(t, rename[side]), idOf = (s: string, side: Side) => { const [list, place] = s.split('@'), to = rename[side][list] ?? list; return place === undefined ? to : `${to}@${place}`; };
  const ref = taken.find((t) => t.i.kind === 'reference');
  const curves = pick('curve', (d) => d.curves ?? [], (c, side) => ({ ...c, expression: re(c.expression, side), along: { ...c.along, from: re(c.along.from, side), to: re(c.along.to, side), step: re(c.along.step, side) } }));
  return {
    ...emptyDraft(id, x.title, now), version: '1.0.0', reference: { ...x[ref?.side ?? 'a'].reference },
    parameters: pick('parameter', (d) => d.parameters, same), constants: pick('constant', (d) => d.constants, same), assumptions: pick('assumption', (d) => d.assumptions, same), tables: pick('table', (d) => d.tables, same),
    steps: pick('step', (d) => d.steps, (s, side) => ({ ...s, expression: re(s.expression, side), solve: s.solve && { ...s.solve, low: re(s.solve.low, side), high: re(s.solve.high, side) } })),
    conditions: pick('condition', (d) => d.conditions, (c, side) => ({ ...c, expression: re(c.expression, side) })),
    ...(curves.length && { curves }),
    cases: pick('case', (d) => d.cases, (c, side): DraftCase => ({ ...c, inputs: Object.fromEntries(Object.entries(c.inputs).map(([k, v]) => [idOf(k, side), v])), expected: c.expected.map((e) => ({ ...e, id: idOf(e.id, side) })) })),
  };
}

/* ---------- the record ---------- */

export interface Tally { agree: number; wording: number; settled: number; open: number; total: number }
export function tally(x: Extraction, items: Item[]): Tally {
  const open = openItems(x, items).length, n = (s: ItemStatus) => items.filter((i) => i.status === s).length;
  return { agree: n('agree'), wording: n('wording'), open, settled: items.filter(needsDecision).length - open, total: items.length };
}
const STATUS_TEXT = (x: Extraction): Record<ItemStatus, string> => ({ agree: 'Agree', wording: 'Agree, worded differently', differs: 'Differ', 'only-a': `Only in ${x.readerA}`, 'only-b': `Only in ${x.readerB}` });
export const statusText = (x: Extraction, s: ItemStatus) => STATUS_TEXT(x)[s];

export function extractionReport(x: Extraction, appVersion: string): ReportDocument {
  const items = compareExtractions(x), t = tally(x, items), choice = (r: Resolution) => (r.choice === 'omit' ? 'Left out' : `As read by ${r.choice === 'a' ? x.readerA : x.readerB}`);
  const blocks: Block[] = [
    { type: 'notice', text: 'This record shows how two readings of a reference were compared. Agreement between readers does not prove that the reference is right, or that a design made with it is safe.' },
    { type: 'heading', text: 'Summary' },
    { type: 'table', caption: 'Items compared', head: ['Outcome', 'Items'], rows: [['Agree', t.agree], ['Agree, worded differently', t.wording], ['Differed, now settled', t.settled], ['Still open', t.open], ['Total', t.total]], numeric: [1] },
    { type: 'heading', text: 'Every item' },
    { type: 'table', caption: 'All items', head: ['Kind', 'Item', 'Outcome', 'Decision', 'Basis', 'Decided by'], rows: items.map((i) => { const r = resolutionOf(x, i); return [KIND_LABEL[i.kind], i.label, statusText(x, i.status), needsDecision(i) ? (r ? choice(r) : 'OPEN') : 'None needed', r?.basis ?? '', r ? `${r.by}, ${r.at.slice(0, 10)}` : '']; }) },
    { type: 'heading', text: 'Differences in detail' },
    ...items.filter((i) => i.fields.some((f) => !f.same)).map((i): Block => ({ type: 'table', caption: `${KIND_LABEL[i.kind]} ${i.label}`, head: ['What', x.readerA, x.readerB, 'Remark'], rows: i.fields.filter((f) => !f.same).map((f) => [f.name, f.a || 'blank', f.b || 'blank', f.note ?? (f.matters ? '' : 'Wording only')]) })),
  ];
  if (!items.some((i) => i.fields.some((f) => !f.same))) blocks.push({ type: 'text', text: 'None.' });
  return { title: `Comparison of two readings: ${x.title}`, author: '', details: [['First reading', x.readerA], ['Second reading', x.readerB], ['Last changed', x.updatedAt.slice(0, 10)], ['RIVERSIGHT version', appVersion]], blocks };
}

const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
export function readExtraction(v: unknown): Extraction | null {
  const r = rec(v), a = readDraft(r.a), b = readDraft(r.b);
  if (typeof r.id !== 'string' || !a || !b) return null;
  return {
    id: r.id, title: text(r.title, 300) || 'Method', readerA: text(r.readerA, 60) || 'Reader 1', readerB: text(r.readerB, 60) || 'Reader 2', a, b, createdAt: text(r.createdAt, 40), updatedAt: text(r.updatedAt, 40),
    links: (Array.isArray(r.links) ? r.links : []).slice(0, 300).map(rec).flatMap((l): Link[] => (KINDS.includes(l.kind as ItemKind) && typeof l.a === 'string' && typeof l.b === 'string' ? [{ kind: l.kind as ItemKind, a: l.a.slice(0, 100), b: l.b.slice(0, 100) }] : [])),
    resolutions: Object.fromEntries(Object.entries(rec(r.resolutions)).slice(0, 500).flatMap(([k, y]) => { const q = rec(y); return q.choice === 'a' || q.choice === 'b' || q.choice === 'omit' ? [[k, { choice: q.choice, basis: text(q.basis, 1000), by: text(q.by, 120), at: text(q.at, 40), mark: text(q.mark, 40) }]] : []; })),
  };
}

/* ---------- instructions for a reader ---------- */

/** What a person or an AI assistant needs in order to read the reference independently and write a file this program can compare. */
export function readerKit(example: string): string {
  return `# How to read the reference for RIVERSIGHT

Two readers work through the same reference separately, without seeing each other's result. RIVERSIGHT then compares the two files.

## Rules

1. Copy only what the document says. Never fill a gap from memory, another book or a usual value.
2. Give every item its place: page and equation, table or figure number. An item without a place is refused.
3. Copy numbers digit for digit. Keep the units of the document. Do not convert.
4. In the text of a PDF the page number often comes before the page it belongs to, although it is printed at the foot. Check your page numbers against the table of contents, or by looking at the page.
5. If something cannot be read, or looks like a misprint, copy it as printed and say so in the notes of the solved example, or in an assumption that starts with "UNCLEAR:".
6. Copy every solved example with its given values and all printed answers, the intermediate ones too.
7. Do not round, simplify or combine equations.

## What to extract

| List | What belongs in it |
|---|---|
| \`parameters\` | Inputs the designer must supply. \`min\` and \`max\` only where the document states a limit, otherwise leave them empty |
| \`constants\` | Fixed numbers with a name or a place of their own, such as a coefficient |
| \`assumptions\` | What the method takes for granted, in the words of the document |
| \`tables\` | Tables and charts that are read to get a value |
| \`steps\` | Equations, in the order they are used |
| \`conditions\` | Limits of use and requirements, as a comparison |
| \`curves\` | Results that are a list, such as one value for each distance along a wall. Leave it out when there are none |
| \`cases\` | Solved examples |

## Writing a formula

- Symbols start with a letter, then letters, digits or \`_\`. Use the same symbol as the document where possible: \`h_max\`, \`Q\`, \`theta\`.
- Operators: \`+ - * / ^\` and brackets. Multiplication is always written: \`a*b\`, not \`ab\`.
- Functions: ${FUNCTION_NAMES.map((f) => `\`${f}\``).join(', ')}. Angles are in radians. \`if(a > b, x, y)\` gives x when a is above b, otherwise y.
- A table named \`K\` is read with \`K(x)\`, or \`K(x, z)\` when it has one curve for each z.
- An equation that must be solved by trial gets \`solve\` with two bounds and a tolerance, and \`expression\` is then what must equal zero. Otherwise \`solve\` is \`null\`.
- Equations that need each other's results get \`solve\` with the same word in \`together\`, and stand directly below each other.
- \`ceil(x, step)\`, \`floor(x, step)\` and \`round(x, step)\` go to a multiple of the step, for a rule such as "round up to the next 0.5 m". Use them only where the document states the rule.
- A list in \`curves\` has the form \`{"key": "l1", "id": "S", "name": "Scour depth", "unit": "m", "locator": "p. 3, Eq. 7", "equation": "as printed", "expression": "a*x", "along": {"id": "x", "name": "Distance", "unit": "m", "from": "0", "to": "L", "step": "10"}}\`. An answer for one point of it is named \`S@30\`.
- A condition is one comparison: \`h/B <= 0.2\`.

Allowed units: ${Object.keys(UNITS).map((u) => `\`${u}\``).join(', ')}. Use \`1\` for a number without a unit.

## Tolerances in solved examples

\`tolerance\` with \`relative: false\` is in the unit of the answer; with \`relative: true\` it is in percent. \`reason\` says why it is fair, such as "printed to two decimals". Choose it before calculating anything.

## The file

Give the result as one JSON file in exactly this form. All numbers are written as text, as printed. This example is rectangle arithmetic, not engineering.

\`\`\`json
${example}
\`\`\`

Points of a table are one text with a line for each point: \`"0, 1\\n1, 3"\` for across and value, or curve, across and value when \`twoWay\` is true.
`;
}
