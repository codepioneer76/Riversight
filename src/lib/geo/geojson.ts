import { crsFromText, LNGLAT, placeIn, type Crs } from './project';

export const GEOJSON_LIMITS = { bytes: 8_000_000, features: 5000, points: 100_000 } as const;
export type GeoJSONResult = { ok: true; data: GeoJSON.FeatureCollection; points: number } | { ok: false; error: string; /** Set when the numbers are fine but the coordinate system is not known. */ needsCrs?: boolean };

const DEPTH: Record<string, number> = { Point: 0, MultiPoint: 1, LineString: 1, MultiLineString: 2, Polygon: 2, MultiPolygon: 3 };
class Bad extends Error { constructor(m: string, readonly needsCrs = false) { super(m); } }
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** The coordinate system named inside a file, as older GeoJSON files do. Undefined when a name is there that is not supported, null when there is none. */
export function namedCrs(root: unknown): Crs | null | undefined {
  const c = isObject(root) && isObject(root.crs) && isObject(root.crs.properties) ? root.crs.properties.name : null;
  return typeof c === 'string' ? crsFromText(c) : null;
}

/** Checks a GeoJSON file before any of it reaches the map. Coordinates are longitude and latitude (RFC 7946) unless another system is given, and are converted to them. */
export function readGeoJSON(text: string, crs?: Crs): GeoJSONResult {
  if (text.length > GEOJSON_LIMITS.bytes) return { ok: false, error: 'The file is larger than 8 MB.' };
  let root: unknown;
  try { root = JSON.parse(text); } catch { return { ok: false, error: 'This file is not valid JSON.' }; }
  return checkGeoJSON(root, crs);
}
export function checkGeoJSON(root: unknown, crs?: Crs): GeoJSONResult {
  const named = namedCrs(root), system = crs ?? named ?? LNGLAT;
  let points = 0;

  const coordinates = (x: unknown, depth: number): unknown => {
    if (!Array.isArray(x)) throw new Bad('A geometry has missing or damaged coordinates.');
    if (depth > 0) { if (x.length === 0) throw new Bad('A geometry has no coordinates.'); return x.map((c) => coordinates(c, depth - 1)); }
    const [lng, lat] = x as unknown[];
    if (typeof lng !== 'number' || typeof lat !== 'number' || !Number.isFinite(lng) || !Number.isFinite(lat)) throw new Bad('A coordinate is not a number.');
    const place = placeIn(system, lng, lat);
    if (typeof place === 'string') throw new Bad(place, !crs);
    if (++points > GEOJSON_LIMITS.points) throw new Bad('The file has more than 100,000 points.');
    return place;
  };
  const geometry = (g: unknown): GeoJSON.Geometry => {
    if (!isObject(g) || typeof g.type !== 'string') throw new Bad('A feature has no geometry.');
    if (g.type === 'GeometryCollection' && Array.isArray(g.geometries)) return { type: 'GeometryCollection', geometries: g.geometries.map((c) => { if (isObject(c) && c.type === 'GeometryCollection') throw new Bad('Nested geometry collections are not supported.'); return geometry(c); }) };
    if (!Object.hasOwn(DEPTH, g.type)) throw new Bad(`"${g.type.slice(0, 40)}" is not a geometry type.`);
    return { type: g.type, coordinates: coordinates(g.coordinates, DEPTH[g.type]) } as GeoJSON.Geometry;
  };
  const feature = (f: unknown): GeoJSON.Feature => {
    if (!isObject(f) || f.type !== 'Feature') throw new Bad('The collection holds something that is not a feature.');
    return { type: 'Feature', properties: isObject(f.properties) ? f.properties : {}, geometry: geometry(f.geometry) };
  };
  try {
    if (!crs && named === undefined) throw new Bad('The file names a coordinate system that is not supported. If you know which one it is, choose it.', true);
    if (!isObject(root)) throw new Bad('This is not a GeoJSON file.');
    let features: GeoJSON.Feature[];
    if (root.type === 'FeatureCollection') {
      if (!Array.isArray(root.features)) throw new Bad('The collection has no feature list.');
      if (root.features.length > GEOJSON_LIMITS.features) throw new Bad('The file has more than 5000 features.');
      features = root.features.map(feature);
    } else features = [root.type === 'Feature' ? feature(root) : { type: 'Feature', properties: {}, geometry: geometry(root) }];
    if (features.length === 0) throw new Bad('The file has no features.');
    return { ok: true, points, data: { type: 'FeatureCollection', features } };
  } catch (e) {
    if (e instanceof Bad) return { ok: false, error: e.message, ...(e.needsCrs && { needsCrs: true }) };
    throw e;
  }
}
