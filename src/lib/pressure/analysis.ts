import type { PressurePoint } from '@/data/mockPressure';

/** Limits in metres of head, carried over from the original sketch-based series. No cited source. */
export const PRESSURE_LIMITS = { baseline: 7, warning: 20, high: 50, alarm: 80 } as const;

export type PressureBand = 'normal' | 'warning' | 'high' | 'alarm';

export function pressureBand(head: number): PressureBand {
  if (head >= PRESSURE_LIMITS.alarm) return 'alarm';
  if (head >= PRESSURE_LIMITS.high) return 'high';
  return head >= PRESSURE_LIMITS.warning ? 'warning' : 'normal';
}

export interface PressureEvent {
  step: number;
  head: number;
  kind: 'rise' | 'fall' | 'peak' | 'zero';
  band: PressureBand;
  text: string;
}

export interface Pulse { start: number; end: number; peakStep: number; peakHead: number }

/** A pulse is a run of steps with head above zero. `start` and `end` are the zero steps around it. */
export function findPulses(series: PressurePoint[]): Pulse[] {
  const pulses: Pulse[] = [];
  let start = -1;
  series.forEach((p, i) => {
    if (p.pressure > 0 && start < 0) start = Math.max(0, i - 1);
    const ended = start >= 0 && p.pressure === 0 && i > start;
    if (ended || (start >= 0 && i === series.length - 1)) {
      let peak = start;
      for (let j = start; j <= i; j++) if (series[j].pressure > series[peak].pressure) peak = j;
      pulses.push({ start: series[start].t, end: p.t, peakStep: series[peak].t, peakHead: series[peak].pressure });
      start = -1;
    }
  });
  return pulses;
}

const CROSSINGS = [
  { limit: PRESSURE_LIMITS.warning, name: 'warning', below: 'normal' },
  { limit: PRESSURE_LIMITS.high, name: 'high', below: 'warning' },
  { limit: PRESSURE_LIMITS.alarm, name: 'alarm', below: 'high' },
] as const;

/** Every event is found in the series, so times and values cannot drift from the data. */
export function findEvents(series: PressurePoint[]): PressureEvent[] {
  const events: PressureEvent[] = [];
  for (let i = 1; i < series.length; i++) {
    const [a, b] = [series[i - 1].pressure, series[i].pressure];
    for (const c of CROSSINGS) {
      if (a < c.limit && b >= c.limit) events.push({ step: series[i].t, head: b, kind: 'rise', band: c.name, text: `Rose to the ${c.name} limit of ${c.limit} m or more` });
      if (a >= c.limit && b < c.limit) events.push({ step: series[i].t, head: b, kind: 'fall', band: c.below, text: `Fell below the ${c.name} limit of ${c.limit} m` });
    }
    if (a > 0 && b === 0) events.push({ step: series[i].t, head: 0, kind: 'zero', band: 'normal', text: 'Returned to zero head' });
  }
  for (const p of findPulses(series)) {
    events.push({ step: p.peakStep, head: p.peakHead, kind: 'peak', band: pressureBand(p.peakHead), text: `Pulse peak of ${p.peakHead.toFixed(1)} m` });
  }
  return events.sort((x, y) => x.step - y.step);
}

/** Mean of the current value and up to `window - 1` earlier ones. Never uses later values. */
export function trailingMean(series: PressurePoint[], index: number, window: number): number {
  const part = series.slice(Math.max(0, index - window + 1), index + 1);
  return part.reduce((s, p) => s + p.pressure, 0) / part.length;
}
