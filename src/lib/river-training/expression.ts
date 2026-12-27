/**
 * A small, safe formula language for equations the user copies from a reference.
 * It never runs text as code. It holds no engineering knowledge of its own.
 */
import type { LookupTable } from './lookup';
import { UNITS, dimensionOf, type Dimension, type Unit } from './units';

export type Node =
  | { t: 'num'; v: number } | { t: 'id'; name: string } | { t: 'neg'; a: Node }
  | { t: 'bin'; op: '+' | '-' | '*' | '/' | '^' | '<' | '<=' | '>' | '>='; a: Node; b: Node } | { t: 'call'; fn: string; args: Node[] }
  | { t: 'table'; id: string; args: Node[] };

const FUNCTIONS: Record<string, [min: number, max: number, f: (...x: number[]) => number]> = {
  sqrt: [1, 1, Math.sqrt], abs: [1, 1, Math.abs], exp: [1, 1, Math.exp], ln: [1, 1, Math.log], log10: [1, 1, Math.log10],
  sin: [1, 1, Math.sin], cos: [1, 1, Math.cos], tan: [1, 1, Math.tan], asin: [1, 1, Math.asin], acos: [1, 1, Math.acos], atan: [1, 1, Math.atan],
  min: [2, 8, Math.min], max: [2, 8, Math.max], if: [3, 3, (c, a, b) => (c ? a : b)],
  // To the next, the previous or the nearest whole number, or multiple of a step: ceil(33.04, 1.5) is 34.5.
  ceil: [1, 2, (x, step = 1) => toStep(x, step, Math.ceil)], floor: [1, 2, (x, step = 1) => toStep(x, step, Math.floor)], round: [1, 2, (x, step = 1) => toStep(x, step, Math.round)],
};
/** A quotient that is whole apart from the last binary digits counts as whole, so that ceil(0.6, 0.2) stays 0.6. */
function toStep(x: number, step: number, way: (v: number) => number): number {
  const q = x / step, whole = Math.round(q);
  return step > 0 ? (Math.abs(q - whole) <= 1e-9 * Math.max(1, Math.abs(q)) ? whole : way(q)) * step : NaN;
}
export const FUNCTION_NAMES = Object.keys(FUNCTIONS);
export const RESERVED = new Set([...FUNCTION_NAMES, 'pi']);
export const isIdentifier = (s: string) => /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(s) && !RESERVED.has(s);

export class ExpressionError extends Error {}
const MAX_LENGTH = 1000, MAX_DEPTH = 60;
/** Characters people paste from documents. */
const PLAIN: Record<string, string> = { '×': '*', '·': '*', '÷': '/', '−': '-', '–': '-', '≤': '<=', '≥': '>=', '[': '(', ']': ')', '{': '(', '}': ')', 'π': 'pi', '²': '^2', '³': '^3' };

