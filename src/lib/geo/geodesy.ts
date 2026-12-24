/** [longitude, latitude] in degrees, as in GeoJSON. */
export type LngLat = [number, number];

/** Mean Earth radius (IUGG), in metres. Spherical distances differ from the ellipsoid by up to about 0.5 %. */
export const EARTH_RADIUS = 6_371_008.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres (haversine). */
export function distance([lon1, lat1]: LngLat, [lon2, lat2]: LngLat): number {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function pathLength(path: LngLat[]): number {
  return path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), 0);
}

/** Area of a simple polygon in m², on the sphere. The ring may be open or closed. */
export function polygonArea(ring: LngLat[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[(i + 1) % ring.length];
    sum += rad(lon2 - lon1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
  }
  return Math.abs((sum * EARTH_RADIUS ** 2) / 2);
}

/** Point at a distance along a path, with the local bearing as a unit vector (east, north). */
export function pointAlong(path: LngLat[], metres: number): { point: LngLat; east: number; north: number } {
  let left = Math.max(0, metres);
  for (let i = 1; i < path.length; i++) {
    const d = distance(path[i - 1], path[i]);
    if (left <= d || i === path.length - 1) {
      const t = d === 0 ? 0 : Math.min(1, left / d);
      const [a, b] = [path[i - 1], path[i]];
      const e = (b[0] - a[0]) * Math.cos(rad(a[1]));
      const n = b[1] - a[1];
      const len = Math.hypot(e, n) || 1;
      return { point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], east: e / len, north: n / len };
    }
    left -= d;
  }
  throw new Error('A path needs at least two points.');
}

/** Moves a point by metres east and north. Accurate for offsets of a few kilometres. */
export function offset([lon, lat]: LngLat, east: number, north: number): LngLat {
  const k = 180 / (Math.PI * EARTH_RADIUS);
  return [lon + (east * k) / Math.cos(rad(lat)), lat + north * k];
}

export const formatDistance = (m: number) => (m < 1000 ? `${m.toFixed(0)} m` : `${(m / 1000).toFixed(2)} km`);
export const formatArea = (a: number) => (a < 1e5 ? `${a.toFixed(0)} m²` : `${(a / 1e6).toFixed(3)} km²`);

/** Nearest place on a path: how far along it, and how far away, in metres. */
export function nearestOnPath(path: LngLat[], p: LngLat): { along: number; away: number } {
  const k = Math.cos(rad(p[1]));
  let best = { along: 0, away: Infinity }, start = 0;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const [dx, dy] = [(b[0] - a[0]) * k, b[1] - a[1]];
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p[0] - a[0]) * k * dx + (p[1] - a[1]) * dy) / len2));
    const away = distance(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    const d = distance(a, b);
    if (away < best.away) best = { along: start + t * d, away };
    start += d;
  }
  return best;
}

/** Reads "25.31, 83.01" (latitude first, as people write it). */
export function parseLatLng(text: string): LngLat | null {
  const m = /^\s*([+-]?\d+(?:\.\d+)?)\s*[, ]\s*([+-]?\d+(?:\.\d+)?)\s*$/.exec(text);
  if (!m) return null;
  const [lat, lng] = [Number(m[1]), Number(m[2])];
  return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? [lng, lat] : null;
}
export const formatLatLng = ([lng, lat]: LngLat) => `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
