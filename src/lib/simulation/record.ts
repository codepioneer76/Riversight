/**
 * SYNTHETIC 90-day record. No value is an observation and no day is a real date.
 *
 * Every number is a pure function of station, hour and shape, so results are
 * reproducible. The curves are drawn: flood waves, a sediment wave that arrives a
 * little earlier, a dry spell and some noise. They are not a hydraulic model, and
 * the constants were chosen only so that the demonstration limits are crossed.
 */
import { generateTelemetryReading } from '@/data/mockTelemetry';
import { seededInRange } from '@/lib/simulation/seededRandom';
import type { TelemetryReading } from '@/types/telemetry';

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
export const RECORD_DAYS = 90;
export const RECORD_END = RECORD_DAYS * DAY;

/** Record times count from the start of the record, so they can never pass for real dates. */
export const isRecordTime = (t: number) => t >= 0 && t <= RECORD_END;

/** What a scenario may change. 1 and 0 leave the record as drawn. */
export interface RecordShape { flood: number; sediment: number; lowWater: number; delay: number }
export const AS_DRAWN: RecordShape = { flood: 1, sediment: 1, lowWater: 1, delay: 0 };
export const SHAPE_FIELDS = {
  flood: { label: 'Flood size', unit: '×', min: 0, max: 2, step: 0.05 },
  sediment: { label: 'Sediment supply', unit: '×', min: 0, max: 2, step: 0.05 },
  lowWater: { label: 'Dry spell depth', unit: '×', min: 0, max: 2, step: 0.05 },
  delay: { label: 'Flood arrival, later by', unit: 'h', min: -72, max: 72, step: 1 },
} as const satisfies Record<keyof RecordShape, { label: string; unit: string; min: number; max: number; step: number }>;

/** Peak day, height and days from start to peak. */
const FLOODS = [{ day: 14, size: 0.55, rise: 2.6 }, { day: 37, size: 1, rise: 3 }, { day: 44, size: 0.62, rise: 2.4 }] as const;
const SEDIMENT_ONLY = { day: 63, size: 0.95, rise: 1.8 } as const;
export const DRY_SPELL = { day: 80, half: 8 } as const;
export const FLOOD_PEAK_DAY = 37;

/** Hours each station follows the first one. Drawn, not calculated from any wave speed. */
export const STATION_LAG: Record<string, number> = { 'STN-006': -16, 'STN-005': 0, 'STN-002': 8, 'STN-003': 10, 'STN-001': 12, 'STN-004': 14 };

/** Deliberate instrument faults, so that the data checks have something to find. */
export const PLANTED_FAULTS = [
  { stationId: 'STN-003', metric: 'turbidity', kind: 'stuck', from: 52 * 24, to: 54 * 24 + 12 },
  { stationId: 'STN-002', metric: 'discharge', kind: 'spike', from: 500, to: 501, add: 900 },
  { stationId: 'STN-002', metric: 'discharge', kind: 'spike', from: 1210, to: 1211, add: 1100 },
  { stationId: 'STN-002', metric: 'discharge', kind: 'spike', from: 1655, to: 1656, add: 800 },
] as const;

const wave = (day: number, w: { day: number; size: number; rise: number }) => {
  const x = (day - (w.day - w.rise)) / w.rise;
  return x <= 0 ? 0 : w.size * (x * Math.exp(1 - x)) ** 2;
};
const bump = (day: number, c: number, half: number) => (Math.abs(day - c) >= half ? 0 : Math.cos(((day - c) / half) * (Math.PI / 2)) ** 2);

