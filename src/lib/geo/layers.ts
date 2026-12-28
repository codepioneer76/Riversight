/** Map layers brought in from GeoJSON: how they look, what is known about them, and finding things in them. */
import { distance, pathLength, polygonArea, type LngLat } from './geodesy';
import { readGeoJSON } from './geojson';

export const LAYER_COLORS = { 'series-1': 'Blue', 'series-2': 'Orange', 'series-3': 'Violet', ink: 'Black or white' } as const;
export type LayerColor = keyof typeof LAYER_COLORS;
/** Up to six classes of one numeric property, each with its own shade of blue. `limits` are the borders between them, ascending. */
export interface ByValue { property: string; limits: number[] }
export interface LayerStyle { color: LayerColor; weight: number; fill: number; opacity: number; dashed: boolean; by?: ByValue }
export const CLASSES = 6;
export const PLAIN_STYLE: LayerStyle = { color: 'series-3', weight: 2.5, fill: 0.15, opacity: 1, dashed: false };

/** Above this many points a layer is painted on one canvas, because a browser struggles with that many separate shapes. */
export const CANVAS_POINTS = 5000;

export interface MapLayer {
  id: string;
  name: string;
  /** Who made it, in the user's words. Empty means not stated. */
  source: string;
  notes: string;
  visible: boolean;
  style: LayerStyle;
  /** Property shown as each feature's name, if one was chosen. */
  label: string;
  points: number;
  addedAt: string;
  data: GeoJSON.FeatureCollection;
}
const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && v >= lo && v <= hi ? v : d);

export const newLayer = (name: string, data: GeoJSON.FeatureCollection, points: number, about: Partial<Pick<MapLayer, 'source' | 'notes' | 'style'>> = {}): MapLayer => ({ id: crypto.randomUUID(), name: name.slice(0, 100) || 'Imported layer', source: '', notes: '', visible: true, style: PLAIN_STYLE, label: labelFields(data)[0] ?? '', points, addedAt: new Date().toISOString(), data, ...about });

const numberIn = (f: GeoJSON.Feature, property: string) => { const v = f.properties?.[property], n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; return Number.isFinite(n) ? n : null; };
/** Which class a feature falls in, from 0, or null when it has no number there. */
export const classOf = (by: ByValue, f: GeoJSON.Feature): number | null => { const v = numberIn(f, by.property); if (v === null) return null; const i = by.limits.findIndex((l) => v < l); return i < 0 ? by.limits.length : i; };
export const classColor = (i: number, limits: number) => `depth-${limits === 0 ? 3 : 1 + Math.round((i * (CLASSES - 1)) / limits)}`;
/** Classes of equal width over the values of a property, with borders rounded to two figures of that width. Null when there is nothing to divide. */
export function evenClasses(data: GeoJSON.FeatureCollection, property: string): ByValue | null {
  const v = data.features.map((f) => numberIn(f, property)).filter((x) => x !== null);
  if (v.length === 0) return null;
  const lo = v.reduce((a, b) => Math.min(a, b)), hi = v.reduce((a, b) => Math.max(a, b)), step = (hi - lo) / CLASSES;
  if (!(step > 0)) return null;
  const unit = 10 ** (Math.floor(Math.log10(step)) - 1), limits = [...new Set(Array.from({ length: CLASSES - 1 }, (_, i) => Number((Math.round((lo + step * (i + 1)) / unit) * unit).toPrecision(12))))];
  return { property, limits };
}
export const classLabel = (limits: number[], i: number) => (i === 0 ? `Below ${limits[0]}` : i === limits.length ? `${limits[i - 1]} and above` : `${limits[i - 1]} to ${limits[i]}`);

export function readLayer(x: unknown): MapLayer | null {
  const r = rec(x), s = rec(r.style);
  if (typeof r.id !== 'string' || typeof r.name !== 'string' || !r.data) return null;
  const b = rec(s.by), limits = Array.isArray(b.limits) ? b.limits : [], by = typeof b.property === 'string' && limits.length > 0 && limits.length < CLASSES && limits.every((v, i) => typeof v === 'number' && Number.isFinite(v) && (i === 0 || v > limits[i - 1])) ? { property: b.property.slice(0, 100), limits: limits as number[] } : null;
  // The same checks as for a new file, because the map trusts what it is given.
  const checked = readGeoJSON(JSON.stringify(r.data));
  if (!checked.ok) return null;
  return {
    id: r.id, name: r.name.slice(0, 100), source: text(r.source, 300), notes: text(r.notes, 2000), visible: r.visible !== false, label: text(r.label, 100), points: checked.points, addedAt: text(r.addedAt, 40), data: checked.data,
    style: { color: typeof s.color === 'string' && Object.hasOwn(LAYER_COLORS, s.color) ? (s.color as LayerColor) : PLAIN_STYLE.color, weight: num(s.weight, 1, 8, PLAIN_STYLE.weight), fill: num(s.fill, 0, 1, PLAIN_STYLE.fill), opacity: num(s.opacity, 0.1, 1, 1), dashed: s.dashed === true, ...(by && { by }) },
  };
}

