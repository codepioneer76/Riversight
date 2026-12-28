/**
 * Buffers, overlays and surfaces. Buffers and surfaces are worked out in metres on a transverse Mercator plane whose
 * meridian runs through the middle of the data, where a distance of 100 km to the side is wrong by about 0.01%.
 */
import clipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { LngLat } from './geodesy';
import { boundsOf, sizeOf } from './layers';
import { fromMercator, toMercator } from './project';

export type Outcome = { ok: true; feature: GeoJSON.Feature<GeoJSON.MultiPolygon>; area: number } | { ok: false; error: string };
const TOO_WIDE = 'These shapes are more than 6° of longitude apart. Work on a smaller area.';
/** Corners used for a full circle. The rim lies inside the true circle by at most 0.12% of the radius. */
export const CIRCLE = 64;
export const ANALYSIS_LIMITS = { points: 5000, metres: 100_000, cells: 4000, least: 3 } as const;

const parts = (g: GeoJSON.Geometry): GeoJSON.Geometry[] => (g.type === 'GeometryCollection' ? g.geometries.flatMap(parts) : [g]);
/** The areas among some features, as one shape for clipping. */
export const areasOf = (features: readonly GeoJSON.Feature[]): MultiPolygon => features.flatMap((f) => parts(f.geometry)).flatMap((g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []) as unknown as MultiPolygon);
const closed = (m: MultiPolygon): GeoJSON.Position[][][] => m.map((p) => p.map((r) => r.map(([x, y]) => [Number(x.toFixed(9)), Number(y.toFixed(9))])));
function outcome(m: MultiPolygon, properties: Record<string, unknown>, empty: string): Outcome {
  if (m.length === 0) return { ok: false, error: empty };
  const geometry: GeoJSON.MultiPolygon = { type: 'MultiPolygon', coordinates: closed(m) }, area = sizeOf(geometry)!.value;
  return { ok: true, area, feature: { type: 'Feature', properties: { ...properties, area_m2: Math.round(area) }, geometry } };
}
const attempt = (work: () => Outcome): Outcome => { try { return work(); } catch { return { ok: false, error: 'The shapes could not be combined. Lines that touch almost exactly can cause this; simplify one of them.' }; } };

/** Everything within a distance of some points, lines or areas, as one shape. */
export function buffer(features: readonly GeoJSON.Feature[], metres: number): Outcome {
  if (!(metres > 0) || metres > ANALYSIS_LIMITS.metres) return { ok: false, error: 'Enter a distance above 0, up to 100 km.' };
  const geometries = features.flatMap((f) => parts(f.geometry));
  if (geometries.length === 0) return { ok: false, error: 'There is nothing to buffer.' };
  const [w, , e] = boundsOf([...features]), mid = (w + e) / 2;
  if (e - w > 6) return { ok: false, error: TOO_WIDE };
  const lines: LngLat[][] = geometries.flatMap((g): LngLat[][] => (g.type === 'Point' ? [[g.coordinates]] : g.type === 'MultiPoint' ? g.coordinates.map((p) => [p]) : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' || g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []) as LngLat[][]);
  if (lines.reduce((n, l) => n + l.length, 0) > ANALYSIS_LIMITS.points) return { ok: false, error: `These shapes have more than ${ANALYSIS_LIMITS.points.toLocaleString('en-IN')} points. Choose fewer features.` };
  return attempt(() => {
    const mm = (v: number) => Math.round(v * 1000) / 1000, plane = (p: LngLat) => toMercator(p, mid);
    /** The band around one side: two half circles joined by straight edges. */
    const band = ([x1, y1]: number[], [x2, y2]: number[]): Polygon => {
      const start = x1 === x2 && y1 === y2 ? 0 : Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2, half = CIRCLE / 2;
      const arc = (x: number, y: number, from: number) => Array.from({ length: half + 1 }, (_, i): [number, number] => { const a = from + (i * Math.PI) / half; return [mm(x + metres * Math.cos(a)), mm(y + metres * Math.sin(a))]; });
      const ring = [...arc(x2, y2, start), ...arc(x1, y1, start + Math.PI)];
      return [[...ring, ring[0]]];
    };
    let shapes: MultiPolygon[] = lines.flatMap((l) => { const p = l.map(plane); return p.length === 1 ? [[band(p[0], p[0])]] : p.slice(1).map((q, i) => [band(p[i], q)]); });
    const inside = areasOf(features).map((p) => p.map((r) => r.map((c) => plane(c as LngLat).map(mm) as [number, number])));
    if (inside.length) shapes.push(...inside.map((p): MultiPolygon => [p]));
    // Joined in groups of eight, because joining everything at once is slow for long lines.
    while (shapes.length > 1) shapes = Array.from({ length: Math.ceil(shapes.length / 8) }, (_, i) => { const [first, ...rest] = shapes.slice(i * 8, i * 8 + 8); return clipping.union(first, ...rest); });
    return outcome(shapes[0].map((p) => p.map((r) => r.map((q) => fromMercator(q, mid) as [number, number]))), { buffer_m: metres }, 'Nothing came out.');
  });
}

export const OVERLAYS = { both: 'Where both are', either: 'Where either is', first: 'In the first and not in the second' } as const;
export type Overlay = keyof typeof OVERLAYS;
/** Sides are straight in longitude and latitude, as GeoJSON defines them. */
export function overlay(a: readonly GeoJSON.Feature[], b: readonly GeoJSON.Feature[], how: Overlay): Outcome {
  const [p, q] = [areasOf(a), areasOf(b)];
  if (p.length === 0 || q.length === 0) return { ok: false, error: 'An overlay needs an area on both sides. Lines and points have none; make a buffer around them first.' };
  if ([p, q].some((m) => m.flat(2).length > 4 * ANALYSIS_LIMITS.points)) return { ok: false, error: 'These areas have too many points. Choose fewer features.' };
  return attempt(() => outcome(how === 'both' ? clipping.intersection(p, q) : how === 'either' ? clipping.union(p, q) : clipping.difference(p, q), { overlay: OVERLAYS[how] }, how === 'both' ? 'The two do not meet anywhere.' : 'Nothing is left.'));
}

export interface Sample { at: LngLat; value: number }
export interface Surface { cells: Array<{ ring: LngLat[]; value: number }>; /** Side of a cell, m. */ side: number; /** Mean and greatest error when each point is estimated from the others. */ mean: number; worst: number; used: number }
/** The points of a layer that hold a number in one property. */
export const samplesOf = (features: readonly GeoJSON.Feature[], property: string): Sample[] => features.flatMap((f): Sample[] => { const v = f.properties?.[property], n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; return f.geometry.type === 'Point' && Number.isFinite(n) ? [{ at: f.geometry.coordinates as LngLat, value: n }] : []; });
/** Properties that are numbers in most of the points. */
export function numericProperties(features: readonly GeoJSON.Feature[]): string[] {
  const count = new Map<string, number>();
  for (const f of features) for (const [k, v] of Object.entries(f.properties ?? {})) if (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)))) count.set(k, (count.get(k) ?? 0) + 1);
  return [...count].filter(([, n]) => n >= features.length / 2).map(([k]) => k);
}

