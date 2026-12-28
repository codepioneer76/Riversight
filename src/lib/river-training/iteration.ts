import type { ConvergenceRecord } from './types';

interface IterationOptions {
  /** Largest accepted absolute change in x, in the unit of x. */
  tolerance: number;
  maxIterations: number;
}

/** Places between the bounds where the sign is looked at: evenly spread, and closer together towards the lower bound, where small roots hide. */
const LOOK = [...Array.from({ length: 129 }, (_, i) => i / 128), ...Array.from({ length: 24 }, (_, k) => 10 ** (-(k + 1) / 4))].sort((x, y) => x - y);

/**
 * Follows one change of sign down to the last digits. At a root the two sides come together. At a pole they
 * grow, and at a jump they keep their distance: there the sign changes although nothing is ever zero.
 */
function isRoot(f: (x: number) => number, low: number, high: number): boolean {
  let a = low, b = high, fa = f(a), fb = f(b), early = NaN;
  for (let i = 0; i < 60; i++) {
    const mid = (a + b) / 2, fm = f(mid);
    if (mid === a || mid === b || Number.isNaN(fm)) break;
    if (fm === 0) return true;
    if (fa * fm < 0) { b = mid; fb = fm; } else { a = mid; fa = fm; }
    if (i === 15) early = Math.abs(fb - fa);
  }
  return Number.isNaN(early) || Math.abs(fb - fa) < 0.5 * early;
}

/**
 * Bisection on [low, high]. Stops when half the interval is no wider than the
 * tolerance. Before that it looks at the sign at 153 places: when there is more than one
 * solution the calculation stops, because the program must not choose one. Two solutions closer
 * together than 1/128 of the interval can still be missed. A general numerical method: whether to
 * use it, and with what tolerance, must come from the methodology.
 */
const say = (x: number) => Number(x.toPrecision(4));
export function bisect(f: (x: number) => number, low: number, high: number, o: IterationOptions): { value: number; convergence: ConvergenceRecord } {
  if (!(o.tolerance > 0) || !Number.isInteger(o.maxIterations) || o.maxIterations < 1) throw new Error('Iteration needs a positive tolerance and iteration limit.');
  if (!(low < high)) throw new RangeError('The lower bound must be below the upper bound.');
  const known = (x: number) => { const v = f(x); if (Number.isNaN(v)) throw new RangeError(`The expression has no value at ${Number(x.toPrecision(6))}, between the bounds.`); return v; };
  const path: ConvergenceRecord['path'] = [];
  let start = `Between ${say(low)} and ${say(high)}`;
  const done = (value: number, iterations: number, converged: boolean) => ({
    value,
    convergence: { method: 'Bisection', criterion: 'Half the interval width is within the tolerance', tolerance: o.tolerance, iterations, most: o.maxIterations, residual: f(value), converged, start, path },
  });
  const search = (from: number, to: number) => {
    let a = from, b = to, fa = known(a), mid = (a + b) / 2;
    for (let i = 1; i <= o.maxIterations; i++) {
      mid = (a + b) / 2;
      const fm = known(mid);
      path.push({ at: [mid], residual: fm });
      if (fm === 0 || (b - a) / 2 <= o.tolerance) return done(mid, i, true);
      if (fa * fm < 0) b = mid;
      else { a = mid; fa = fm; }
    }
    return done(mid, o.maxIterations, false);
  };
  const ends = [known(low), known(high)];

  const roots: Array<[number, number]> = [], jumps: number[] = [];
  let last: { x: number; v: number } | null = null;
  for (const t of LOOK) {
    const x = t === 1 ? high : low + t * (high - low), v = f(x);
    if (Number.isNaN(v)) continue;
    if (v === 0) roots.push([x, x]);
    else if (last && last.v * v < 0) { if (isRoot(f, last.x, x)) roots.push([last.x, x]); else jumps.push(x); }
    last = { x, v };
  }
  if (roots.length > 1) throw new RangeError(`More than one solution lies between the bounds, near ${say(roots[0][1])} and ${say(roots[1][1])}. Narrow the bounds as the source intends.`);
  if (!roots.length) throw new RangeError(jumps.length ? `The expression jumps past zero near ${say(jumps[0])} without ever being zero, so there is no solution between the bounds.` : 'No sign change between the bounds, so a root is not bracketed.');
  const [from, to] = roots[0];
  if (from === to) { path.push({ at: [from], residual: 0 }); return done(from, 0, true); }
  // From the bounds of the source when they enclose this root alone, otherwise from the part that does.
  if (ends[0] * ends[1] < 0 && !jumps.length) return search(low, high);
  start = `Between ${say(from)} and ${say(to)}, the part of the bounds that holds the solution`;
  return search(from, to);
}

/* ---------- several unknowns at once ---------- */

/** Solves A·x = b, or gives null when the equations do not determine x. */
function linear(A: number[][], b: number[]): number[] | null {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (!(Math.abs(M[p][c]) > 1e-14)) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; }
  }
  const x = Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) x[i] = (M[i][n] - M[i].slice(i + 1, n).reduce((s, v, j) => s + v * x[i + 1 + j], 0)) / M[i][i];
  return x.every(Number.isFinite) ? x : null;
}

export interface Unknown { low: number; high: number; tolerance: number }
/** The most unknowns that one set of equations may have. */
export const MOST_UNKNOWNS = 6;

