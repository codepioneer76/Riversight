import type { Unit } from '@/lib/river-training';

/** Display only: calculations and exports keep full precision. */
export function showNumber(n: number): string {
  return n === 0 ? '0' : Math.abs(n) >= 1e6 || Math.abs(n) < 1e-3 ? n.toExponential(3) : String(Number(n.toPrecision(7)));
}

export function showQuantity(value: number, unit: Unit): string {
  return unit === '1' ? showNumber(value) : `${showNumber(value)} ${unit}`;
}
