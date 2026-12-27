/**
 * A model trained on the user's own series: ridge regression from recent values of several inputs to the change
 * of the target at every lead time. It is linear, so it can be inspected, and it holds no river physics. It knows
 * only what the training period showed, which is why it says when an input lies outside that.
 */
import type { LeadError } from './forecast';

/** Squared errors on plain values are ruled by a few large floods. On logarithms every reading counts in proportion to its size. */
export type Scale = 'plain' | 'log';
export interface ModelInput { key: string; /** On the same even time grid as the target. NaN where a reading is missing. */ values: number[] }
export interface LinearModel {
  /** Values of each input that are read, counting back from the start of the forecast. */
  lags: number;
  horizon: number;
  /** Strength of the ridge penalty, chosen on the validation part. */
  lambda: number;
  /** 'log': it works on natural logarithms of all series. Chosen on the validation part. Absent in older models, which use the values as they are. */
  scale?: Scale;
  keys: string[];
  /** For each feature: mean, spread, smallest and largest value in training. */
  mean: number[]; sd: number[]; lo: number[]; hi: number[];
  /** Mean change of the target, and one weight for each feature, for every lead. */
  offset: number[]; weights: number[][];
  /** On logarithms the band is a share of the forecast: reading ÷ forecast that 1 and 9 in 10 validation cases stayed below, for every lead. */
  band?: Array<[number, number]>;
}
export interface Span { from: number; to: number }
/** The band around a forecast value: a fixed distance from the validation errors, or a share of the value for a model on logarithms. */
export const bandAt = (m: LinearModel, validation: LeadError[], lead: number, value: number): [number, number] => { const b = m.band?.[lead - 1], e = validation[lead - 1]; return b ? [value * b[0], value * b[1]] : [value + e.low, value + e.high]; };
export interface Trained { ok: true; model: LinearModel; rows: number; skipped: number; validation: LeadError[]; tried: Array<{ lambda: number; scale: Scale; mae: number }>; fit: Span; check: Span }
export type Training = Trained | { ok: false; error: string };

export const LAMBDAS = [0.0001, 0.001, 0.01, 0.1, 1, 10, 100] as const;
export const MODEL_LIMITS = { inputs: 8, lags: 24, /** Inputs times past values, which keeps training within about a second. */ features: 96, horizon: 120, rows: 4000 } as const;
const VALIDATION = 0.25;

/** The level of each input now, and how much it differs from each earlier value. */
function features(inputs: number[][], t: number, lags: number): number[] | null {
  const out: number[] = [];
  for (const v of inputs) {
    const now = v[t];
    if (!Number.isFinite(now)) return null;
    out.push(now);
    for (let k = 1; k < lags; k++) { const d = now - v[t - k]; if (!Number.isFinite(d)) return null; out.push(d); }
  }
  return out;
}
/** Changes of the target at every lead, or null when one is unknown. */
function changes(y: number[], t: number, horizon: number): number[] | null {
  const out = new Array<number>(horizon);
  for (let h = 1; h <= horizon; h++) { const d = y[t + h] - y[t]; if (!Number.isFinite(d)) return null; out[h - 1] = d; }
  return out;
}
/** `x` and `y` are on the scale of the model. `now` is the target at the start and `d` its true changes, both as measured. */
interface Rows { x: number[][]; y: number[][]; now: number[]; d: number[][]; skipped: number }
/** Zero and negative values have no logarithm. They become NaN here, and every start that needs one is passed over and counted. */
const onScale = (v: number[], scale: Scale) => (scale === 'log' ? v.map((n) => (n > 0 ? Math.log(n) : NaN)) : v);
/** Every forecast start in a span whose past and future both lie inside it. */
function collect(asMeasured: number[], series: number[][], lags: number, horizon: number, { from, to }: Span, scale: Scale): Rows {
  const target = onScale(asMeasured, scale), inputs = series.map((v) => onScale(v, scale));
  const first = Math.max(from + lags - 1, 0), last = Math.min(to, target.length) - horizon - 1, every = Math.max(1, Math.ceil((last - first + 1) / MODEL_LIMITS.rows)), r: Rows = { x: [], y: [], now: [], d: [], skipped: 0 };
  for (let t = first; t <= last; t += every) { const x = features(inputs, t, lags), y = x && changes(target, t, horizon); if (x && y) { r.x.push(x); r.y.push(y); r.now.push(asMeasured[t]); r.d.push(y.map((_, h) => asMeasured[t + 1 + h] - asMeasured[t])); } else r.skipped++; }
  return r;
}

