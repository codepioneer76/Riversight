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