/** Names of the properties used by the features, those most often filled in with text first. */
export function propertyNames(data: GeoJSON.FeatureCollection): string[] {
  const count = new Map<string, number>();
  for (const f of data.features) for (const [k, v] of Object.entries(f.properties ?? {})) if (v !== null && v !== '') count.set(k, (count.get(k) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}
const labelFields = (data: GeoJSON.FeatureCollection) => { const p = propertyNames(data); return [...p.filter((k) => /^(name|title|label)$/i.test(k)), ...p.filter((k) => /name|title/i.test(k))]; };

export const featureName = (l: Pick<MapLayer, 'label'>, f: GeoJSON.Feature, i: number) => { const v = l.label ? f.properties?.[l.label] : null; return v === null || v === undefined || v === '' ? `Feature ${i + 1}` : String(v).slice(0, 100); };

const flat = (g: GeoJSON.Geometry): LngLat[] => (g.type === 'GeometryCollection' ? g.geometries.flatMap(flat) : (JSON.stringify(g.coordinates).match(/\[[^[\]]+\]/g) ?? []).map((s) => JSON.parse(s) as LngLat));
/** West, south, east and north limits. */
export function boundsOf(features: GeoJSON.Feature[]): [number, number, number, number] {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of features) for (const [x, y] of flat(f.geometry)) { w = Math.min(w, x); s = Math.min(s, y); e = Math.max(e, x); n = Math.max(n, y); }
  return [w, s, e, n];
}

/** Area less its holes, or length, in metres. Null for points. */
export function sizeOf(g: GeoJSON.Geometry): { kind: 'area' | 'length'; value: number } | null {
  const ring = (r: GeoJSON.Position[]) => polygonArea(r as LngLat[]), poly = (p: GeoJSON.Position[][]) => ring(p[0]) - p.slice(1).reduce((a, h) => a + ring(h), 0);
  if (g.type === 'Polygon') return { kind: 'area', value: poly(g.coordinates) };
  if (g.type === 'MultiPolygon') return { kind: 'area', value: g.coordinates.reduce((a, p) => a + poly(p), 0) };
  if (g.type === 'LineString') return { kind: 'length', value: pathLength(g.coordinates as LngLat[]) };
  if (g.type === 'MultiLineString') return { kind: 'length', value: g.coordinates.reduce((a, p) => a + pathLength(p as LngLat[]), 0) };
  return null;
}

export interface FeatureQuery { text: string; property: string; type: 'any' | 'point' | 'line' | 'area' }
export const NO_QUERY: FeatureQuery = { text: '', property: '', type: 'any' };
const TYPE: Record<string, FeatureQuery['type']> = { Point: 'point', MultiPoint: 'point', LineString: 'line', MultiLineString: 'line', Polygon: 'area', MultiPolygon: 'area' };
/** Indexes of the features that match. Text is looked for in one property, or in all of them. */
export function findFeatures(data: GeoJSON.FeatureCollection, q: FeatureQuery): number[] {
  const t = q.text.trim().toLowerCase();
  return data.features.flatMap((f, i) => {
    if (q.type !== 'any' && TYPE[f.geometry.type] !== q.type) return [];
    if (!t) return [i];
    const values = q.property ? [f.properties?.[q.property]] : Object.values(f.properties ?? {});
    return values.some((v) => v !== null && v !== undefined && (typeof v === 'object' ? JSON.stringify(v) : String(v)).toLowerCase().includes(t)) ? [i] : [];
  });
}

/** Whether two sides of a ring cross, which would make its area meaningless. */
export function crossesItself(ring: LngLat[]): boolean {
  const n = ring.length, side = (a: LngLat, b: LngLat, c: LngLat) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const [a, b, c, d] = [ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n]];
    if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) return true;
  }
  return false;
}

/** Length of each side, for reading a drawing in detail. A closed shape includes the side back to its start. */
export const sides = (p: LngLat[], closed: boolean) => (closed ? [...p, p[0]] : p).slice(1).map((q, i) => distance(p[i], q));
/** Direction from one place to another in degrees clockwise from true north, at the start. */
export function bearing([lon1, lat1]: LngLat, [lon2, lat2]: LngLat): number {
  const k = Math.PI / 180, dl = (lon2 - lon1) * k;
  const y = Math.sin(dl) * Math.cos(lat2 * k), x = Math.cos(lat1 * k) * Math.sin(lat2 * k) - Math.sin(lat1 * k) * Math.cos(lat2 * k) * Math.cos(dl);
  return (Math.atan2(y, x) / k + 360) % 360;
}
