import type { ConvergenceRecord } from './types';

interface IterationOptions {
  /** Largest accepted absolute change in x, in the unit of x. */
  tolerance: number;
  maxIterations: number;
}

/**
 * Bisection on [low, high]. Stops when half the interval is no wider than the
 * tolerance. A general numerical method: whether to use it, and with what
 * tolerance, must come from the methodology.
 */
export function bisect(f: (x: number) => number, low: number, high: number, o: IterationOptions): { value: number; convergence: ConvergenceRecord } {
  if (!(o.tolerance > 0) || !Number.isInteger(o.maxIterations) || o.maxIterations < 1) throw new Error('Iteration needs a positive tolerance and iteration limit.');
  if (!(low < high)) throw new RangeError('The lower bound must be below the upper bound.');
  const known = (x: number) => { const v = f(x); if (Number.isNaN(v)) throw new RangeError(`The expression has no value at ${Number(x.toPrecision(6))}, between the bounds.`); return v; };
  let a = low, b = high, fa = known(a);
  const fb = known(b);
  const done = (value: number, iterations: number, converged: boolean) => ({
    value,
    convergence: { method: 'Bisection', criterion: 'Half the interval width is within the tolerance', tolerance: o.tolerance, iterations, residual: f(value), converged },
  });
  if (fa === 0) return done(a, 0, true);
  if (fb === 0) return done(b, 0, true);
  if (!(fa * fb < 0)) throw new RangeError('No sign change between the bounds, so a root is not bracketed.');
  let mid = (a + b) / 2;
  for (let i = 1; i <= o.maxIterations; i++) {
    mid = (a + b) / 2;
    const fm = known(mid);
    if (fm === 0 || (b - a) / 2 <= o.tolerance) return done(mid, i, true);
    if (fa * fm < 0) b = mid;
    else { a = mid; fa = fm; }
  }
  return done(mid, o.maxIterations, false);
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
 * steps, begun at several places. When those lead to different answers there is more than one solution, and
 * the calculation stops: the program must not choose one. A general numerical method; which equations belong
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
  // A fixed spread of further places, the same every time.
  for (let k = 1; k <= 12; k++) starts.push(Array.from({ length: n }, (_, i) => 0.02 + 0.96 * ((k * Math.sqrt([2, 3, 5, 7, 11, 13][i])) % 1)));
  const size = f.map((_, i) => Math.max(...starts.map((s) => Math.abs(residuals(s)[i])).filter(Number.isFinite), 0) || 1);
  const norm = (r: number[]) => (r.every(Number.isFinite) ? Math.hypot(...r.map((v, i) => v / size[i])) : Infinity);
  const narrow = u.map((v) => v.tolerance / (v.high - v.low));
  const found: Array<{ s: number[]; iterations: number }> = [];
  for (const start of starts) {
    let s = start, r = residuals(s), size0 = norm(r);
    for (let it = 1; it <= maxIterations && Number.isFinite(size0); it++) {
      const J = f.map(() => Array<number>(n).fill(0));
      for (let j = 0; j < n; j++) { const h = s[j] > 0.5 ? -1e-6 : 1e-6, q = residuals(s.map((v, i) => (i === j ? v + h : v))); for (let i = 0; i < n; i++) J[i][j] = (q[i] - r[i]) / h / size[i]; }
      const step = linear(J, r.map((v, i) => -v / size[i]));
      if (!step) break;
      if (step.every((d, i) => Math.abs(d) <= narrow[i])) {
        const last = s.map((v, i) => v + step[i]);
        // A root just outside the bounds is not a root between them.
        if (last.every((v, i) => v >= -narrow[i] && v <= 1 + narrow[i])) { const at = last.map((v) => Math.min(1, Math.max(0, v))); found.push({ s: norm(residuals(at)) <= size0 ? at : s, iterations: it }); }
        break;
      }
      let k = 1, next = s, rn = r, sn = Infinity;
      for (; k > 1e-6; k /= 2) { next = s.map((v, i) => Math.min(1, Math.max(0, v + k * step[i]))); rn = residuals(next); sn = norm(rn); if (sn < size0) break; }
      if (!(sn < size0)) break;
      s = next; r = rn; size0 = sn;
    }
  }
  if (!found.length) throw new RangeError('No values between the bounds satisfy these equations together.');
  const first = found[0], other = found.find((g) => g.s.some((v, i) => Math.abs(v - first.s[i]) > 20 * narrow[i] + 1e-9));
  const say = (s: number[]) => real(s).map((v) => Number(v.toPrecision(5))).join(', ');
  if (other) throw new RangeError(`More than one solution lies between the bounds, for example ${say(first.s)} and ${say(other.s)}. Narrow the bounds as the source intends.`);
  const values = real(first.s);
  return { values, convergence: { method: `Newton’s method, ${n} equations together`, criterion: 'The next step of every unknown is within its tolerance', tolerance: Math.max(...u.map((v) => v.tolerance)), iterations: first.iterations, residual: Math.max(...f.map((g) => Math.abs(g(values)))), converged: true } };
}