function reading(stationId: string, hour: number, s: RecordShape): TelemetryReading {
  const base = generateTelemetryReading(stationId, 0);
  const lag = (STATION_LAG[stationId] ?? 0) / 24;
  const day = hour / 24 - lag;
  const flood = s.flood * FLOODS.reduce((t, w) => t + wave(day - s.delay / 24, w), 0);
  const early = s.flood * FLOODS.reduce((t, w) => t + wave(day - s.delay / 24 + 0.6, w), 0);
  const low = s.lowWater * bump(day, DRY_SPELL.day, DRY_SPELL.half);
  const silt = s.sediment * (0.62 * early + wave(day, SEDIMENT_ONLY));
  const storm = s.flood * FLOODS.reduce((t, w) => t + w.size * bump(day - s.delay / 24, w.day - 2, 1.5), 0);
  // Slow and fast wobble, a few percent of each measure.
  const n = (k: string) => 0.6 * seededInRange(`r:${stationId}:${k}:${hour}`, -1, 1) + 0.4 * Math.sin(hour / 9 + seededInRange(`p:${stationId}:${k}`, 0, 6));
  const offset = (k: string, a: number) => seededInRange(`o:${stationId}:${k}`, -a, a);
  const rain = seededInRange(`rain:${stationId}:${hour}`, 0, 1);
  return {
    ...base,
    id: `${stationId}-h${hour}`,
    timestamp: hour * HOUR,
    waterLevel: Math.max(0, 5.2 + offset('waterLevel', 0.4) + 7 * flood ** 0.8 - 1.8 * low + 0.08 * n('waterLevel')),
    lad: Math.max(0.3, 3.5 + offset('lad', 0.25) + 3 * flood ** 0.8 - 2.1 * low + 0.06 * n('lad')),
    discharge: Math.max(100, 1800 + offset('discharge', 150) + 2450 * flood - 1000 * low + 35 * n('discharge')),
    turbidity: Math.max(0, 120 + offset('turbidity', 20) + 290 * silt + 8 * n('turbidity')),
    sedimentConcentration: Math.max(0, 350 + offset('sediment', 40) + 520 * silt + 18 * n('sediment')),
    rainfall: rain < 0.55 * storm ? 12 + 70 * storm * seededInRange(`mm:${stationId}:${hour}`, 0.3, 1) : rain > 0.985 ? 6 * rain : 0,
    flowVelocity: Math.max(0, 1.2 + offset('velocity', 0.15) + 2.85 * flood ** 0.6 - 0.5 * low + 0.05 * n('velocity')),
    temperature: base.temperature + 1.4 * Math.sin((hour / 24) * 2 * Math.PI),
  };
}

const cache = new Map<string, TelemetryReading[]>();

/** Hourly readings for the whole record, oldest first. Index equals hour. */
export function recordFor(stationId: string, shape: RecordShape = AS_DRAWN): TelemetryReading[] {
  const key = `${stationId}|${shape.flood}|${shape.sediment}|${shape.lowWater}|${shape.delay}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const out = Array.from({ length: RECORD_DAYS * 24 + 1 }, (_, h) => reading(stationId, h, shape));
  for (const f of PLANTED_FAULTS) {
    if (f.stationId !== stationId) continue;
    for (let h = f.from; h < f.to; h++) out[h] = { ...out[h], [f.metric]: f.kind === 'stuck' ? out[f.from][f.metric] : out[h][f.metric] + f.add };
  }
  if (cache.size > 40) cache.delete(cache.keys().next().value!);
  cache.set(key, out);
  return out;
}

/** Every k-th item, always keeping the last, so that charts stay light. Statistics must use the full series. */
export function thin<T>(rows: T[], most = 400): T[] {
  const k = Math.ceil(rows.length / most);
  return k <= 1 ? rows : rows.filter((_, i) => i % k === 0 || i === rows.length - 1);
}

/** Whole days for the axis of a chart, about six of them. */
export function dayTicks(from: number, to: number): number[] {
  const days = (to - from) / DAY, step = [1, 2, 3, 5, 10, 15].find((d) => days / d <= 7) ?? 30;
  const first = Math.ceil(from / DAY / step) * step;
  return Array.from({ length: Math.max(0, Math.floor((to / DAY - first) / step + 1e-9) + 1) }, (_, i) => (first + i * step) * DAY);
}
export const dayLabel = (t: number) => `Day ${Math.round(t / DAY)}`;
