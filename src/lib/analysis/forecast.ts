/**
 * Simple statistical forecasts, with their error measured by repeating the forecast
 * at many past times. No model here is trained in advance or uses river physics.
 */
export interface ForecastMethod {
  id: string;
  label: string;
  about: string;
  /** Predicts `horizon` steps after the last value. Sees nothing later. */
  predict: (past: number[], horizon: number) => number[];
  /** Fewest past values it needs. */
  needs: number;
}
const steps = (n: number, f: (h: number) => number) => Array.from({ length: n }, (_, i) => f(i + 1));

/** Least-squares line through the values, by position. */
export function fitLine(y: number[]): { slope: number; last: number } {
  const n = y.length, mx = (n - 1) / 2, my = y.reduce((a, b) => a + b, 0) / n;
  let xy = 0, xx = 0;
  y.forEach((v, i) => { xy += (i - mx) * (v - my); xx += (i - mx) ** 2; });
  const slope = xx === 0 ? 0 : xy / xx;
  return { slope, last: my + slope * (n - 1 - mx) };
}

/** Holt's method with a damped trend. Smoothing constants are fixed and shown, not tuned. */
export const HOLT = { level: 0.5, trend: 0.2, damping: 0.95 } as const;
export function holt(y: number[], horizon: number): number[] {
  let l = y[0], b = y[1] - y[0];
  for (let i = 1; i < y.length; i++) { const p = l; l = HOLT.level * y[i] + (1 - HOLT.level) * (l + HOLT.damping * b); b = HOLT.trend * (l - p) + (1 - HOLT.trend) * HOLT.damping * b; }
  let sum = 0;
  return steps(horizon, (h) => { sum += HOLT.damping ** h; return l + sum * b; });
}

/** Solves a small linear system. Null when it has no single answer. */
export function solve(A: number[][], c: number[]): number[] | null {
  const n = c.length, m = A.map((r, i) => [...r, c[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r;
    if (Math.abs(m[p][i]) < 1e-9) return null;
    [m[i], m[p]] = [m[p], m[i]];
    for (let r = 0; r < n; r++) if (r !== i) { const f = m[r][i] / m[i][i]; for (let k = i; k <= n; k++) m[r][k] -= f * m[i][k]; }
  }
  return m.map((r, i) => r[n] / r[i]);
}

export const AR_ORDER = 3;
/** Autoregression on hourly changes, fitted by least squares to the past values only. */
export function autoregress(y: number[], horizon: number): number[] {
  const d = y.slice(1).map((v, i) => v - y[i]), k = AR_ORDER;
  const A = Array.from({ length: k }, () => new Array<number>(k).fill(0)), c = new Array<number>(k).fill(0);
  for (let i = k; i < d.length; i++) for (let a = 0; a < k; a++) { c[a] += d[i - 1 - a] * d[i]; for (let b = 0; b < k; b++) A[a][b] += d[i - 1 - a] * d[i - 1 - b]; }
  // A small ridge keeps a flat series from giving wild weights.
  const scale = A.reduce((t, r, i) => t + r[i], 0) / k;
  A.forEach((r, i) => { r[i] += 1e-3 * scale + 1e-12; });
  const w = solve(A, c);
  if (!w) return steps(horizon, () => y[y.length - 1]);
  const recent = d.slice(-k).reverse();
  let last = y[y.length - 1];
  return steps(horizon, () => { const next = w.reduce((t, x, i) => t + x * recent[i], 0); recent.unshift(next); recent.pop(); last += next; return last; });
}

export const FORECAST_METHODS: ForecastMethod[] = [
  { id: 'persistence', label: 'No change', about: 'Repeats the last value. Every other method must beat this to be useful.', needs: 1, predict: (y, n) => steps(n, () => y[y.length - 1]) },
  { id: 'line', label: 'Straight line', about: 'Continues a least-squares line through the last 12 hours.', needs: 12, predict: (y, n) => { const f = fitLine(y.slice(-12)); return steps(n, (h) => y[y.length - 1] + f.slope * h); } },
  { id: 'holt', label: 'Damped trend', about: `Holt smoothing. Level ${HOLT.level}, trend ${HOLT.trend}, damping ${HOLT.damping}.`, needs: 6, predict: holt },
  { id: 'ar', label: 'Autoregression', about: `Fits the last ${AR_ORDER} hourly changes by least squares, again at every forecast.`, needs: 24, predict: autoregress },
];

export interface Backtest {
  /** Forecasts made. */
  runs: number;
  /** For each lead time, from 1 step: mean absolute error, root mean square error, and the 10th and 90th percentile of (actual − forecast). */
  byLead: Array<{ lead: number; mae: number; rmse: number; low: number; high: number }>;
}

/** Repeats the forecast from many start times. Each one sees only the values before it. */
export function backtest(m: ForecastMethod, values: number[], o: { window: number; horizon: number; every: number }): Backtest {
  const errors: number[][] = Array.from({ length: o.horizon }, () => []);
  let runs = 0;
  for (let at = Math.max(o.window, m.needs); at + o.horizon <= values.length; at += o.every) {
    m.predict(values.slice(at - Math.max(o.window, m.needs), at), o.horizon).forEach((p, h) => errors[h].push(values[at + h] - p));
    runs++;
  }
  return {
    runs,
    byLead: runs === 0 ? [] : errors.map((e, i) => {
      const s = [...e].sort((a, b) => a - b), q = (p: number) => s[Math.round((s.length - 1) * p)];
      return { lead: i + 1, mae: e.reduce((a, b) => a + Math.abs(b), 0) / e.length, rmse: Math.sqrt(e.reduce((a, b) => a + b * b, 0) / e.length), low: q(0.1), high: q(0.9) };
    }),
  };
}
/** 1 is perfect, 0 is no better than the reference, below 0 is worse. */
export const skill = (mae: number, reference: number) => (reference === 0 ? null : 1 - mae / reference);
