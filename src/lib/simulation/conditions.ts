/**
 * Operating conditions for the simulated feed. Each adds fixed amounts to the
 * baseline so that limits, events and displays can be exercised. The amounts are
 * chosen to cross the demonstration limits. They model no real event.
 */
import type { TelemetryReading } from '@/types/telemetry';

type Variable = 'waterLevel' | 'lad' | 'discharge' | 'turbidity' | 'sedimentConcentration' | 'rainfall' | 'flowVelocity';
type Change = Partial<Record<Variable, number>>;

export const CONDITIONS = {
  baseline: { label: 'Baseline', detail: 'No change', change: {} },
  high: { label: 'High flow', detail: 'Water, discharge, velocity and rain rise past their limits', change: { waterLevel: 6.4, lad: 3.1, discharge: 2150, turbidity: 160, sedimentConcentration: 250, rainfall: 58, flowVelocity: 2.7 } },
  low: { label: 'Low water', detail: 'Depth falls below the warning limit', change: { waterLevel: -1.9, lad: -1.5, discharge: -900, flowVelocity: -0.4 } },
  sediment: { label: 'Sediment pulse', detail: 'Turbidity and concentration rise past their limits', change: { turbidity: 230, sedimentConcentration: 470 } },
} as const satisfies Record<string, { label: string; detail: string; change: Change }>;

export type ConditionId = keyof typeof CONDITIONS;
export const isCondition = (x: unknown): x is ConditionId => typeof x === 'string' && Object.hasOwn(CONDITIONS, x);

export const RAMP_MS = 30_000;
export interface ConditionState { from: Change; to: ConditionId; at: number }
export const BASELINE: ConditionState = { from: {}, to: 'baseline', at: 0 };

const FLOORS: Record<Variable, number> = { waterLevel: 0, lad: 0.5, discharge: 100, turbidity: 0, sedimentConcentration: 0, rainfall: 0, flowVelocity: 0 };
const VARIABLES = Object.keys(FLOORS) as Variable[];

/** The change in force at a time: a straight ramp from the previous state over 30 s. */
export function changeAt(c: ConditionState, time: number): Change {
  const t = Math.min(1, Math.max(0, (time - c.at) / RAMP_MS));
  const to: Change = CONDITIONS[c.to].change;
  return Object.fromEntries(VARIABLES.map((v) => [v, (c.from[v] ?? 0) * (1 - t) + (to[v] ?? 0) * t]));
}

/** Starts from whatever is in force now, so changing twice in quick succession never jumps. */
export function switchCondition(current: ConditionState, to: ConditionId, now: number): ConditionState {
  return { from: changeAt(current, now), to, at: now };
}

export function applyCondition(r: TelemetryReading, c: ConditionState): TelemetryReading {
  if (r.timestamp < c.at) return r;
  const change = changeAt(c, r.timestamp);
  const out = { ...r };
  for (const v of VARIABLES) out[v] = Math.max(FLOORS[v], r[v] + (change[v] ?? 0));
  return out;
}
