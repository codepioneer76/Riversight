/** [longitude, latitude] in degrees, as in GeoJSON. */
export type LngLat = [number, number];

/** Mean Earth radius (IUGG), in metres. */
export const EARTH_RADIUS = 6_371_008.8;
/** The WGS 84 ellipsoid (NIMA TR8350.2): semi-major axis in metres, flattening, and squared eccentricity. */
const A = 6_378_137, F = 1 / 298.257223563, B = A * (1 - F), E2 = F * (2 - F);
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres on a sphere (haversine). */
export function sphereDistance([lon1, lat1]: LngLat, [lon2, lat2]: LngLat): number {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Shortest distance in metres along the WGS 84 ellipsoid, by the inverse formula of
 * T. Vincenty (Survey Review 23, 1975, pp. 88–93). For places almost opposite each other on
 * the globe it does not converge, and the distance on a sphere is returned instead.
 */
export function distance(p: LngLat, q: LngLat): number {
  if (p[0] === q[0] && p[1] === q[1]) return 0;
  const U1 = Math.atan((1 - F) * Math.tan(rad(p[1]))), U2 = Math.atan((1 - F) * Math.tan(rad(q[1]))), L = rad(q[0] - p[0]);
  const [s1, c1, s2, c2] = [Math.sin(U1), Math.cos(U1), Math.sin(U2), Math.cos(U2)];
  let lambda = L;
  for (let i = 0; i < 100; i++) {
    const sl = Math.sin(lambda), cl = Math.cos(lambda);
    const ss = Math.hypot(c2 * sl, c1 * s2 - s1 * c2 * cl);
    if (ss === 0) return 0;
    const cs = s1 * s2 + c1 * c2 * cl, sigma = Math.atan2(ss, cs), sa = (c1 * c2 * sl) / ss, ca2 = 1 - sa * sa;
    const c2m = ca2 === 0 ? 0 : cs - (2 * s1 * s2) / ca2, C = (F / 16) * ca2 * (4 + F * (4 - 3 * ca2));
    const next = L + (1 - C) * F * sa * (sigma + C * ss * (c2m + C * cs * (2 * c2m * c2m - 1)));
    if (Math.abs(next - lambda) > 1e-12) { lambda = next; continue; }
    const u2 = (ca2 * (A * A - B * B)) / (B * B);
    const k = 1 + (u2 / 16384) * (4096 + u2 * (-768 + u2 * (320 - 175 * u2))), m = (u2 / 1024) * (256 + u2 * (-128 + u2 * (74 - 47 * u2)));
    const ds = m * ss * (c2m + (m / 4) * (cs * (2 * c2m * c2m - 1) - (m / 6) * c2m * (4 * ss * ss - 3) * (4 * c2m * c2m - 3)));
    return B * k * (sigma - ds);
  }
  return sphereDistance(p, q);
}

export function pathLength(path: LngLat[]): number {
  return path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), 0);
}

/** Quantity whose difference between two parallels is proportional to the area between them on the ellipsoid. */
const Q = (lat: number) => { const e = Math.sqrt(E2), s = Math.sin(rad(lat)); return (1 - E2) * (s / (1 - E2 * s * s) - Math.log((1 - e * s) / (1 + e * s)) / (2 * e)); };
/** Radius of the sphere with the same area as the ellipsoid, and the latitude on it (Snyder, USGS PP 1395, eq. 3-11 to 3-13). */
const QP = Q(90), RQ = A * Math.sqrt(QP / 2);

/** Places along a side, and what each counts for, so that a curve of up to fifth order is averaged exactly (Gauss and Legendre). */
const ALONG = [[0.5 - Math.sqrt(0.15), 5 / 18], [0.5, 8 / 18], [0.5 + Math.sqrt(0.15), 5 / 18]] as const;
/**
 * Area of a simple polygon in m² on the WGS 84 ellipsoid, through the equal-area sphere. Sides are straight in longitude
 * and latitude, as GeoJSON defines them (RFC 7946, section 3.1.1), so parts cut by an overlay add up to the whole. The ring may be open or closed.
 */
export function polygonArea(ring: LngLat[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lon1, lat1] = ring[i], [lon2, lat2] = ring[(i + 1) % ring.length];
    if (lon1 !== lon2) sum += rad(lon2 - lon1) * (1 + ALONG.reduce((q, [t, w]) => q + w * Q(lat1 + t * (lat2 - lat1)), 0) / QP);
  }
  return Math.abs(sum * RQ ** 2);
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

/** Moves a point by metres east and north, with the ellipsoid's own radii at that latitude. For offsets of a few kilometres. */
export function offset([lon, lat]: LngLat, east: number, north: number): LngLat {
  const w = 1 - E2 * Math.sin(rad(lat)) ** 2, across = A / Math.sqrt(w), along = (A * (1 - E2)) / w ** 1.5, deg = 180 / Math.PI;
  return [lon + (east / (across * Math.cos(rad(lat)))) * deg, lat + (north / along) * deg];
}

export const formatDistance = (m: number) => (m < 1000 ? `${m.toFixed(0)} m` : `${(m / 1000).toFixed(2)} km`);
export const formatArea = (a: number) => (a < 1e4 ? `${a.toFixed(0)} m²` : a < 1e7 ? `${(a / 1e4).toFixed(2)} ha` : `${(a / 1e6).toFixed(2)} km²`);
/** Degrees, minutes and seconds, as printed on survey maps. */
export const formatDms = ([lng, lat]: LngLat) => ([[lat, 'N', 'S'], [lng, 'E', 'W']] as const).map(([v, plus, minus]) => { const s = Math.round(Math.abs(v) * 36_000) / 10; return `${Math.floor(s / 3600)}° ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}′ ${(s % 60).toFixed(1).padStart(4, '0')}″ ${v < 0 ? minus : plus}`; }).join(', ');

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
