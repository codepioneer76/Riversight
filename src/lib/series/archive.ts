/**
 * One way to read a long series, whatever it is made of. An archive is entirely
 * simulated or entirely imported, so the two can never be shown as one.
 */
import type { ThresholdMetric } from '@/config/demoThresholds';
import type { Dataset, Nature } from '@/lib/datasets/dataset';
import { SENSOR_METRICS } from '@/lib/constants';
import { HOUR, RECORD_END, STATION_LAG, isRecordTime, recordFor, type RecordShape } from '@/lib/simulation/record';
import { percentile } from '@/lib/stats';
import type { TelemetryReading } from '@/types/telemetry';
import { toMetric } from './metricUnits';

export interface ArchiveSource { datasetId: string; name: string; source: string; nature: Nature; metrics: ThresholdMetric[]; latest: number }
export interface Archive {
  kind: 'simulated' | 'imported';
  /** Changes whenever the content does. */
  key: string;
  start: number;
  end: number;
  stationIds: string[];
  /** Oldest first. A measure without a reading at that time is NaN. */
  rows: (stationId: string) => TelemetryReading[];
  metrics: (stationId: string) => ThresholdMetric[];
  /** Usual time between readings of one measure, or the shortest of a station's measures. */
  step: (stationId: string, metric?: ThresholdMetric) => number;
  sources: (stationId: string) => ArchiveSource[];
  /** Decimals to show a measure with. A small river needs more than a large one. */
  decimals: (metric: ThresholdMetric) => number;
}
const usualDecimals = (metric: ThresholdMetric) => SENSOR_METRICS.find((m) => m.key === metric)!.decimals;
/** A measure with the decimals that suit the readings on screen. */
export const measureIn = (a: Pick<Archive, 'decimals'>, metric: ThresholdMetric) => ({ ...SENSOR_METRICS.find((m) => m.key === metric)!, decimals: a.decimals(metric) });

const ALL = SENSOR_METRICS.map((m) => m.key);
const NONE: TelemetryReading[] = [];

export function simulatedArchive(shape: RecordShape): Archive {
  const known = (id: string) => Object.hasOwn(STATION_LAG, id);
  return {
    kind: 'simulated', key: `sim:${shape.flood}:${shape.sediment}:${shape.lowWater}:${shape.delay}`, start: 0, end: RECORD_END, stationIds: Object.keys(STATION_LAG),
    rows: (id) => (known(id) ? recordFor(id, shape) : NONE), metrics: (id) => (known(id) ? ALL : []), step: () => HOUR, sources: () => [], decimals: usualDecimals,
  };
}

/** The middle gap between readings, which a few missing ones do not change. */
export function usualStep(times: number[]): number {
  if (times.length < 2) return HOUR;
  const gaps: number[] = [];
  for (let i = 1; i < times.length; i++) gaps.push(times[i] - times[i - 1]);
  return percentile(gaps.sort((a, b) => a - b), 0.5);
}

/** Whether a dataset can be read on the calendar of the "Your data" view, and if not, why. */
export function linkProblem(d: Dataset): string | null {
  if (d.kind !== 'time-series') return 'Only a time series can be linked to a station.';
  if (isRecordTime(d.rows[0][0])) return 'Its times are day numbers of the synthetic record, not dates, so it cannot be shown as station data.';
  if (!d.fields.some((f) => f.metric && toMetric(f.metric, f.unit) !== null)) return 'No column has both a measure and a unit yet.';
  return null;
}

/** Joins the linked datasets of each station by time. Values are converted to the application's units; nothing is filled in. */
export function importedArchive(datasets: Dataset[]): Archive | null {
  const linked = datasets.filter((d) => d.stationId && !linkProblem(d));
  if (linked.length === 0) return null;
  const by = Map.groupBy(linked, (d) => d.stationId!);
  const built = new Map<string, { rows: TelemetryReading[]; metrics: ThresholdMetric[]; steps: Map<ThresholdMetric, number>; sources: ArchiveSource[] }>();
  let start = Infinity, end = -Infinity;
  for (const [stationId, list] of by) {
    const at = new Map<number, TelemetryReading>(), taken = new Set<ThresholdMetric>(), sources: ArchiveSource[] = [];
    for (const d of list) {
      // The first dataset linked for a measure keeps it; linking a second one is refused before it gets here.
      const use = d.fields.flatMap((f, i) => { const k = f.metric && !taken.has(f.metric) ? toMetric(f.metric, f.unit) : null; if (k === null) return []; taken.add(f.metric!); return [{ metric: f.metric!, column: i + 1, factor: k }]; });
      if (use.length === 0) continue;
      let latest = -Infinity;
      for (const row of d.rows) {
        if (!use.some((u) => Number.isFinite(row[u.column]))) continue;
        let r = at.get(row[0]);
        if (!r) at.set(row[0], (r = { id: `${stationId}-${row[0]}`, stationId, timestamp: row[0], waterLevel: NaN, lad: NaN, discharge: NaN, turbidity: NaN, sedimentConcentration: NaN, rainfall: NaN, flowVelocity: NaN, temperature: NaN, dissolvedOxygen: NaN, ph: NaN }));
        for (const u of use) r[u.metric] = row[u.column] * u.factor;
        latest = Math.max(latest, row[0]);
      }
      if (latest > -Infinity) sources.push({ datasetId: d.id, name: d.name, source: d.source, nature: d.nature, metrics: use.map((u) => u.metric), latest });
    }
    const rows = [...at.values()].sort((a, b) => a.timestamp - b.timestamp);
    if (rows.length === 0) continue;
    start = Math.min(start, rows[0].timestamp); end = Math.max(end, rows[rows.length - 1].timestamp);
    const metrics = ALL.filter((m) => taken.has(m));
    built.set(stationId, { rows, metrics, steps: new Map(metrics.map((m) => [m, usualStep(pointsOf(rows, m).map((p) => p.t))])), sources });
  }
  if (built.size === 0) return null;
  // Three figures of the middle reading, and never fewer decimals than usual.
  const decimals = new Map(ALL.map((m): [ThresholdMetric, number] => { const v = [...built.values()].flatMap((b) => (b.metrics.includes(m) ? pointsOf(b.rows, m).map((p) => Math.abs(p.v)) : [])).filter((x) => x > 0).sort((a, b) => a - b); return [m, v.length ? Math.min(4, Math.max(usualDecimals(m), 2 - Math.floor(Math.log10(percentile(v, 0.5))))) : usualDecimals(m)]; }));
  return {
    kind: 'imported', key: `data:${linked.map((d) => `${d.id}@${d.revision}>${d.stationId}`).join(',')}`, start, end: Math.max(end, start + HOUR), stationIds: [...built.keys()],
    rows: (id) => built.get(id)?.rows ?? NONE, metrics: (id) => built.get(id)?.metrics ?? [], step: (id, metric) => { const s = built.get(id)?.steps; return !s ? HOUR : metric ? (s.get(metric) ?? HOUR) : Math.min(...s.values()); }, sources: (id) => built.get(id)?.sources ?? [], decimals: (m) => decimals.get(m)!,
  };
}

