/**
 * Projected coordinates. The transverse Mercator projection of the WGS 84 ellipsoid by the series of
 * L. Krüger (1912) to sixth order, in the form of C. F. F. Karney, "Transverse Mercator with an accuracy
 * of a few nanometers", Journal of Geodesy 85 (2011), equations 7 to 36. UTM adds the scale 0.9996 and the
 * false origins of zone and hemisphere. Checked against PROJ 9.8.1 in geo.test.ts.
 */
import type { LngLat } from './geodesy';

const A = 6_378_137, F = 1 / 298.257223563, N = F / (2 - F), E = Math.sqrt(F * (2 - F)), RAD = Math.PI / 180;
const poly = (...c: number[]) => c.reduce((s, k, i) => s + k * N ** (i + 1), 0);
/** Radius of the rectifying sphere, and the coefficients of the series there and back. */
const A1 = (A / (1 + N)) * (1 + N ** 2 / 4 + N ** 4 / 64 + N ** 6 / 256);
const ALPHA = [
  poly(1 / 2, -2 / 3, 5 / 16, 41 / 180, -127 / 288, 7891 / 37800), poly(0, 13 / 48, -3 / 5, 557 / 1440, 281 / 630, -1983433 / 1935360), poly(0, 0, 61 / 240, -103 / 140, 15061 / 26880, 167603 / 181440),
  poly(0, 0, 0, 49561 / 161280, -179 / 168, 6601661 / 7257600), poly(0, 0, 0, 0, 34729 / 80640, -3418889 / 1995840), poly(0, 0, 0, 0, 0, 212378941 / 319334400),
];
const BETA = [
  poly(1 / 2, -2 / 3, 37 / 96, -1 / 360, -81 / 512, 96199 / 604800), poly(0, 1 / 48, 1 / 15, -437 / 1440, 46 / 105, -1118711 / 3870720), poly(0, 0, 17 / 480, -37 / 840, -209 / 4480, 5569 / 90720),
  poly(0, 0, 0, 4397 / 161280, -11 / 504, -830251 / 7257600), poly(0, 0, 0, 0, 4583 / 161280, -108847 / 3991680), poly(0, 0, 0, 0, 0, 20648693 / 638668800),
];
/** Tangent of the conformal latitude from that of the latitude. */
const conformal = (t: number) => { const s = Math.sinh(E * Math.atanh((E * t) / Math.hypot(1, t))); return t * Math.hypot(1, s) - s * Math.hypot(1, t); };

/** Metres east of a meridian and north of the equator, at true scale on the meridian. */
export function toMercator([lng, lat]: LngLat, meridian: number): [number, number] {
  let l = lng - meridian;
  if (l > 180) l -= 360; else if (l < -180) l += 360;
  const t = conformal(Math.tan(lat * RAD)), c = Math.cos(l * RAD), xi = Math.atan2(t, c), eta = Math.asinh(Math.sin(l * RAD) / Math.hypot(t, c));
  let x = xi, y = eta;
  ALPHA.forEach((a, j) => { const k = 2 * (j + 1); x += a * Math.sin(k * xi) * Math.cosh(k * eta); y += a * Math.cos(k * xi) * Math.sinh(k * eta); });
  return [A1 * y, A1 * x];
}
export function fromMercator([east, north]: readonly [number, number], meridian: number): LngLat {
  const x = north / A1, y = east / A1;
  let xi = x, eta = y;
  BETA.forEach((b, j) => { const k = 2 * (j + 1); xi -= b * Math.sin(k * x) * Math.cosh(k * y); eta -= b * Math.cos(k * x) * Math.sinh(k * y); });
  const goal = Math.sin(xi) / Math.hypot(Math.sinh(eta), Math.cos(xi));
  let t = goal;
  // Newton's method for the latitude; it settles in two or three rounds.
  for (let i = 0; i < 8; i++) { const now = conformal(t), d = ((goal - now) / Math.hypot(1, now)) * ((1 + (1 - E * E) * t * t) / ((1 - E * E) * Math.hypot(1, t))); t += d; if (Math.abs(d) < 1e-15 * Math.max(1, Math.abs(t))) break; }
  const lng = meridian + Math.atan2(Math.sinh(eta), Math.cos(xi)) / RAD;
  return [((lng + 540) % 360) - 180, Math.atan(t) / RAD];
}

