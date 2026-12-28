import type { TelemetryReading } from '@/types/telemetry';

/** Suspended load in kg/s. mg/L equals g/m³, so C (mg/L) × Q (m³/s) is g/s. */
export function sedimentLoad(concentration: number, discharge: number): number {
  return (concentration * discharge) / 1000;
}
export const toTonnesPerDay = (kgPerSecond: number) => (kgPerSecond * 86_400) / 1000;

export interface LoadPoint { timestamp: number; load: number; cumulative: number }

/**
 * Load at each reading that has both values, and the running total in tonnes by the trapezoidal rule.
 * Nothing is added across a gap longer than `maxGap` ms, because nobody knows what passed in it.
 */
export function loadSeries(readings: Array<Pick<TelemetryReading, 'timestamp' | 'sedimentConcentration' | 'discharge'>>, maxGap = Infinity): LoadPoint[] {
  const out: LoadPoint[] = [];
  for (const r of readings) {
    const load = sedimentLoad(r.sedimentConcentration, r.discharge), p = out[out.length - 1];
    if (!Number.isFinite(load)) continue;
    const dt = p ? r.timestamp - p.timestamp : 0;
    out.push({ timestamp: r.timestamp, load, cumulative: !p ? 0 : p.cumulative + (dt <= maxGap ? (((p.load + load) / 2) * (dt / 1000)) / 1000 : 0) });
  }
  return out;
}
/** Time that a total covers, leaving out gaps longer than `maxGap`. */
export const coveredTime = (points: LoadPoint[], maxGap = Infinity) => points.slice(1).reduce((t, p, i) => { const dt = p.timestamp - points[i].timestamp; return dt <= maxGap ? t + dt : t; }, 0);