/** `tables` are the names that may be read like functions, with the number of values each one takes. */
export function parseExpression(text: string, tables: Readonly<Record<string, number>> = {}): Node {
  if (text.length > MAX_LENGTH) throw new ExpressionError(`Use ${MAX_LENGTH} characters or fewer.`);
  const src = [...text].map((c) => PLAIN[c] ?? c).join('');
  const tokens: string[] = [];
  const pattern = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)|([A-Za-z][A-Za-z0-9_]*)|(<=|>=|[-+*/^(),<>]))/iy;
  let at = 0;
  while (src.slice(at).trim() !== '') {
    pattern.lastIndex = at;
    const m = pattern.exec(src);
    if (!m) throw new ExpressionError(`"${src.slice(at).trim()[0]}" cannot be used here.`);
    tokens.push(m[0].trim());
    at = pattern.lastIndex;
  }
  if (tokens.length === 0) throw new ExpressionError('Enter the equation.');
  let i = 0, depth = 0;
  const eat = (t: string) => (tokens[i] === t ? (i++, true) : false);
  const need = (t: string) => { if (!eat(t)) throw new ExpressionError(tokens[i] === undefined ? `A "${t}" is missing at the end.` : `Expected "${t}" before "${tokens[i]}".`); };
  const nest = <T,>(f: () => T): T => { if (++depth > MAX_DEPTH) throw new ExpressionError('The equation is nested too deeply.'); const r = f(); depth--; return r; };

  const compare = (): Node => { const a = sum(); for (const op of ['<=', '>=', '<', '>'] as const) if (eat(op)) return { t: 'bin', op, a, b: sum() }; return a; };
  const sum = (): Node => { let a = product(); for (;;) { if (eat('+')) a = { t: 'bin', op: '+', a, b: product() }; else if (eat('-')) a = { t: 'bin', op: '-', a, b: product() }; else return a; } };
  const product = (): Node => { let a = sign(); for (;;) { if (eat('*')) a = { t: 'bin', op: '*', a, b: sign() }; else if (eat('/')) a = { t: 'bin', op: '/', a, b: sign() }; else return a; } };
  // −x^2 means −(x²), as in print. Powers group from the right.
  const sign = (): Node => nest(() => (eat('-') ? { t: 'neg', a: sign() } as Node : eat('+') ? sign() : power()));
  const power = (): Node => { const a = atom(); return eat('^') ? { t: 'bin', op: '^', a, b: sign() } : a; };
  const atom = (): Node => nest(() => {
    const t = tokens[i++];
    if (t === undefined) throw new ExpressionError('The equation stops too early.');
    if (t === '(') { const e = compare(); need(')'); return e; }
    if (/^[\d.]/.test(t)) return { t: 'num', v: Number(t) } as Node;
    if (!/^[A-Za-z]/.test(t)) throw new ExpressionError(`"${t}" is out of place.`);
    if (t === 'pi') return { t: 'num', v: Math.PI } as Node;
    if (tokens[i] !== '(') { if (RESERVED.has(t)) throw new ExpressionError(`${t} needs brackets, for example ${t}(x).`); return { t: 'id', name: t } as Node; }
    const table = Object.hasOwn(tables, t);
    if (!table && !Object.hasOwn(FUNCTIONS, t)) throw new ExpressionError(`"${t}" is not a function or a table. To multiply, write ${t}*( … ).`);
    i++;
    const args = [compare()];
    while (eat(',')) args.push(compare());
    need(')');
    if (table) { if (args.length !== tables[t]) throw new ExpressionError(`The table ${t} takes ${tables[t]} value${tables[t] === 1 ? '' : 's'}.`); return { t: 'table', id: t, args } as Node; }
    const [lo, hi] = FUNCTIONS[t];
    if (args.length < lo || args.length > hi) throw new ExpressionError(`${t} takes ${lo === hi ? lo : `${lo} to ${hi}`} value${hi === 1 ? '' : 's'}.`);
    return { t: 'call', fn: t, args } as Node;
  });
  const tree = compare();
  if (i < tokens.length) throw new ExpressionError(`"${tokens[i]}" is out of place. Write every multiplication with *.`);
  return tree;
}

/** Names the expression reads, in order of first use. */
export function namesIn(n: Node): string[] {
  const out = new Set<string>();
  const walk = (x: Node) => { if (x.t === 'id') out.add(x.name); else if (x.t === 'neg') walk(x.a); else if (x.t === 'bin') { walk(x.a); walk(x.b); } else if (x.t === 'call' || x.t === 'table') x.args.forEach(walk); };
  walk(n);
  return [...out];
}
/** Tables the expression reads. */
export function tablesIn(n: Node): string[] {
  const out = new Set<string>();
  const walk = (x: Node) => { if (x.t === 'table') out.add(x.id); if (x.t === 'neg') walk(x.a); else if (x.t === 'bin') { walk(x.a); walk(x.b); } else if (x.t === 'call' || x.t === 'table') x.args.forEach(walk); };
  walk(n);
  return [...out];
}
export type TableReaders = Readonly<Record<string, (...x: number[]) => number>>;