/** Longitude and latitude, or a UTM zone. Older Indian systems on the Everest ellipsoid are not offered: their shift to WGS 84 is a choice for a surveyor. */
export type Crs = { kind: 'lnglat' } | { kind: 'utm'; zone: number; south: boolean };
export const LNGLAT: Crs = { kind: 'lnglat' };
export const crsName = (c: Crs) => (c.kind === 'lnglat' ? 'WGS 84 longitude and latitude (EPSG:4326)' : `WGS 84 / UTM zone ${c.zone} ${c.south ? 'S' : 'N'} (EPSG:${(c.south ? 32700 : 32600) + c.zone})`);
export const crsId = (c: Crs) => (c.kind === 'lnglat' ? '4326' : String((c.south ? 32700 : 32600) + c.zone));
export function crsOf(id: string): Crs | null {
  if (id === '4326') return LNGLAT;
  const m = /^32([67])(\d\d)$/.exec(id), zone = Number(m?.[2]);
  return m && zone >= 1 && zone <= 60 ? { kind: 'utm', zone, south: m[1] === '7' } : null;
}
/** The system that a file names: an EPSG code, the OGC name of WGS 84, or the text of a .prj file. Undefined when a name is there that is not supported. */
export function crsFromText(text: string): Crs | undefined {
  const code = /EPSG:{1,2}(?:[\d.]*:)?(\d{4,5})/i.exec(text)?.[1];
  if (code) return crsOf(code) ?? undefined;
  if (/CRS84/i.test(text)) return LNGLAT;
  const wgs = /D(ATUM)?_?\[?"?(D_)?WGS_?1984|WGS_1984|WGS 84/i.test(text), utm = /UTM[_ ]zone[_ ](\d{1,2})([NS])/i.exec(text);
  if (!wgs) return undefined;
  if (utm) return crsOf(`32${utm[2].toUpperCase() === 'S' ? 7 : 6}${utm[1].padStart(2, '0')}`) ?? undefined;
  return /^\s*GEOGC/i.test(text) ? LNGLAT : undefined;
}
const meridian = (zone: number) => 6 * zone - 183;
export const utmZone = (lng: number) => Math.min(60, Math.floor((lng + 180) / 6) + 1);

export function toUtm(p: LngLat, zone: number, south: boolean): [number, number] {
  const [x, y] = toMercator(p, meridian(zone));
  return [500_000 + 0.9996 * x, 0.9996 * y + (south ? 10_000_000 : 0)];
}
export const fromUtm = ([east, north]: readonly [number, number], zone: number, south: boolean): LngLat => fromMercator([(east - 500_000) / 0.9996, (north - (south ? 10_000_000 : 0)) / 0.9996], meridian(zone));

/** A place from two numbers of a file, or what is wrong with them. Limits are wide, because a point may lie a little outside its zone, but not so wide that degrees pass for metres. */
export function placeIn(c: Crs, x: number, y: number): LngLat | string {
  if (c.kind === 'lnglat') return Math.abs(x) <= 180 && Math.abs(y) <= 90 ? [x, y] : `${x}, ${y} is not longitude and latitude. The coordinates may be projected, for example UTM.`;
  if (x < 50_000 || x > 1_050_000 || y < 0 || y > 10_000_000) return `${x}, ${y} cannot be easting and northing in ${crsName(c)}.`;
  const p = fromUtm([x, y], c.zone, c.south);
  // Nine decimals are a tenth of a millimetre.
  return [Number(p[0].toFixed(9)), Number(p[1].toFixed(9))];
}
export const formatUtm = (p: LngLat) => { if (Math.abs(p[1]) > 84) return 'Outside UTM'; const zone = utmZone(p[0]), south = p[1] < 0, [e, n] = toUtm(p, zone, south); return `${e.toFixed(1)} m E, ${n.toFixed(1)} m N, zone ${zone} ${south ? 'S' : 'N'}`; };
