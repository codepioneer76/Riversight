/**
 * SIMULATED telemetry. No value is an observation.
 *
 * A reading is a pure function of station and time, so the API and the interface
 * agree and results are reproducible. Variables are generated independently and
 * do NOT satisfy continuity (discharge = area × velocity).
 */
import type { TelemetryReading, TimeSeriesPoint } from '@/types/telemetry';
import { seededInRange } from '@/lib/simulation/seededRandom';
import { TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';

type Variable = keyof Omit<TelemetryReading, 'id' | 'stationId' | 'timestamp'>;

interface VariableModel {
  base: number;
  noise: number;
  offset: [number, number];
  /** Amplitude of the slow sine term, in the variable's own unit. */
  wave: number;
  min: number;
  max?: number;
}

export const SIMULATION_MODEL: Record<Variable, VariableModel> = {
  waterLevel: { base: 5.2, noise: 0.3, offset: [-0.5, 0.5], wave: 0.15, min: 0 },
  lad: { base: 3.5, noise: 0.2, offset: [-0.3, 0.3], wave: -0.06, min: 0.5 },
  discharge: { base: 1800, noise: 150, offset: [-200, 200], wave: 30, min: 100 },
  turbidity: { base: 120, noise: 30, offset: [-20, 40], wave: 0, min: 0 },
  sedimentConcentration: { base: 350, noise: 80, offset: [-50, 100], wave: 0, min: 0 },
  rainfall: { base: 2.5, noise: 5, offset: [-2, 5], wave: 0, min: 0 },
  flowVelocity: { base: 1.2, noise: 0.15, offset: [-0.2, 0.2], wave: 0, min: 0 },
  temperature: { base: 24.5, noise: 0.5, offset: [-1, 1], wave: 0, min: -5 },
  dissolvedOxygen: { base: 7.2, noise: 0.3, offset: [-0.5, 0.5], wave: 0, min: 0 },
  ph: { base: 7.8, noise: 0.1, offset: [-0.2, 0.2], wave: 0, min: 6, max: 9 },
};

function simulate(variable: Variable, stationId: string, timestamp: number): number {
  const m = SIMULATION_MODEL[variable];
  const step = Math.floor(timestamp / TELEMETRY_UPDATE_INTERVAL);
  const value =
    m.base +
    seededInRange(`offset:${stationId}:${variable}`, m.offset[0], m.offset[1]) +
    seededInRange(`noise:${stationId}:${variable}:${step}`, -m.noise, m.noise) +
    Math.sin(timestamp / 60000) * m.wave;
  return Math.min(m.max ?? Infinity, Math.max(m.min, value));
}

export function generateTelemetryReading(stationId: string, timestamp: number = Date.now()): TelemetryReading {
  const at = Math.floor(timestamp / TELEMETRY_UPDATE_INTERVAL) * TELEMETRY_UPDATE_INTERVAL;
  const v = (name: Variable) => simulate(name, stationId, at);
  return {
    id: `${stationId}-${at}`,
    stationId,
    timestamp: at,
    waterLevel: v('waterLevel'),
    lad: v('lad'),
    discharge: v('discharge'),
    turbidity: v('turbidity'),
    sedimentConcentration: v('sedimentConcentration'),
    rainfall: v('rainfall'),
    flowVelocity: v('flowVelocity'),
    temperature: v('temperature'),
    dissolvedOxygen: v('dissolvedOxygen'),
    ph: v('ph'),
  };
}

/** Readings ending at `endTime`, oldest first, evenly spaced. */
export function generateHistoricalData(
  stationId: string,
  points: number = 30,
  intervalMs: number = TELEMETRY_UPDATE_INTERVAL,
  endTime: number = Date.now(),
): TelemetryReading[] {
  return Array.from({ length: points }, (_, i) =>
    generateTelemetryReading(stationId, endTime - (points - 1 - i) * intervalMs));
}

export function generateTimeSeriesData(
  seriesId: string,
  baseValue: number,
  variation: number,
  points: number,
  intervalMs: number,
  endTime: number,
): TimeSeriesPoint[] {
  const end = Math.floor(endTime / intervalMs);
  return Array.from({ length: points }, (_, i) => {
    const step = end - (points - 1 - i);
    const noise = seededInRange(`${seriesId}:${step}`, -variation, variation);
    return {
      timestamp: step * intervalMs,
      value: Math.max(0, baseValue + noise + Math.sin(step / 5) * variation * 0.5),
    };
  });
}

/**
 * Demonstration index carried over from the original project: the mean of five
 * sub-scores. The scaling constants have no cited source, so this is not a
 * recognised water-quality or river-health index.
 */
export function calculateDemoRiverIndex(r: TelemetryReading): number {
  const cap = (n: number) => Math.min(100, Math.max(0, n));
  const scores = [
    cap((r.lad / 4) * 100),
    cap(100 - r.turbidity / 5),
    cap(100 - r.sedimentConcentration / 10),
    cap((r.dissolvedOxygen / 8) * 100),
    r.ph >= 6.5 && r.ph <= 8.5 ? 90 : 50,
  ];
  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
}
