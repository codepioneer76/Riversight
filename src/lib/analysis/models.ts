/** The record kept of every trained model: what it reads, what it was trained and tested on, and how it did. */
import type { ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';
import type { Nature } from '@/lib/datasets/dataset';
import { pointsOf, toGrid, type Archive } from '@/lib/series/archive';
import { FORECAST_METHODS, backtest, type ForecastConfig, type LeadError } from './forecast';
import { MODEL_LIMITS, average, evaluate, forecastFrom, train, type Evaluation, type LinearModel, type ModelInput } from './regression';

export interface SeriesRef { stationId: string; station: string; metric: ThresholdMetric }
export const refKey = (r: Pick<SeriesRef, 'stationId' | 'metric'>) => `${r.stationId}:${r.metric}`;
export const refMetric = (r: Pick<SeriesRef, 'metric'>) => SENSOR_METRICS.find((m) => m.key === r.metric)!;
export const refLabel = (r: SeriesRef) => `${r.station.replace(' Station', '')}, ${refMetric(r).label.toLowerCase()}`;

export interface Period { from: number; to: number }
export interface TrainedModel {
  id: string;
  name: string;
  createdAt: string;
  note: string;
  target: SeriesRef;
  inputs: SeriesRef[];
  /** Milliseconds between grid values. */
  step: number;
  data: { kind: Archive['kind']; key: string; sources: Array<{ name: string; source: string; nature: Nature }> };
  fit: Period; check: Period; test: Period;
  rows: number; skipped: number;
  model: LinearModel;
  /** Errors on the validation part, used as the band. */
  validation: LeadError[];
  /** Mean validation error when trained again without one input. Empty with a single input. */
  without: Array<{ key: string; mae: number }>;
  result: Evaluation;
  /** The simple methods on the same test part, except "no change", which `result.reference` holds. */
  simple: Array<{ id: string; label: string; byLead: LeadError[] }>;
}
export interface ModelSpec { target: SeriesRef; inputs: SeriesRef[]; step: number; lags: number; horizon: number; from: number; to: number; /** Share of the range for training and validation. The rest is the test part. */ split: number; /** Settings of the simple methods it is compared with. */ simple: ForecastConfig }

/** A longer grid would make training slow. */
export const MOST_VALUES = 60_000;
export interface Grids { start: number; target: number[]; inputs: ModelInput[] }
/** Every series on one even grid that spans the readings of the target. */
export function gridsFor(archive: Archive, target: SeriesRef, inputs: SeriesRef[], step: number): Grids | null {
  const t = pointsOf(archive.rows(target.stationId), target.metric);
  if (t.length < 2) return null;
  const start = t[0].t, end = t[t.length - 1].t;
  if ((end - start) / step > MOST_VALUES) return null;
  return { start, target: toGrid(t, start, end, step), inputs: inputs.map((i) => ({ key: refKey(i), values: toGrid(pointsOf(archive.rows(i.stationId), i.metric), start, end, step) })) };
}

const natures = (archive: Archive, refs: SeriesRef[]) => {
  const all = new Map<string, TrainedModel['data']['sources'][number]>();
  for (const r of refs) for (const s of archive.sources(r.stationId)) if (s.metrics.includes(r.metric)) all.set(s.datasetId, { name: s.name, source: s.source, nature: s.nature });
  return [...all.values()];
};

/** Trains, tests on the later part, and tries again without each input. */
export function buildModel(archive: Archive, s: ModelSpec, name: string, id: string, createdAt: string): { ok: true; model: TrainedModel } | { ok: false; error: string } {
  const g = gridsFor(archive, s.target, s.inputs, s.step);
  if (!g) return { ok: false, error: 'This series is too short, or too long at this spacing. Choose a mean of each hour or day.' };
  const index = (t: number) => Math.min(g.target.length, Math.max(0, Math.round((t - g.start) / s.step))), first = index(s.from), last = Math.min(g.target.length, index(s.to) + 1), cut = first + Math.round((last - first) * s.split);
  const t = train(g.target, g.inputs, { lags: s.lags, horizon: s.horizon, from: first, to: cut });
  if (!t.ok) return t;
  // The test part starts at the cut, and so do the past values that its forecasts read.
  const result = evaluate(t.model, g.target, g.inputs, { from: cut, to: last }, t.validation);
  if (result.runs < 10) return { ok: false, error: `Only ${result.runs} forecasts fit in the test part. Widen the range, or look less far ahead.` };
  const without = s.inputs.length < 2 ? [] : g.inputs.flatMap((left) => { const o = train(g.target, g.inputs.filter((i) => i !== left), { lags: s.lags, horizon: s.horizon, from: first, to: cut, lambdas: [t.model.lambda], scales: [t.model.scale ?? 'plain'] }); return o.ok ? [{ key: left.key, mae: average(o.validation) }] : []; });
  const simple = FORECAST_METHODS.slice(1).flatMap((m) => { const b = backtest(m, g.target, { config: { ...s.simple, horizon: s.horizon }, every: Math.max(1, Math.ceil((last - cut) / 400)), from: cut, to: last }); return b.runs >= 5 && b.byLead.every((l) => l.count > 0) ? [{ id: m.id, label: m.label, byLead: b.byLead }] : []; });
  const time = (i: number) => g.start + i * s.step, period = (from: number, to: number): Period => ({ from: time(from), to: time(to - 1) });
  return { ok: true, model: { id, name, createdAt, note: '', target: s.target, inputs: s.inputs, step: s.step, data: { kind: archive.kind, key: archive.key, sources: natures(archive, [s.target, ...s.inputs]) }, fit: period(t.fit.from, t.fit.to), check: period(t.check.from, t.check.to), test: period(cut, last), rows: t.rows, skipped: t.skipped + result.skipped, model: t.model, validation: t.validation, without, result, simple } };
}

/** How the model compares at one lead with "no change" and with the best simple method. Above 0 is better. */
export function verdict(m: TrainedModel, lead = m.model.horizon): { mae: number; still: number; best: { label: string; mae: number }; gain: number } {
  const i = lead - 1, mae = m.result.byLead[i].mae, still = m.result.reference[i].mae, best = m.simple.map((s) => ({ label: s.label, mae: s.byLead[i].mae })).reduce((a, b) => (b.mae < a.mae ? b : a), { label: 'No change', mae: still });
  return { mae, still, best, gain: best.mae > 0 ? 1 - mae / best.mae : 0 };
}

/** Why a model cannot be used on what is loaded now, or null. */
export function unusable(m: TrainedModel, archive: Archive): string | null {
  if (m.data.kind !== archive.kind) return m.data.kind === 'simulated' ? 'It was trained on simulated curves, so it is not used on imported readings.' : 'It was trained on imported readings. Choose "Your data" to use it.';
  const missing = [m.target, ...m.inputs].filter((r) => !archive.metrics(r.stationId).includes(r.metric));
  return missing.length ? `No readings are loaded for ${[...new Set(missing.map(refLabel))].join(' and ')}.` : null;
}

export interface ModelForecast { /** Time of the last value used. */ at: number; values: number[]; unseen: SeriesRef[]; actual: Array<number | null> }
/** The forecast from the last grid value at or before a time. */
export function applyModel(m: TrainedModel, g: Grids, time: number): ModelForecast | null {
  const t = Math.min(g.target.length - 1, Math.max(0, Math.floor((time - g.start) / m.step + 1e-9))), f = forecastFrom(m.model, g.target, g.inputs, t);
  return f && { at: g.start + t * m.step, values: f.values, unseen: m.inputs.filter((i) => f.unseen.includes(refKey(i))), actual: f.values.map((_, h) => { const v = g.target[t + 1 + h]; return Number.isFinite(v) ? v : null; }) };
}
/** Errors on readings later than everything used when the model was made, or null when there are none yet. */
export function testLater(m: TrainedModel, g: Grids): (Evaluation & Period) | null {
  const from = Math.max(0, Math.floor((m.test.to - g.start) / m.step) + 1), to = g.target.length;
  const e = to - from > m.model.lags + m.model.horizon ? evaluate(m.model, g.target, g.inputs, { from, to }, m.validation) : null;
  return e && e.runs > 0 ? { ...e, from: g.start + from * m.step, to: g.start + (to - 1) * m.step } : null;
}

/* ---------- reading a saved record ---------- */

const rec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numbers = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every(num);
const text = (v: unknown, most = 200): v is string => typeof v === 'string' && v.length <= most;
const ref = (v: unknown): v is SeriesRef => rec(v) && text(v.stationId) && text(v.station) && SENSOR_METRICS.some((m) => m.key === v.metric);
const period = (v: unknown): v is Period => rec(v) && num(v.from) && num(v.to) && v.to >= v.from;
const errors = (v: unknown, n: number): v is LeadError[] => Array.isArray(v) && v.length === n && v.every((e) => rec(e) && ['lead', 'count', 'mae', 'rmse', 'bias', 'low', 'high'].every((k) => num(e[k])));
const NATURE = ['observed', 'model', 'simulated', 'unstated'];

export function readModel(x: unknown): TrainedModel | null {
  if (!rec(x) || !text(x.id) || !text(x.name) || !text(x.createdAt) || !text(x.note, 4000) || !ref(x.target) || !Array.isArray(x.inputs) || x.inputs.length < 1 || x.inputs.length > MODEL_LIMITS.inputs || !x.inputs.every(ref)) return null;
  const { data: d, model: m, result: r } = x;
  if (!num(x.step) || x.step <= 0 || !num(x.rows) || !num(x.skipped) || !period(x.fit) || !period(x.check) || !period(x.test)) return null;
  if (!rec(d) || (d.kind !== 'simulated' && d.kind !== 'imported') || !text(d.key, 20_000) || !Array.isArray(d.sources) || !d.sources.every((s) => rec(s) && text(s.name) && text(s.source, 2000) && NATURE.includes(s.nature as string))) return null;
  if (rec(m) && m.scale !== undefined && m.scale !== 'plain' && m.scale !== 'log') return null;
  if (rec(m) && m.band !== undefined && !(Array.isArray(m.band) && m.band.length === m.horizon && m.band.every((b) => numbers(b, 2)))) return null;
  if (!rec(m) || !num(m.lags) || !num(m.horizon) || !num(m.lambda) || !Number.isInteger(m.lags) || !Number.isInteger(m.horizon) || m.lags < 1 || m.lags > MODEL_LIMITS.lags || m.horizon < 1 || m.horizon > MODEL_LIMITS.horizon) return null;
  const p = x.inputs.length * m.lags, h = m.horizon;
  if (!Array.isArray(m.keys) || m.keys.length !== x.inputs.length || !m.keys.every((k, i) => k === refKey((x.inputs as SeriesRef[])[i])) || ![m.mean, m.sd, m.lo, m.hi].every((v) => numbers(v, p)) || !numbers(m.offset, h) || !Array.isArray(m.weights) || m.weights.length !== h || !m.weights.every((w) => numbers(w, p))) return null;
  if (!errors(x.validation, h) || !Array.isArray(x.without) || !x.without.every((w) => rec(w) && text(w.key) && num(w.mae))) return null;
  if (!rec(r) || !num(r.runs) || !num(r.skipped) || !num(r.outside) || !(r.inside === null || num(r.inside)) || !errors(r.byLead, h) || !errors(r.reference, h)) return null;
  if (r.insideHigh !== undefined && r.insideHigh !== null && !num(r.insideHigh)) return null;
  if (r.rises !== undefined && !(Array.isArray(r.rises) && r.rises.length <= 2 && r.rises.every((k) => rec(k) && ['lead', 'mae', 'still', 'share'].every((n) => num(k[n]))))) return null;
  if (!Array.isArray(x.simple) || !x.simple.every((s) => rec(s) && text(s.id) && text(s.label) && errors(s.byLead, h))) return null;
  return x as unknown as TrainedModel;
}