const hull = (p: number[][]) => {
  const s = p.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l: number[][]) => { const h: number[][] = []; for (const q of l) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (q[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (q[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(q); } return h.slice(0, -1); };
  return [...half(s), ...half(s.toReversed())];
};

/**
 * Values between measured points by inverse distance weighting (D. Shepard, "A two-dimensional interpolation function for
 * irregularly-spaced data", Proc. 23rd ACM National Conference, 1968, pp. 517-524): the mean of all points, each weighted by
 * 1 / distance^power. It passes through the points and never goes beyond their lowest and highest value. Nothing is drawn
 * outside the smallest convex shape around the points, because there it would be a guess.
 */
export function surface(samples: readonly Sample[], power: number, cells = 1500): { ok: true; surface: Surface } | { ok: false; error: string } {
  const seen = new Map<string, { sum: number; n: number; at: LngLat }>();
  for (const s of samples) { const k = s.at.join(), e = seen.get(k); if (e) { e.sum += s.value; e.n++; } else seen.set(k, { sum: s.value, n: 1, at: s.at }); }
  const used = [...seen.values()];
  if (used.length < ANALYSIS_LIMITS.least) return { ok: false, error: 'A surface needs at least three points at different places.' };
  if (used.length > ANALYSIS_LIMITS.points) return { ok: false, error: `A surface can use up to ${ANALYSIS_LIMITS.points.toLocaleString('en-IN')} points.` };
  if (!(power >= 0.5 && power <= 6)) return { ok: false, error: 'Choose a power from 0.5 to 6.' };
  const lngs = used.map((u) => u.at[0]), w = Math.min(...lngs), e = Math.max(...lngs), mid = (w + e) / 2;
  if (e - w > 6) return { ok: false, error: TOO_WIDE };
  const xy = used.map((u) => toMercator(u.at, mid)), v = used.map((u) => u.sum / u.n), n = xy.length;
  const at = (x: number, y: number, skip: number) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { if (i === skip) continue; const d2 = (xy[i][0] - x) ** 2 + (xy[i][1] - y) ** 2; if (d2 < 1e-12) return v[i]; const k = d2 ** (-power / 2); a += k * v[i]; b += k; } return a / b; };
  const h = hull(xy), box = [0, 1].map((k) => [Math.min(...xy.map((p) => p[k])), Math.max(...xy.map((p) => p[k]))]), [dx, dy] = box.map(([a, b]) => b - a);
  const area = Math.abs(h.reduce((s, p, i) => { const q = h[(i + 1) % h.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  if (h.length < 3 || area < 1e-6 * Math.max(dx, dy) ** 2) return { ok: false, error: 'The points lie on one line, so there is no area between them.' };
  const side = Math.sqrt(area / Math.min(cells, ANALYSIS_LIMITS.cells)), inside = (x: number, y: number) => h.every((p, i) => { const q = h[(i + 1) % h.length]; return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) >= 0; });
  const out: Surface['cells'] = [];
  for (let y = box[1][0]; y < box[1][1]; y += side) for (let x = box[0][0]; x < box[0][1]; x += side) {
    if (!inside(x + side / 2, y + side / 2)) continue;
    const ring = ([[x, y], [x + side, y], [x + side, y + side], [x, y + side], [x, y]] as const).map((p) => fromMercator(p, mid).map((c) => Number(c.toFixed(7))) as LngLat);
    out.push({ ring, value: at(x + side / 2, y + side / 2, -1) });
  }
  const errors = xy.map((p, i) => Math.abs(at(p[0], p[1], i) - v[i]));
  return { ok: true, surface: { cells: out, side, mean: errors.reduce((a, b) => a + b, 0) / n, worst: Math.max(...errors), used: n } };
}