export function evaluate(n: Node, v: Readonly<Record<string, number>>, tables: TableReaders = {}): number {
  switch (n.t) {
    case 'num': return n.v;
    case 'id': return v[n.name];
    case 'neg': return -evaluate(n.a, v, tables);
    case 'table': return tables[n.id](...n.args.map((a) => evaluate(a, v, tables)));
    // Only the chosen branch is calculated, so the other may be impossible.
    case 'call': return n.fn === 'if' ? evaluate(evaluate(n.args[0], v, tables) ? n.args[1] : n.args[2], v, tables) : FUNCTIONS[n.fn][2](...n.args.map((a) => evaluate(a, v, tables)));
    case 'bin': {
      const a = evaluate(n.a, v, tables), b = evaluate(n.b, v, tables);
      switch (n.op) {
        case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return a / b; case '^': return a ** b;
        case '<': return Number(a < b); case '<=': return Number(a <= b); case '>': return Number(a > b); case '>=': return Number(a >= b);
      }
    }
  }
}

/** Every branch of every if(…) that these values lead to, named by its place in the formula. */
export function branches(n: Node, v: Readonly<Record<string, number>>, r: TableReaders, at: string, into: Set<string>): void {
  if (n.t === 'neg') branches(n.a, v, r, `${at}n`, into);
  else if (n.t === 'bin') { branches(n.a, v, r, `${at}a`, into); branches(n.b, v, r, `${at}b`, into); }
  else if (n.t === 'call' && n.fn === 'if') { const i = evaluate(n.args[0], v, r) ? 1 : 2; into.add(`${at}?${i}`); branches(n.args[0], v, r, `${at}0`, into); branches(n.args[i], v, r, `${at}${i}`, into); }
  else if (n.t === 'call' || n.t === 'table') n.args.forEach((a, i) => branches(a, v, r, `${at}${i}`, into));
}
export const branchCount = (n: Node): number => (n.t === 'neg' ? branchCount(n.a) : n.t === 'bin' ? branchCount(n.a) + branchCount(n.b) : n.t === 'call' || n.t === 'table' ? (n.t === 'call' && n.fn === 'if' ? 2 : 0) + n.args.reduce((s, a) => s + branchCount(a), 0) : 0);

/** A formula written out again, for messages. */
export function writeOut(n: Node): string {
  switch (n.t) {
    case 'num': return n.v === Math.PI ? 'pi' : String(n.v);
    case 'id': return n.name;
    case 'neg': return `-${writeOut(n.a)}`;
    case 'bin': { const side = (x: Node) => (x.t === 'bin' ? `(${writeOut(x)})` : writeOut(x)); return `${side(n.a)} ${n.op} ${side(n.b)}`; }
    default: return `${n.t === 'call' ? n.fn : n.id}(${n.args.map(writeOut).join(', ')})`;
  }
}
/** Every if(…) of a formula with its comparison, under the same names as `branches` uses. */
export function choices(n: Node, at = ''): Array<{ at: string; when: string }> {
  if (n.t === 'neg') return choices(n.a, `${at}n`);
  if (n.t === 'bin') return [...choices(n.a, `${at}a`), ...choices(n.b, `${at}b`)];
  if (n.t !== 'call' && n.t !== 'table') return [];
  return [...(n.t === 'call' && n.fn === 'if' ? [{ at, when: writeOut(n.args[0]) }] : []), ...n.args.flatMap((a, i) => choices(a, `${at}${i}`))];
}

/* ---------- units ---------- */

/** Powers of length, time and mass. */
type Powers = readonly [number, number, number];
const POWERS: Record<Dimension, Powers> = {
  dimensionless: [0, 0, 0], angle: [0, 0, 0], length: [1, 0, 0], area: [2, 0, 0], volume: [3, 0, 0], velocity: [1, -1, 0], discharge: [3, -1, 0], unitDischarge: [2, -1, 0], density: [-3, 0, 1], time: [0, 1, 0], roughness: [-1 / 3, 1, 0],
  mass: [0, 0, 1], acceleration: [1, -2, 0], force: [1, -2, 1], lineForce: [0, -2, 1], stress: [-1, -2, 1], unitWeight: [-2, -2, 1], viscosity: [2, -1, 0], chezy: [0.5, -1, 0],
};
const same = (a: Powers, b: Powers) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
const say = (p: Powers) => { const s = p.map((x, i) => (Math.abs(x) < 1e-9 ? '' : `${'msk'[i] === 'k' ? 'kg' : 'ms'[i]}${Math.abs(x - 1) < 1e-9 ? '' : `^${Number(x.toFixed(3))}`}`)).filter(Boolean).join('·'); return s || 'no unit'; };
class Mismatch extends Error {}

