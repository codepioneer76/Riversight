import { SHAPE_FIELDS, type RecordShape } from '@/lib/simulation/record';

export interface Effect { field: keyof RecordShape; low: { value: number; result: number }; high: { value: number; result: number } }
/** Lowers and raises each setting by a share of its range, within its limits, and returns the largest effect first. */
export function oneAtATime(shape: RecordShape, share: number, result: (s: RecordShape) => number): Effect[] {
  const now = result(shape);
  return (Object.keys(SHAPE_FIELDS) as Array<keyof RecordShape>).map((field): Effect => {
    const f = SHAPE_FIELDS[field], d = share * (f.max - f.min), at = (v: number) => { const value = Math.min(f.max, Math.max(f.min, Number((Math.round(v / f.step) * f.step).toFixed(6)))); return { value, result: value === shape[field] ? now : result({ ...shape, [field]: value }) }; };
    return { field, low: at(shape[field] - d), high: at(shape[field] + d) };
  }).sort((a, b) => Math.max(Math.abs(b.low.result - now), Math.abs(b.high.result - now)) - Math.max(Math.abs(a.low.result - now), Math.abs(a.high.result - now)));
}
