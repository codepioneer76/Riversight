import type { TelemetryReading } from '@/types/telemetry';

/** Suspended load in kg/s. mg/L equals g/m³, so C (mg/L) × Q (m³/s) is g/s. */
export function sedimentLoad(concentration: number, discharge: number): number {
  return (concentration * discharge) / 1000;
}
export const toTonnesPerDay = (kgPerSecond: number) => (kgPerSecond * 86_400) / 1000;

export interface LoadPoint { timestamp: number; load: number; cumulative: number }

/** Load at each reading and the running total in tonnes, by the trapezoidal rule. */
export function loadSeries(readings: Array<Pick<TelemetryReading, 'timestamp' | 'sedimentConcentration' | 'discharge'>>): LoadPoint[] {
  let total = 0;
  return readings.map((r, i) => {
    const load = sedimentLoad(r.sedimentConcentration, r.discharge);
    if (i > 0) {
      const p = readings[i - 1];
      total += ((sedimentLoad(p.sedimentConcentration, p.discharge) + load) / 2) * ((r.timestamp - p.timestamp) / 1000) / 1000;
    }
    return { timestamp: r.timestamp, load, cumulative: total };
  });
}