/** Solves A X = B for a symmetric positive definite A by Cholesky factors. Null when A is not. */
export function choleskySolve(A: number[][], B: number[][]): number[][] | null {
  const n = A.length, L = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i][j];
    for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
    if (i === j) { if (!(s > 0)) return null; L[i][i] = Math.sqrt(s); } else L[i][j] = s / L[j][j];
  }
  return B.map((b) => {
    const z = new Float64Array(n), x = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= L[i][k] * z[k]; z[i] = s / L[i][i]; }
    for (let i = n - 1; i >= 0; i--) { let s = z[i]; for (let k = i + 1; k < n; k++) s -= L[k][i] * x[k]; x[i] = s / L[i][i]; }
    return x;
  });
}

const errorsOf = (errors: number[][]): LeadError[] => errors.map((e, i) => {
  const s = [...e].sort((a, b) => a - b), n = e.length, q = (p: number) => s[Math.round((n - 1) * p)] ?? NaN, mean = (f: (v: number) => number) => (n ? e.reduce((a, b) => a + f(b), 0) / n : NaN);
  return { lead: i + 1, count: n, mae: mean(Math.abs), rmse: Math.sqrt(mean((v) => v * v)), bias: mean((v) => v), low: q(0.1), high: q(0.9) };
});
export const average = (l: LeadError[]) => l.reduce((a, b) => a + b.mae, 0) / l.length;

function fit(r: Rows, lags: number, horizon: number, keys: string[], lambdas: readonly number[], scale: Scale): LinearModel[] {
  const n = r.x.length, p = r.x[0].length, mean = new Array<number>(p).fill(0), sd = new Array<number>(p).fill(0), lo = [...r.x[0]], hi = [...r.x[0]];
  for (const x of r.x) x.forEach((v, j) => { mean[j] += v / n; lo[j] = Math.min(lo[j], v); hi[j] = Math.max(hi[j], v); });
  for (const x of r.x) x.forEach((v, j) => { sd[j] += (v - mean[j]) ** 2 / n; });
  // An input that never changed in training says nothing. It gets no weight instead of a division by zero.
  sd.forEach((v, j) => { sd[j] = Math.sqrt(v) > 1e-9 * (Math.abs(mean[j]) + 1) ? Math.sqrt(v) : 0; });
  const offset = Array.from({ length: horizon }, (_, h) => r.y.reduce((a, y) => a + y[h], 0) / n);
  const Z = r.x.map((x) => Float64Array.from(x, (v, j) => (sd[j] ? (v - mean[j]) / sd[j] : 0)));
  const G = Array.from({ length: p }, () => new Array<number>(p).fill(0)), C = Array.from({ length: horizon }, () => new Array<number>(p).fill(0));
  Z.forEach((z, i) => { for (let a = 0; a < p; a++) { const v = z[a]; if (v === 0) continue; for (let b = 0; b <= a; b++) G[a][b] += v * z[b]; for (let h = 0; h < horizon; h++) C[h][a] += v * (r.y[i][h] - offset[h]); } });
  for (let a = 0; a < p; a++) for (let b = 0; b < a; b++) G[b][a] = G[a][b];
  return lambdas.flatMap((lambda) => { const A = G.map((row, i) => row.map((v, j) => (i === j ? v + lambda * n + 1e-9 : v))), weights = choleskySolve(A, C); return weights ? [{ lags, horizon, lambda, scale, keys, mean, sd, lo, hi, offset, weights }] : []; });
}
/** The change at every lead in the unit of the target, whatever scale the model works on. */
const changeAt = (m: LinearModel, x: number[], now: number) => { const z = x.map((v, j) => (m.sd[j] ? (v - m.mean[j]) / m.sd[j] : 0)); return m.weights.map((w, h) => { const c = m.offset[h] + w.reduce((a, b, j) => a + b * z[j], 0); return m.scale === 'log' ? now * Math.expm1(c) : c; }); };
const judge = (m: LinearModel, r: Rows) => { const e: number[][] = Array.from({ length: m.horizon }, () => []); r.x.forEach((x, i) => changeAt(m, x, r.now[i]).forEach((c, h) => e[h].push(r.d[i][h] - c))); return errorsOf(e); };

