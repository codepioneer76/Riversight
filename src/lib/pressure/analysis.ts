/** Pulses and limit crossings in a series of pressure or head. Arithmetic on the series only: no pipe, wave or pump model. */
export interface PressurePoint { t: number; v: number }
export interface PressureLimit { name: string; value: number }

/** A run of readings above the baseline. `start` and `end` are the readings around it, or the ends of the series. */
export interface Pulse { start: number; end: number; peakAt: number; peak: number; readings: number; /** Largest change between neighbouring readings, per unit of time. */ steepestRise: number; steepestFall: number; /** It touches an end of the series or a gap, so part of it was not seen. */ cut: boolean }
export function findPulses(points: PressurePoint[], baseline: number, maxGap = Infinity): Pulse[] {
  const out: Pulse[] = [];
  let first = -1;
  const close = (last: number, cut: boolean) => {
    const before = first > 0 && points[first].t - points[first - 1].t <= maxGap, from = before ? first - 1 : first, to = cut ? last : last + 1;
    let peak = first, rise = 0, fall = 0;
    for (let i = first; i <= last; i++) if (points[i].v > points[peak].v) peak = i;
    for (let i = from + 1; i <= to; i++) { const rate = (points[i].v - points[i - 1].v) / (points[i].t - points[i - 1].t); rise = Math.max(rise, rate); fall = Math.max(fall, -rate); }
    out.push({ start: points[from].t, end: points[to].t, peakAt: points[peak].t, peak: points[peak].v, readings: last - first + 1, steepestRise: rise, steepestFall: fall, cut: cut || !before });
    first = -1;
  };
  points.forEach((p, i) => {
    if (first >= 0 && p.t - points[i - 1].t > maxGap) close(i - 1, true);
    if (p.v > baseline) { if (first < 0) first = i; } else if (first >= 0) close(i - 1, false);
  });
  if (first >= 0) close(points.length - 1, true);
  return out;
}

export interface Crossing { t: number; v: number; limit: PressureLimit; direction: 'reached' | 'left' }
/** Every place where the series reaches or leaves a limit. A limit counts as reached when the value equals it. */
export function findCrossings(points: PressurePoint[], limits: PressureLimit[]): Crossing[] {
  const sorted = limits.toSorted((a, b) => a.value - b.value), out: Crossing[] = [];
  for (let i = 1; i < points.length; i++) for (const limit of sorted) {
    const [a, b] = [points[i - 1].v >= limit.value, points[i].v >= limit.value];
    if (a !== b) out.push({ t: points[i].t, v: points[i].v, limit, direction: b ? 'reached' : 'left' });
  }
  return out;
}
/** The highest limit that a value reaches. */
export const limitOf = (v: number, limits: PressureLimit[]): PressureLimit | null => limits.filter((l) => v >= l.value).reduce<PressureLimit | null>((a, l) => (!a || l.value > a.value ? l : a), null);

/** Mean of each value and up to `count` − 1 before it. Never uses later values. */
export function trailingMean(points: PressurePoint[], count: number): number[] {
  let sum = 0;
  return points.map((p, i) => { sum += p.v; if (i >= count) sum -= points[i - count].v; return sum / Math.min(i + 1, count); });
}