/** Index of the first row at or after a time. */
export function firstAt(rows: Array<{ timestamp: number }>, t: number): number {
  let lo = 0, hi = rows.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (rows[mid].timestamp < t) lo = mid + 1; else hi = mid; }
  return lo;
}
/** Rows from one time to another, both included. */
export const between = (rows: TelemetryReading[], from: number, to: number) => rows.slice(firstAt(rows, from), firstAt(rows, to + 1));

/** The last reading of one measure in a run of rows. */
export function latestOf(rows: TelemetryReading[], metric: ThresholdMetric): { value: number; at: number } | null {
  for (let i = rows.length - 1; i >= 0; i--) if (Number.isFinite(rows[i][metric])) return { value: rows[i][metric], at: rows[i].timestamp };
  return null;
}
/** Readings of one measure, without the gaps. */
export const pointsOf = (rows: TelemetryReading[], metric: ThresholdMetric) => rows.flatMap((r) => (Number.isFinite(r[metric]) ? [{ t: r.timestamp, v: r[metric] }] : []));

/**
 * Puts readings on an even grid, for methods that need one. Each step holds the mean of the readings
 * inside it, centred on the grid time, or NaN when there are none.
 */
export function toGrid(points: Array<{ t: number; v: number }>, from: number, to: number, step: number): number[] {
  const n = Math.floor((to - from) / step) + 1, sum = new Float64Array(n), count = new Uint32Array(n);
  for (const p of points) { const i = Math.round((p.t - from) / step); if (i >= 0 && i < n) { sum[i] += p.v; count[i]++; } }
  return Array.from({ length: n }, (_, i) => (count[i] ? sum[i] / count[i] : NaN));
}
/** Share of the steps in a period that hold a reading, from 0 to 1. */
export function coverage(points: Array<{ t: number }>, from: number, to: number, step: number): number {
  const n = Math.max(1, Math.round((to - from) / step) + 1), seen = new Set<number>();
  for (const p of points) if (p.t >= from && p.t <= to) seen.add(Math.round((p.t - from) / step));
  return Math.min(1, seen.size / n);
}
/** Breaks of about twice the usual step or more. The 1.9 leaves room for clocks that are not quite even. */
export function gaps(points: Array<{ t: number }>, step: number): Array<{ from: number; to: number }> {
  const out: Array<{ from: number; to: number }> = [];
  for (let i = 1; i < points.length; i++) if (points[i].t - points[i - 1].t > 1.9 * step) out.push({ from: points[i - 1].t, to: points[i].t });
  return out;
}

export type SampleRow = { x: number } & Record<string, number | null>;
/**
 * Readings of one measure at several stations, on one shared time axis with at most about `most` points.
 * Every value is a real reading, the one nearest the middle of its step; null marks a step without one.
 * Statistics must use the full series, not this.
 */
export function sample(data: Record<string, TelemetryReading[] | undefined>, keys: string[], metric: ThresholdMetric, step: number, most = 400): { rows: SampleRow[]; bucket: number } {
  let from = Infinity, to = -Infinity;
  const series = keys.map((k) => { const p = pointsOf(data[k] ?? [], metric); if (p.length) { from = Math.min(from, p[0].t); to = Math.max(to, p[p.length - 1].t); } return p; });
  if (to < from) return { rows: [], bucket: step };
  const bucket = step * Math.max(1, Math.ceil((to - from) / step / most)), n = Math.round((to - from) / bucket) + 1;
  const rows: SampleRow[] = Array.from({ length: n }, (_, i) => ({ x: from + i * bucket, ...Object.fromEntries(keys.map((k) => [k, null])) }) as SampleRow);
  series.forEach((points, s) => {
    const nearest = new Float64Array(n).fill(Infinity);
    for (const p of points) {
      const i = Math.round((p.t - from) / bucket), away = Math.abs(p.t - (from + i * bucket));
      if (away >= nearest[i]) continue;
      nearest[i] = away;
      rows[i][keys[s]] = p.v;
      if (keys.length === 1) rows[i].x = p.t;
    }
  });
  return { rows, bucket };
}
