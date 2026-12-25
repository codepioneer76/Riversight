import { correlation, percentile } from '@/lib/stats';

/** Share of time each value is reached or passed (Weibull plotting position, rank / (n + 1)). */
export function exceedance(values: number[]): Array<{ percent: number; value: number }> {
  const s = [...values].sort((a, b) => b - a);
  return s.map((value, i) => ({ percent: (100 * (i + 1)) / (s.length + 1), value }));
}

export interface Bin { from: number; to: number; count: number }
export function histogram(values: number[], bins: number): Bin[] {
  if (values.length === 0) return [];
  const lo = Math.min(...values), hi = Math.max(...values), w = (hi - lo) / bins || 1;
  const out = Array.from({ length: bins }, (_, i) => ({ from: lo + i * w, to: lo + (i + 1) * w, count: 0 }));
  for (const v of values) out[Math.min(bins - 1, Math.floor((v - lo) / w))].count++;
  return out;
}

export interface PeriodSummary { t: number; min: number; mean: number; max: number; p90: number }
/** Groups readings into fixed periods, such as days. */
export function groupBy(rows: Array<{ t: number; v: number }>, period: number): PeriodSummary[] {
  const groups = new Map<number, number[]>();
  for (const r of rows) { const k = Math.floor(r.t / period); const g = groups.get(k); if (g) g.push(r.v); else groups.set(k, [r.v]); }
  return [...groups].map(([k, v]) => { const s = [...v].sort((a, b) => a - b); return { t: k * period, min: s[0], max: s[s.length - 1], mean: v.reduce((a, b) => a + b, 0) / v.length, p90: percentile(s, 0.9) }; });
}

/** Correlation of b, moved earlier by each lag, with a. The best lag estimates how long b follows a. */
export function lagCorrelation(a: number[], b: number[], maxLag: number): { series: Array<{ lag: number; r: number }>; best: { lag: number; r: number } | null } {
  const series: Array<{ lag: number; r: number }> = [];
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    const x = lag >= 0 ? a.slice(0, a.length - lag) : a.slice(-lag), y = lag >= 0 ? b.slice(lag) : b.slice(0, b.length + lag);
    const r = correlation(x, y);
    if (r !== null) series.push({ lag, r });
  }
  return { series, best: series.length ? series.reduce((p, q) => (q.r > p.r ? q : p)) : null };
}

export interface Episode { from: number; to: number; peakAt: number; peak: number }
/** Spells for which a test holds, with the most extreme value in each. */
export function episodes(rows: Array<{ t: number; v: number }>, test: (v: number) => boolean, extreme: 'max' | 'min' = 'max'): Episode[] {
  const out: Episode[] = [];
  let e: Episode | null = null;
  for (const { t, v } of rows) {
    if (!test(v)) { e = null; continue; }
    if (!e) out.push((e = { from: t, to: t, peakAt: t, peak: v }));
    e.to = t;
    if (extreme === 'max' ? v > e.peak : v < e.peak) { e.peak = v; e.peakAt = t; }
  }
  return out;
}