/**
 * Finds the values that make every expression zero, each between its own bounds. Newton's method with halved
 * steps, begun at many places: about 140 for two or three unknowns, fewer per unknown for more. A second solution
 * stops the calculation: the program must not choose one. This is a search and not a proof, so a solution that shows
 * only within about two hundredths of the bounds can be missed. A general numerical method; which equations belong
 * together, and between which bounds, must come from the methodology.
 */
export function solveTogether(f: Array<(x: number[]) => number>, u: Unknown[], maxIterations = 80): { values: number[]; convergence: ConvergenceRecord } {
  const n = u.length;
  if (n < 2 || n > MOST_UNKNOWNS || f.length !== n) throw new Error(`Between 2 and ${MOST_UNKNOWNS} equations with as many unknowns can be solved together.`);
  if (u.some((v) => !(v.tolerance > 0))) throw new Error('Every unknown needs a positive tolerance.');
  if (u.some((v) => !(v.low < v.high))) throw new RangeError('Every lower bound must be below its upper bound.');
  // Everything is worked out on a scale from 0 to 1 between the bounds, so that metres and millimetres weigh the same.
  const real = (s: number[]) => s.map((v, i) => u[i].low + v * (u[i].high - u[i].low)), residuals = (s: number[]) => { const x = real(s); return f.map((g) => g(x)); };
  const starts: number[][] = [Array<number>(n).fill(0.5)];
  for (let k = 0; k < 2 ** n; k++) starts.push(Array.from({ length: n }, (_, i) => ((k >> i) & 1 ? 0.9 : 0.1)));
  // An even grid, as fine as the number of unknowns allows.
  const side = [11, 5, 3, 2, 2][n - 2];
  for (let k = 0; k < side ** n; k++) starts.push(Array.from({ length: n }, (_, i) => (Math.floor(k / side ** i) % side + 0.5) / side));
  // A fixed spread of further places, the same every time.
  for (let k = 1; k <= 12; k++) starts.push(Array.from({ length: n }, (_, i) => 0.02 + 0.96 * ((k * Math.sqrt([2, 3, 5, 7, 11, 13][i])) % 1)));
  const size = f.map((_, i) => Math.max(...starts.map((s) => Math.abs(residuals(s)[i])).filter(Number.isFinite), 0) || 1);
  const norm = (r: number[]) => (r.every(Number.isFinite) ? Math.hypot(...r.map((v, i) => v / size[i])) : Infinity);
  const narrow = u.map((v) => v.tolerance / (v.high - v.low));
  const found: Array<{ s: number[]; iterations: number; start: number[]; path: ConvergenceRecord['path'] }> = [];
  for (const start of starts) {
    let s = start, r = residuals(s), size0 = norm(r);
    const path: ConvergenceRecord['path'] = [], most = (r: number[]) => Math.max(...r.map(Math.abs));
    for (let it = 1; it <= maxIterations && Number.isFinite(size0); it++) {
      const J = f.map(() => Array<number>(n).fill(0));
      for (let j = 0; j < n; j++) { const h = s[j] > 0.5 ? -1e-6 : 1e-6, q = residuals(s.map((v, i) => (i === j ? v + h : v))); for (let i = 0; i < n; i++) J[i][j] = (q[i] - r[i]) / h / size[i]; }
      const step = linear(J, r.map((v, i) => -v / size[i]));
      if (!step) break;
      if (step.every((d, i) => Math.abs(d) <= narrow[i])) {
        const last = s.map((v, i) => v + step[i]);
        // A root just outside the bounds is not a root between them.
        if (last.every((v, i) => v >= -narrow[i] && v <= 1 + narrow[i])) { const at = last.map((v) => Math.min(1, Math.max(0, v))), end = norm(residuals(at)) <= size0 ? at : s; path.push({ at: real(end), residual: most(residuals(end)) }); found.push({ s: end, iterations: it, start, path }); }
        break;
      }
      let k = 1, next = s, rn = r, sn = Infinity;
      for (; k > 1e-6; k /= 2) { next = s.map((v, i) => Math.min(1, Math.max(0, v + k * step[i]))); rn = residuals(next); sn = norm(rn); if (sn < size0) break; }
      if (!(sn < size0)) break;
      s = next; r = rn; size0 = sn;
      path.push({ at: real(s), residual: most(r) });
    }
  }
  if (!found.length) throw new RangeError('No values between the bounds satisfy these equations together.');
  const first = found[0], other = found.find((g) => g.s.some((v, i) => Math.abs(v - first.s[i]) > 20 * narrow[i] + 1e-9));
  const list = (s: number[]) => real(s).map((v) => Number(v.toPrecision(5))).join(', ');
  if (other) throw new RangeError(`More than one solution lies between the bounds, for example ${list(first.s)} and ${list(other.s)}. Narrow the bounds as the source intends.`);
  const values = real(first.s);
  return { values, convergence: { method: `Newton’s method, ${n} equations together`, criterion: 'The next step of every unknown is within its tolerance', tolerance: Math.max(...u.map((v) => v.tolerance)), iterations: first.iterations, most: maxIterations, start: `At ${list(first.start)}, the first of ${starts.length} places. No other place led to another solution`, path: first.path, residual: Math.max(...f.map((g) => Math.abs(g(values)))), converged: true } };
}