/** Reading ÷ forecast below which 1 and 9 in 10 cases stay. Errors of a river grow with its flow, so a fixed distance would be too wide at low water and far too narrow in a flood. */
const shareBand = (m: LinearModel, r: Rows): Array<[number, number]> => { const made = r.x.map((x, i) => changeAt(m, x, r.now[i])); return m.weights.map((_, h) => { const q = r.now.map((now, i) => (now + r.d[i][h]) / (now + made[i][h])).sort((a, b) => a - b), at = (p: number) => q[Math.round((q.length - 1) * p)]; return [at(0.1), at(0.9)]; }); };

/**
 * Trains on the first part of the span, chooses the penalty and the scale on the last quarter, and keeps the errors
 * there as the band. All candidates are judged by the same error, in the unit of the target. Logarithms are offered
 * only when every value of the span is above zero. The later test part must not be passed in.
 */
export function train(target: number[], inputs: ModelInput[], o: { lags: number; horizon: number; from: number; to: number; lambdas?: readonly number[]; scales?: readonly Scale[] }): Training {
  const { lags, horizon } = o, cut = o.to - Math.round((o.to - o.from) * VALIDATION), series = inputs.map((i) => i.values);
  const part = { from: o.from, to: cut }, later = { from: cut, to: o.to }, a = collect(target, series, lags, horizon, part, 'plain'), b = collect(target, series, lags, horizon, later, 'plain'), need = 3 * inputs.length * lags;
  if (inputs.length * lags > MODEL_LIMITS.features) return { ok: false, error: `${inputs.length} inputs with ${lags} past values each make ${inputs.length * lags} numbers. The most is ${MODEL_LIMITS.features}.` };
  if (a.x.length < need) return { ok: false, error: `Only ${a.x.length} complete examples are in the training part, and ${need} are needed for this many inputs and past values. Widen the range, or use fewer.` };
  if (b.x.length < 10) return { ok: false, error: 'The training part is too short to choose the penalty. Widen the range or look less far ahead.' };
  const positive = [target, ...series].every((v) => { for (let i = o.from; i < o.to; i++) if (v[i] <= 0) return false; return true; });
  const candidates = (o.scales ?? (positive ? ['plain', 'log'] as const : ['plain'] as const)).flatMap((scale) => {
    const [learn, judged] = scale === 'plain' ? [a, b] : [collect(target, series, lags, horizon, part, scale), collect(target, series, lags, horizon, later, scale)];
    return fit(learn, lags, horizon, inputs.map((i) => i.key), o.lambdas ?? LAMBDAS, scale).map((model) => ({ model, errors: judge(model, judged), judged }));
  });
  if (candidates.length === 0) return { ok: false, error: 'The inputs could not be told apart. Leave one of them out.' };
  const best = candidates.reduce((p, q) => (average(q.errors) < average(p.errors) ? q : p));
  if (best.model.scale === 'log') best.model.band = shareBand(best.model, best.judged);
  return { ok: true, model: best.model, rows: a.x.length, skipped: a.skipped + b.skipped, validation: best.errors, tried: candidates.map((c) => ({ lambda: c.model.lambda, scale: c.model.scale!, mae: average(c.errors) })), fit: part, check: later };
}

