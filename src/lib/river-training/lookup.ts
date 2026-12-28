/**
 * Values read from a printed table or a digitised chart. Between two printed points the value is interpolated
 * on a straight line (in logarithms on an axis marked logarithmic). Outside the printed points there is no
 * value: nothing is ever extrapolated.
 */
import type { SourceReference } from './types';
import type { Unit } from './units';

export interface Axis { name: string; unit: Unit; log: boolean }
export interface LookupPoint { z: number | null; x: number; y: number }
export interface LookupTable {
  id: string;
  name: string;
  source: SourceReference;
  kind: 'table' | 'chart';
  x: Axis;
  /** Second entry, for a table with two entries or a chart with a family of curves. */
  z: Axis | null;
  y: Axis;
  points: readonly LookupPoint[];
  /** How far a reading from the chart may be off, in words. Required for a chart. */
  uncertainty: string;
}
export interface Lookup { table: string; name: string; kind: LookupTable['kind']; locator: string; x: number; z: number | null; y: number }

export class LookupError extends Error {}
interface Curve { z: number | null; x: number[]; y: number[] }
const fwd = (v: number, a: Axis) => (a.log ? Math.log(v) : v), back = (v: number, a: Axis) => (a.log ? Math.exp(v) : v);

/** What is wrong with a table, or an empty list. */
export function checkTable(t: LookupTable): string[] {
  const out: string[] = [], curves = Map.groupBy(t.points, (p) => p.z);
  for (const [axis, key] of [[t.x, 'x'], [t.y, 'y'], ...(t.z ? [[t.z, 'z']] : [])] as Array<[Axis, 'x' | 'y' | 'z']>) if (axis.log && t.points.some((p) => !(p[key]! > 0))) out.push(`${axis.name || key} is on a logarithmic scale, so every value must be above zero.`);
  if (t.z && curves.size < 2) out.push('A table with two entries needs at least two curves.');
  for (const [z, l] of curves) {
    const where = z === null ? '' : `Curve ${z}: `;
    if (l.length < 2) out.push(`${where || 'It '}needs at least two points.`.replace(/^It {2}/, 'It '));
    if (new Set(l.map((p) => p.x)).size !== l.length) out.push(`${where}two points have the same ${t.x.name || 'x'}.`.replace(/^t/, 'T'));
  }
  if (t.kind === 'chart' && !t.uncertainty.trim()) out.push('Say how far a reading from this chart may be off.');
  return out;
}

/** Prepares a table once, so that a lookup inside an iteration is quick. */
export function makeLookup(t: LookupTable): (x: number, z?: number) => number {
  const curves: Curve[] = [...Map.groupBy(t.points, (p) => p.z)].map(([z, l]) => { const s = l.toSorted((a, b) => a.x - b.x); return { z, x: s.map((p) => p.x), y: s.map((p) => p.y) }; }).sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
  const near = (v: number) => Number(v.toPrecision(6));
  const outside = (what: string, v: number, lo: number, hi: number) => new LookupError(`${t.name}: ${what} = ${near(v)} is outside the printed range, ${near(lo)} to ${near(hi)}. Values are never extrapolated.`);
  const between = (v: number, a: number, b: number, ya: number, yb: number, from: Axis) => { if (a === b) return ya; const k = (fwd(v, from) - fwd(a, from)) / (fwd(b, from) - fwd(a, from)); return back(fwd(ya, t.y) + k * (fwd(yb, t.y) - fwd(ya, t.y)), t.y); };
  /** Index of the point at or before v. A value that is off the end by rounding alone counts as the end. */
  const place = (list: number[], v: number): { i: number; v: number } | null => {
    const lo = list[0], hi = list[list.length - 1], slack = 1e-12 * Math.max(Math.abs(lo), Math.abs(hi));
    if (!Number.isFinite(v) || v < lo - slack || v > hi + slack) return null;
    const c = Math.min(hi, Math.max(lo, v));
    let i = 0;
    while (i < list.length - 2 && list[i + 1] <= c) i++;
    return { i, v: c };
  };
  const along = (c: Curve, x: number) => {
    const p = place(c.x, x);
    if (!p) throw outside(c.z === null ? t.x.name : `${t.x.name} on the curve ${t.z!.name} = ${near(c.z)}`, x, c.x[0], c.x[c.x.length - 1]);
    return p.v === c.x[p.i] ? c.y[p.i] : p.v === c.x[p.i + 1] ? c.y[p.i + 1] : between(p.v, c.x[p.i], c.x[p.i + 1], c.y[p.i], c.y[p.i + 1], t.x);
  };
  if (!t.z) return (x) => along(curves[0], x);
  const zs = curves.map((c) => c.z!);
  return (x, z = NaN) => {
    const p = place(zs, z);
    if (!p) throw outside(t.z!.name, z, zs[0], zs[zs.length - 1]);
    if (p.v === zs[p.i]) return along(curves[p.i], x);
    if (p.v === zs[p.i + 1]) return along(curves[p.i + 1], x);
    return between(p.v, zs[p.i], zs[p.i + 1], along(curves[p.i], x), along(curves[p.i + 1], x), t.z!);
  };
}

/* ---------- reading a printed chart ---------- */

export interface Pixel { x: number; y: number }
/** Two marked places on an axis of the picture, and the values printed there. */
export interface AxisMarks { a: Pixel; b: Pixel; va: number; vb: number; log: boolean }

/**
 * Turns places on a picture of a chart into chart values. The axes may be tilted or not quite square,
 * as in a scan: each place is split along the two marked axis directions.
 */
export function calibrate(X: AxisMarks, Y: AxisMarks): { ok: true; read: (p: Pixel) => { x: number; y: number }; perPixel: (p: Pixel) => { x: number; y: number } } | { ok: false; error: string } {
  const u = { x: X.b.x - X.a.x, y: X.b.y - X.a.y }, v = { x: Y.b.x - Y.a.x, y: Y.b.y - Y.a.y }, det = u.x * v.y - u.y * v.x;
  if (Math.hypot(u.x, u.y) < 5 || Math.hypot(v.x, v.y) < 5) return { ok: false, error: 'The two marks on an axis are too close together.' };
  if (Math.abs(det) < 0.3 * Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)) return { ok: false, error: 'The marked axes are almost parallel.' };
  for (const m of [X, Y]) {
    if (!Number.isFinite(m.va) || !Number.isFinite(m.vb) || m.va === m.vb) return { ok: false, error: 'Enter two different values for the marks on each axis.' };
    if (m.log && !(m.va > 0 && m.vb > 0)) return { ok: false, error: 'A logarithmic axis needs values above zero.' };
  }
  const at = (m: AxisMarks, k: number) => (m.log ? Math.exp(Math.log(m.va) + k * (Math.log(m.vb) - Math.log(m.va))) : m.va + k * (m.vb - m.va));
  const read = (p: Pixel) => {
    const [dx, dy] = [p.x - X.a.x, p.y - X.a.y], [ex, ey] = [p.x - Y.a.x, p.y - Y.a.y];
    return { x: at(X, (dx * v.y - dy * v.x) / det), y: at(Y, (u.x * ey - u.y * ex) / det) };
  };
  return { ok: true, read, perPixel: (p) => { const c = read(p), r = read({ x: p.x + 1, y: p.y }), d = read({ x: p.x, y: p.y + 1 }); return { x: Math.max(Math.abs(r.x - c.x), Math.abs(d.x - c.x)), y: Math.max(Math.abs(r.y - c.y), Math.abs(d.y - c.y)) }; } };
}
