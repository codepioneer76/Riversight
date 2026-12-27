import type { ThresholdMetric } from '@/config/demoThresholds';
import { NATURES, type Nature } from '@/lib/datasets/dataset';
import { SENSOR_METRICS } from '@/lib/constants';
import { METRIC_UNITS } from '@/lib/series/metricUnits';

/** What the device says about itself. Every part may be missing: a device decides what it can report. */
export interface Health { clock: number | null; batteryVolts: number | null; batteryPercent: number | null; signalDbm: number | null; temperatureC: number | null; note: string }
/** Readings that passed every check, ready to be stored. */
export interface Submission { station: string; source: string; nature: Nature; units: Map<ThresholdMetric, string>; readings: Array<{ metric: ThresholdMetric; time: number; value: number }>; health: Health | null }
export interface Problem { at: string; message: string }

export const SUBMISSION_LIMITS = { readings: 5000, source: 300, problems: 20, /** A clock may be a little fast. */ ahead: 5 * 60_000 } as const;
export const STATION_CODE = /^[A-Z0-9][A-Z0-9-]{1,15}$/;
const WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:?\d{2})$/;
const EARLIEST = Date.UTC(1800, 0, 1);
const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;

/** Milliseconds since 1970, from a text with a time zone or from such a number. */
export function readTime(x: unknown): number | null {
  if (typeof x === 'number') return Number.isInteger(x) && x > 1e11 && x < 1e14 ? x : null;
  if (typeof x !== 'string' || !WITH_ZONE.test(x)) return null;
  const t = Date.parse(x), day = x.slice(0, 10);
  // Date.parse turns 31 February into March.
  return Number.isNaN(t) || new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day ? null : t;
}

/** Limits that only a fault of the device can break. They judge nothing: which voltage is low depends on the battery. */
const HEALTH_RANGE = { batteryVolts: [0, 1000], batteryPercent: [0, 100], signalDbm: [-200, 50], temperatureC: [-100, 150] } as const;
function readHealth(x: unknown, bad: (at: string, message: string) => void): Health | null {
  if (x === undefined) return null;
  const h = rec(x), out: Health = { clock: null, batteryVolts: null, batteryPercent: null, signalDbm: null, temperatureC: null, note: '' };
  if (typeof x !== 'object' || x === null || Array.isArray(x)) { bad('health', 'health must be an object, such as { "clock": "2026-07-01T06:00:00+05:30", "batteryVolts": 12.4 }.'); return null; }
  for (const k of Object.keys(h)) if (!Object.hasOwn(out, k)) bad(`health.${k}`, `Not known. Use any of: ${Object.keys(out).join(', ')}.`);
  for (const [k, [low, high]] of Object.entries(HEALTH_RANGE) as Array<[keyof typeof HEALTH_RANGE, readonly [number, number]]>) {
    const v = h[k];
    if (v === undefined) continue;
    if (typeof v !== 'number' || !(v >= low && v <= high)) bad(`health.${k}`, `Must be a number from ${low} to ${high}.`); else out[k] = v;
  }
  if (h.clock !== undefined) { out.clock = readTime(h.clock); if (out.clock === null) bad('health.clock', 'Must look like 2026-07-01T06:00:00+05:30, with its time zone, or be milliseconds since 1970.'); }
  if (h.note !== undefined) { if (typeof h.note !== 'string' || h.note.length > 300) bad('health.note', 'Must be a text of up to 300 characters.'); else out.note = h.note; }
  if (Object.keys(h).length === 0) bad('health', 'It is empty. Leave it out, or report something.');
  return out;
}

/**
 * Checks everything a logger or script sends. One fault refuses the whole submission, so a sender can
 * correct it and send again without wondering what was kept.
 */
export function readSubmission(x: unknown, now: number): { ok: true; submission: Submission } | { ok: false; problems: Problem[] } {
  const b = rec(x), problems: Problem[] = [], bad = (at: string, message: string) => { if (problems.length < SUBMISSION_LIMITS.problems) problems.push({ at, message }); };
  const station = typeof b.station === 'string' ? b.station : '', source = typeof b.source === 'string' ? b.source.trim() : '', nature = typeof b.nature === 'string' && Object.hasOwn(NATURES, b.nature) ? (b.nature as Nature) : null;
  if (!STATION_CODE.test(station)) bad('station', 'Give the station code: 2 to 16 capital letters, digits or hyphens.');
  if (!source || source.length > SUBMISSION_LIMITS.source) bad('source', `Say what sent the readings, in up to ${SUBMISSION_LIMITS.source} characters.`);
  if (!nature) bad('nature', `Say what the readings are: ${Object.keys(NATURES).join(', ')}.`);
  const units = new Map<ThresholdMetric, string>(), readings: Submission['readings'] = [], seen = new Map<string, number>();
  const health = readHealth(b.health, bad);
  // A device with nothing measured may still say that it is alive.
  if (!Array.isArray(b.readings) || (b.readings.length === 0 && !health) || b.readings.length > SUBMISSION_LIMITS.readings) bad('readings', `Send a list of 1 to ${SUBMISSION_LIMITS.readings} readings.`);
  else b.readings.forEach((r, i) => {
    const at = `readings[${i}]`, o = rec(r), metric = SENSOR_METRICS.find((m) => m.key === o.metric)?.key, time = readTime(o.time);
    if (!metric) return bad(at, `metric must be one of: ${SENSOR_METRICS.map((m) => m.key).join(', ')}.`);
    if (typeof o.unit !== 'string' || !Object.hasOwn(METRIC_UNITS[metric], o.unit)) return bad(at, `unit of ${metric} must be one of: ${Object.keys(METRIC_UNITS[metric]).join(', ')}.`);
    if (time === null) return bad(at, 'time must look like 2026-07-01T06:00:00+05:30, with its time zone, or be milliseconds since 1970.');
    if (time > now + SUBMISSION_LIMITS.ahead) return bad(at, 'time lies in the future. Check the clock and the time zone of the sender.');
    if (time < EARLIEST) return bad(at, 'time is before the year 1800.');
    if (typeof o.value !== 'number' || !Number.isFinite(o.value)) return bad(at, 'value must be a number. Leave a missing reading out.');
    const unit = units.get(metric);
    if (unit === undefined) units.set(metric, o.unit); else if (unit !== o.unit) return bad(at, `${metric} is given in two units.`);
    const key = `${metric}/${time}`, before = seen.get(key);
    if (before !== undefined && before !== o.value) return bad(at, `Two different values of ${metric} have the same time.`);
    if (before === undefined) { seen.set(key, o.value); readings.push({ metric, time, value: o.value }); }
  });
  return problems.length ? { ok: false, problems } : { ok: true, submission: { station, source, nature: nature!, units, readings, health } };
}