/**
 * Compares the units on both sides. A mismatch is a hint, not an error: many
 * published equations are empirical, and their coefficients carry units.
 */
export function unitHint(n: Node, units: Readonly<Record<string, Unit>>, result: Unit | 'zero', tables: Readonly<Record<string, Pick<LookupTable, 'name' | 'x' | 'y' | 'z'>>> = {}): string | null {
  const of = (x: Node): Powers => {
    switch (x.t) {
      case 'num': return [0, 0, 0];
      case 'id': return POWERS[dimensionOf(units[x.name])];
      case 'neg': return of(x.a);
      case 'bin': {
        const a = of(x.a);
        if (x.op === '^') {
          if (same(a, [0, 0, 0])) return a;
          if (namesIn(x.b).length) throw new Mismatch('A quantity with a unit is raised to a power that varies.');
          const p = evaluate(x.b, {});
          return [a[0] * p, a[1] * p, a[2] * p];
        }
        const b = of(x.b);
        if (x.op === '*') return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
        if (x.op === '/') return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
        if (!same(a, b)) throw new Mismatch(`Adds or compares ${say(a)} with ${say(b)}.`);
        return x.op === '+' || x.op === '-' ? a : [0, 0, 0];
      }
      case 'table': {
        const t = tables[x.id];
        x.args.forEach((arg, i) => {
          const axis = i === 0 ? t.x : t.z!, got = of(arg);
          if (!same(got, POWERS[dimensionOf(axis.unit)])) throw new Mismatch(`${t.name} is entered with ${say(got)}, but its ${axis.name} is in ${axis.unit === '1' ? 'no unit' : axis.unit}.`);
          // The number goes in as it is, so millimetres must not meet a table in metres.
          if (arg.t === 'id' && UNITS[units[arg.name]].toSI !== UNITS[axis.unit].toSI) throw new Mismatch(`${t.name} expects ${axis.name} in ${axis.unit}, but ${arg.name} is in ${units[arg.name]}.`);
        });
        return POWERS[dimensionOf(t.y.unit)];
      }
      case 'call': {
        const a = x.args.map(of);
        if (x.fn === 'sqrt') return [a[0][0] / 2, a[0][1] / 2, a[0][2] / 2];
        if (x.fn === 'abs') return a[0];
        const alike = x.fn === 'if' ? a.slice(1) : a, rounds = x.fn === 'ceil' || x.fn === 'floor' || x.fn === 'round';
        // Rounding to whole numbers needs no unit: ceil(33.04) of a length is a length.
        if (rounds && a.length === 1) return a[0];
        if (x.fn === 'min' || x.fn === 'max' || x.fn === 'if' || rounds) { if (!alike.every((p) => same(p, alike[0]))) throw new Mismatch(`${x.fn} mixes ${say(alike[0])} with other units.`); return alike[0]; }
        if (!same(a[0], [0, 0, 0])) throw new Mismatch(`${x.fn} is given a value in ${say(a[0])}.`);
        return [0, 0, 0];
      }
    }
  };
  try {
    const got = of(n);
    return result === 'zero' || same(got, POWERS[dimensionOf(result)]) ? null : `The right side works out in ${say(got)}, but the result is in ${result === '1' ? 'no unit' : result}.`;
  } catch (e) {
    if (e instanceof Mismatch) return e.message;
    throw e;
  }
}
/** The number itself goes into the equation, so a unit such as mm matters. */
export const isPlainSI = (u: Unit) => UNITS[u].toSI === 1;
