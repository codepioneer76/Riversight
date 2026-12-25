/**
 * Simple statistical forecasts of an evenly spaced series, with their error measured by repeating the
 * forecast at many past times. Constants may be chosen on the earlier part of a series; error is then
 * reported on the later part only. No river physics is used, and nothing here is a trained model.
 */
export interface ForecastConfig {
  /** Past values each forecast may use, and steps ahead. */
  window: number;
  horizon: number;
  holt: { level: number; trend: number; damping: number };
  /** Past changes used by the autoregression. */
  order: number;
  /** Steps in one cycle, for the method that repeats it. */
  season: number;
}
export const HOLT = { level: 0.5, trend: 0.2, damping: 0.95 } as const;
export const AR_ORDER = 3;
const LINE_POINTS = 12;
export const DEFAULTS: ForecastConfig = { window: 72, horizon: 24, holt: { ...HOLT }, order: AR_ORDER, season: 24 };

export interface ForecastMethod {
  id: string;
  label: string;
  about: (c: ForecastConfig) => string;
  /** Predicts `horizon` steps after the last value. Sees nothing later. */
  predict: (past: number[], c: ForecastConfig) => number[];
  /** Fewest past values it needs. */
  needs: (c: ForecastConfig) => number;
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

/** Holt's method with a damped trend. */
export function holt(y: number[], horizon: number, k: { level: number; trend: number; damping: number } = HOLT): number[] {
  let l = y[0], b = y[1] - y[0];
  for (let i = 1; i < y.length; i++) { const p = l; l = k.level * y[i] + (1 - k.level) * (l + k.damping * b); b = k.trend * (l - p) + (1 - k.trend) * k.damping * b; }
  let sum = 0;
  return steps(horizon, (h) => { sum += k.damping ** h; return l + sum * b; });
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

/** Autoregression on the changes from step to step, fitted by least squares to the past values only. */
export function autoregress(y: number[], horizon: number, k = AR_ORDER): number[] {
  const d = y.slice(1).map((v, i) => v - y[i]);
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
  { id: 'persistence', label: 'No change', about: () => 'Repeats the last value. Every other method must beat this to be useful.', needs: () => 1, predict: (y, c) => steps(c.horizon, () => y[y.length - 1]) },
  { id: 'cycle', label: 'Same as last cycle', about: (c) => `Repeats the last ${c.season} steps. Useful only when a series follows a daily or yearly rhythm.`, needs: (c) => c.season, predict: (y, c) => steps(c.horizon, (h) => y[y.length - c.season + ((h - 1) % c.season)]) },
  { id: 'line', label: 'Straight line', about: () => `Continues a least-squares line through the last ${LINE_POINTS} values.`, needs: () => LINE_POINTS, predict: (y, c) => { const f = fitLine(y.slice(-LINE_POINTS)); return steps(c.horizon, (h) => y[y.length - 1] + f.slope * h); } },
  { id: 'holt', label: 'Damped trend', about: (c) => `Holt smoothing. Level ${c.holt.level}, trend ${c.holt.trend}, damping ${c.holt.damping}.`, needs: () => 6, predict: (y, c) => holt(y, c.horizon, c.holt) },
  { id: 'ar', label: 'Autoregression', about: (c) => `Fits the last ${c.order} change${c.order === 1 ? '' : 's'} by least squares, again at every forecast.`, needs: (c) => Math.max(24, 4 * c.order), predict: (y, c) => autoregress(y, c.horizon, c.order) },
];

export interface LeadError { lead: number; count: number; mae: number; rmse: number; /** Mean of (actual − forecast): above zero when the method forecasts too low. */ bias: number; low: number; high: number }
export interface Backtest {
  /** Forecasts made, and start times passed over because a value before them was missing. */
  runs: number;
  skipped: number;
  /** For each lead time, from 1 step. `low` and `high` are the 10th and 90th percentile of (actual − forecast). */
  byLead: LeadError[];
  /** Share of actual values inside a band given from outside, for each lead. */
  inside: number | null;
}
export interface BacktestOptions {
  config: ForecastConfig;
  /** Forecasts start from every k-th value. */
  every: number;
  /** Only values with an index in this part are forecast. Values before it may be used as past values. */
  from?: number;
  to?: number;
  /** Errors of an earlier part of the series, to test how well its band holds here. */
  band?: LeadError[];
}

/** Repeats the forecast from many start times. Each one sees only the values before it. */
export function backtest(m: ForecastMethod, values: number[], o: BacktestOptions): Backtest {
  const { config: c } = o, need = Math.max(c.window, m.needs(c)), end = Math.min(values.length, o.to ?? values.length);
  const errors: number[][] = Array.from({ length: c.horizon }, () => []);
  let runs = 0, skipped = 0, inside = 0, judged = 0;
  // The last missing value before each index tells at once whether a window is whole.
  const gap = new Int32Array(values.length + 1).fill(-1);
  for (let i = 0; i < values.length; i++) gap[i + 1] = Number.isFinite(values[i]) ? gap[i] : i;
  for (let at = Math.max(need, o.from ?? 0); at + c.horizon <= end; at += o.every) {
    if (gap[at] >= at - need) { skipped++; continue; }
    m.predict(values.slice(at - need, at), c).forEach((p, h) => {
      const e = values[at + h] - p;
      if (!Number.isFinite(e)) return;
      errors[h].push(e);
      const b = o.band?.[h];
      if (b) { judged++; if (e >= b.low && e <= b.high) inside++; }
    });
    runs++;
  }
  return {
    runs, skipped, inside: judged ? inside / judged : null,
    byLead: runs === 0 ? [] : errors.map((e, i) => {
      const s = [...e].sort((a, b) => a - b), n = Math.max(1, e.length), q = (p: number) => s[Math.round((s.length - 1) * p)] ?? NaN;
      return { lead: i + 1, count: e.length, mae: e.length ? e.reduce((a, b) => a + Math.abs(b), 0) / n : NaN, rmse: e.length ? Math.sqrt(e.reduce((a, b) => a + b * b, 0) / n) : NaN, bias: e.length ? e.reduce((a, b) => a + b, 0) / n : NaN, low: q(0.1), high: q(0.9) };
    }),
  };
}
/** 1 is perfect, 0 is no better than the reference, below 0 is worse. */
export const skill = (mae: number, reference: number) => (!(reference > 0) || !Number.isFinite(mae) ? null : 1 - mae / reference);
/** Mean absolute error over all lead times. */
export const overall = (b: Backtest) => { let sum = 0, n = 0; for (const l of b.byLead) if (l.count) { sum += l.mae * l.count; n += l.count; } return n ? sum / n : NaN; };

/** Tries a fixed list of constants on the training part and keeps the ones with the smallest mean absolute error there. */
export function tune(m: ForecastMethod, values: number[], o: BacktestOptions): { config: ForecastConfig; tried: number } {
  const c = o.config, options: ForecastConfig[] = m.id === 'holt'
    ? [0.2, 0.35, 0.5, 0.7, 0.9].flatMap((level) => [0.05, 0.1, 0.2, 0.4].flatMap((trend) => [0.8, 0.9, 0.95, 0.98, 1].map((damping) => ({ ...c, holt: { level, trend, damping } }))))
    : m.id === 'ar' ? [1, 2, 3, 4, 5, 6].map((order) => ({ ...c, order })) : [];
  let best = c, least = Infinity;
  for (const x of options) { const e = overall(backtest(m, values, { ...o, config: x })); if (e < least) { least = e; best = x; } }
  return { config: best, tried: options.length };
}