/** Repeats the forecast through a part that training has not seen. */
export function evaluate(m: LinearModel, target: number[], inputs: ModelInput[], span: Span, band?: LeadError[]): Evaluation {
  const r = collect(target, inputs.map((i) => i.values), m.lags, m.horizon, span, m.scale ?? 'plain'), still: number[][] = Array.from({ length: m.horizon }, () => []);
  let inside = 0, judged = 0, insideHigh = 0, judgedHigh = 0;
  const high = [...r.now].sort((a, b) => a - b)[Math.floor((r.now.length * 2) / 3)];
  const made = r.x.map((x, i) => changeAt(m, x, r.now[i]));
  r.d.forEach((y, i) => { const p = band && made[i]; y.forEach((d, h) => { still[h].push(d); if (p) { const v = r.now[i] + d, [low, top] = bandAt(m, band, h + 1, r.now[i] + p[h]), held = v >= low && v <= top; judged++; if (held) inside++; if (r.now[i] >= high) { judgedHigh++; if (held) insideHigh++; } } }); });
  return { runs: r.x.length, skipped: r.skipped, byLead: r.x.length ? judge(m, r) : [], reference: r.x.length ? errorsOf(still) : [], outside: r.x.filter((x) => unseen(m, x).length).length, inside: judged ? inside / judged : null, insideHigh: judgedHigh ? insideHigh / judgedHigh : null, rises: r.x.length >= 50 ? [...new Set([1, m.horizon])].map((lead) => greatestRises(r.d.map((d) => d[lead - 1]), made.map((d) => d[lead - 1]), lead)) : [] };
}
/** How the forecasts did on the tenth of the cases in which the target really rose most. That decides whether a forecast could warn of high water. */
function greatestRises(real: number[], made: number[], lead: number): Rises {
  const order = real.map((_, i) => i).sort((a, b) => real[b] - real[a]), top = order.slice(0, Math.max(1, Math.round(real.length / 10))), mean = (l: number[], f: (i: number) => number) => l.reduce((s, i) => s + f(i), 0) / l.length;
  const miss = (i: number) => Math.abs(real[i] - made[i]), all = mean(order, miss) * order.length;
  return { lead, mae: mean(top, miss), still: mean(top, (i) => Math.abs(real[i])), share: all > 0 ? (mean(top, miss) * top.length) / all : 0 };
}
/** `mae` of the model and `still` of “no change” on those cases, and the share of the whole error of the model that falls on them. */
export interface Rises { lead: number; mae: number; still: number; share: number }
/** `reference` is "no change" from the same start times. `outside`: starts with an input beyond what training showed. `inside`: share of readings in the band. */
export interface Evaluation { runs: number; skipped: number; byLead: LeadError[]; reference: LeadError[]; outside: number; inside: number | null; /** The same for the third of the starts with the highest readings. Absent in older models, like the next. */ insideHigh?: number | null;  rises?: Rises[] }
/** Inputs whose present values lie outside everything seen in training, by more than a tenth of that range. */
const unseen = (m: LinearModel, x: number[]) => [...new Set(x.flatMap((v, j) => { const room = 0.1 * (m.hi[j] - m.lo[j]); return v < m.lo[j] - room || v > m.hi[j] + room ? [m.keys[Math.floor(j / m.lags)]] : []; }))];

/** The forecast made after grid position `t`, or null when a value it needs is missing. */
export function forecastFrom(m: LinearModel, target: number[], inputs: ModelInput[], t: number): { values: number[]; unseen: string[] } | null {
  const scale = m.scale ?? 'plain', x = t >= m.lags - 1 && Number.isFinite(target[t]) && (scale === 'plain' || target[t] > 0) ? features(inputs.map((i) => onScale(i.values.slice(t - m.lags + 1, t + 1), scale)), m.lags - 1, m.lags) : null;
  return x && { values: changeAt(m, x, target[t]).map((d) => target[t] + d), unseen: unseen(m, x) };
}
