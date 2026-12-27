/** Reference values for the projection come from PROJ 9.8.1 through pyproj 3.8.0, and those for buffers from GEOS through shapely 2.2.0, with the same 64 corners. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { areasOf, buffer, numericProperties, overlay, samplesOf, surface, type Sample } from './analyse';
import { BadFile, readShapefile } from './files';
import { distance, polygonArea, type LngLat } from './geodesy';
import { checkGeoJSON, readGeoJSON } from './geojson';
import { CLASSES, classColor, classLabel, classOf, evenClasses, newLayer, readLayer } from './layers';
import { guessPosition, pointsFrom } from './points';
import { LNGLAT, crsFromText, crsId, crsName, crsOf, formatUtm, fromMercator, fromUtm, placeIn, toMercator, toUtm, utmZone } from './project';

const PROJ: Array<[number, number, string, number, number]> = [
  [83.0125, 25.3065, '32644', 702600.7227, 2800408.1429], [87.3119, 22.3149, '32645', 532123.1329, 2467715.8429], [72.8, 19.0, '32643', 268405.0852, 2102275.5293], [78.0, 17.7, '32644', 181760.0998, 1959529.9228],
  [83.3, 17.7, '32644', 743946.1963, 1958484.4301], [88.4, 22.57, '32645', 643934.7394, 2496595.196], [94.9, 27.48, '32646', 687721.7703, 3041038.0692], [81.0, 0.0, '32644', 500000, 0],
  [84.0, 60.0, '32644', 667294.8211, 6655205.4836], [-43.2, -22.9, '32723', 684623.6733, 7466421.4007], [2.2945, 48.8584, '32631', 448252.0014, 5411954.9099], [90.0, 25.0, '32645', 802818.6878, 2768300.2188], [86.0, 25.0, '32644', 1004963.2865, 2774275.2112],
];
const utm = (id: string) => { const c = crsOf(id); if (c?.kind !== 'utm') throw new Error(id); return c; };

describe('UTM', () => {
  it.each(PROJ)('agrees with PROJ to a tenth of a millimetre at %f, %f', (lng, lat, id, e, n) => {
    const { zone, south } = utm(id), [x, y] = toUtm([lng, lat], zone, south);
    expect(Math.hypot(x - e, y - n)).toBeLessThan(1.5e-4);
    const back = fromUtm([e, n], zone, south);
    expect(distance(back, [lng, lat])).toBeLessThan(2e-4);
  });
  it('comes back to where it started, across a zone and across the date line', () => {
    for (let lng = -180; lng < 180; lng += 17) for (let lat = -80; lat <= 84; lat += 13) { const m = 6 * utmZone(lng) - 183, back = fromMercator(toMercator([lng, lat], m), m); expect(Math.abs(back[1] - lat)).toBeLessThan(1e-11); expect(Math.abs(((back[0] - lng + 540) % 360) - 180)).toBeLessThan(1e-11); }
    expect(toMercator([179.9, 10], -179.9)[0]).toBeCloseTo(-toMercator([-179.9, 10], 179.9)[0], 6);
  });
  it('knows systems by code, by name and by the text of a .prj file, and refuses the rest', () => {
    expect(crsName(crsOf('32644')!)).toBe('WGS 84 / UTM zone 44 N (EPSG:32644)');
    expect(crsId(crsOf('32723')!)).toBe('32723');
    expect(['32661', '24378', '', 'x'].map(crsOf)).toEqual([null, null, null, null]);
    expect(crsFromText('urn:ogc:def:crs:EPSG::32645')).toEqual({ kind: 'utm', zone: 45, south: false });
    expect(crsFromText('urn:ogc:def:crs:OGC:1.3:CRS84')).toEqual(LNGLAT);
    expect(crsFromText('PROJCS["WGS_1984_UTM_Zone_44N",GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984"')).toEqual({ kind: 'utm', zone: 44, south: false });
    expect(crsFromText('GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984"')).toEqual(LNGLAT);
    expect(crsFromText('PROJCS["Kalianpur_1975_UTM_Zone_44N",GEOGCS["GCS_Kalianpur_1975",DATUM["D_Kalianpur_1975"')).toBeUndefined();
    expect(crsFromText('EPSG:24378')).toBeUndefined();
  });
  it('refuses numbers that cannot be a position', () => {
    expect(placeIn(LNGLAT, 702600, 2800408)).toMatch(/may be projected/);
    expect(placeIn(utm('32644'), 83.01, 25.3)).toMatch(/cannot be easting and northing/);
    expect(formatUtm([83.0125, 25.3065])).toBe('702600.7 m E, 2800408.1 m N, zone 44 N');
    expect(formatUtm([0, 88])).toBe('Outside UTM');
  });
});

describe('files', () => {
  const file = (n: string) => new Uint8Array(readFileSync(new URL(`../../test/data/natural-earth/${n}`, import.meta.url))).buffer, text = (n: string) => new TextDecoder().decode(file(n));
  it.each(['ne_110m_rivers_lake_centerlines', 'ne_110m_lakes'])('a real shapefile holds what its publisher’s GeoJSON holds: %s', (name) => {
    const s = readShapefile(file(`${name}.shp`), file(`${name}.dbf`), text(`${name}.prj`)), want = readGeoJSON(text(`${name}.geojson`)), got = checkGeoJSON({ type: 'FeatureCollection', features: s.features }, s.crs);
    if (!want.ok || !got.ok) throw new Error('Not read');
    expect(s.crs).toEqual(LNGLAT);
    expect(got.data.features.length).toBe(want.data.features.length);
    expect(got.points).toBe(want.points);
    got.data.features.forEach((f, i) => {
      const w = want.data.features[i], places = (g: GeoJSON.Geometry) => [...JSON.stringify(g).matchAll(/\[(-?[\d.e-]+),(-?[\d.e-]+)\]/g)].map((m) => [Number(m[1]), Number(m[2])]), [a, b] = [places(f.geometry), places(w.geometry)];
      expect(f.properties!.name).toBe(w.properties!.name);
      expect(f.geometry.type).toBe(w.geometry.type);
      // A ring may begin at another corner, so each point is looked for among all of them. The publisher rounds GeoJSON to six decimals,
      // and moved one corner of Great Slave Lake by 0.0000034°: a second reader, pyshp 3.2.0, finds the same value in the shapefile as this one.
      expect(Math.max(...a.map((p) => Math.min(...b.map((q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]))))))).toBeLessThan(4e-6);
    });
  });
  it('a shapefile without its table, cut short, or of another kind', () => {
    const shp = file('ne_110m_lakes.shp');
    expect(readShapefile(shp).features[0].properties).toEqual({});
    expect(readShapefile(shp).crs).toBeUndefined();
    expect(() => readShapefile(shp.slice(0, 3000))).toThrow(BadFile);
    expect(() => readShapefile(file('ne_110m_lakes.dbf'))).toThrow('This is not a shapefile.');
    expect(() => readShapefile(shp, file('ne_110m_lakes.dbf').slice(0, 5000))).toThrow(/shorter/);
  });
  it('GeoJSON in UTM is converted when it names its system, or when the user does; else it is refused with a question', () => {
    const point = (crs?: string) => JSON.stringify({ type: 'FeatureCollection', ...(crs && { crs: { type: 'name', properties: { name: crs } } }), features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [702600.7227, 2800408.1429, 61] } }] });
    const at = (r: ReturnType<typeof readGeoJSON>) => (r.ok ? (r.data.features[0].geometry as GeoJSON.Point).coordinates : r);
    expect(at(readGeoJSON(point('urn:ogc:def:crs:EPSG::32644')))).toEqual([expect.closeTo(83.0125, 8), expect.closeTo(25.3065, 8)]);
    expect(at(readGeoJSON(point(), utm('32644')))).toEqual([expect.closeTo(83.0125, 8), expect.closeTo(25.3065, 8)]);
    expect(at(readGeoJSON(point()))).toMatchObject({ ok: false, needsCrs: true });
    expect(at(readGeoJSON(point('EPSG:24378')))).toMatchObject({ ok: false, needsCrs: true, error: expect.stringContaining('not supported') });
  });
  it('points from a table', () => {
    const header = ['Point', 'Easting', 'Northing', 'Bed level'], rows = [['1', '702600.7227', '2800408.1429', '55.2'], ['2', '702700', '2800500', '']];
    expect(guessPosition(header)).toEqual({ x: 1, y: 2 });
    expect(guessPosition(['name', 'level'])).toEqual({ x: -1, y: -1 });
    const r = pointsFrom({ header, rows }, 1, 2, utm('32644'));
    expect(r.ok && r.features.map((f) => f.properties)).toEqual([{ Point: 1, 'Bed level': 55.2 }, { Point: 2, 'Bed level': null }]);
    expect(pointsFrom({ header, rows }, 1, 2, LNGLAT)).toMatchObject({ ok: false, error: expect.stringMatching(/^Row 2: /) });
    expect(pointsFrom({ header, rows: [['1', 'x', '2', '3']] }, 1, 2, LNGLAT)).toMatchObject({ ok: false });
    expect(pointsFrom({ header, rows: [['1', '2']] }, 1, 2, LNGLAT)).toMatchObject({ ok: false });
    expect(pointsFrom({ header, rows }, 1, 1, LNGLAT)).toMatchObject({ ok: false });
    expect(pointsFrom({ header, rows: [] }, 1, 2, LNGLAT)).toMatchObject({ ok: false });
  });
});

const feature = (geometry: GeoJSON.Geometry, properties = {}): GeoJSON.Feature => ({ type: 'Feature', properties, geometry });
const square = (x: number, y: number, s: number): GeoJSON.Position[] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];

describe('buffers and overlays', () => {
  const line = feature({ type: 'LineString', coordinates: [[82.9, 25.2], [83, 25.3], [83.05, 25.28], [83.02, 25.22]] }), ring = feature({ type: 'Polygon', coordinates: [square(83, 25, 0.1), square(83.03, 25.03, 0.04)] });
  it.each([['a point', feature({ type: 'Point', coordinates: [83, 25.3] }), 1000, 3136548.47], ['a line', line, 2000, 122377805.4], ['an area with a hole', ring, 500, 123315583.5], ['an area whose hole closes', ring, 3000, 267019323.9]] as const)('around %s cover the same ground as GEOS finds', (_, f, metres, area) => {
    const r = buffer([f], metres);
    expect(r.ok && Math.abs(r.area / area - 1)).toBeLessThan(2e-3);
  });
  it('keep the asked distance', () => {
    const r = buffer([line], 2000);
    if (!r.ok) throw new Error(r.error);
    const rim = r.feature.geometry.coordinates[0][0] as LngLat[], side = line.geometry as GeoJSON.LineString;
    // Every corner of the rim lies 2 km from the line, measured on the ellipsoid to a fine subdivision of it.
    const fine = side.coordinates.slice(1).flatMap((b, i) => Array.from({ length: 400 }, (_, k): LngLat => { const a = side.coordinates[i]; return [a[0] + ((b[0] - a[0]) * k) / 399, a[1] + ((b[1] - a[1]) * k) / 399]; }));
    const away = rim.map((p) => Math.min(...fine.map((q) => distance(p, q))));
    expect(Math.min(...away)).toBeGreaterThan(1995);
    expect(Math.max(...away)).toBeLessThan(2003);
  });
  it('refuse what cannot be done', () => {
    expect(buffer([line], 0)).toMatchObject({ ok: false });
    expect(buffer([line], 200_000)).toMatchObject({ ok: false });
    expect(buffer([], 10)).toMatchObject({ ok: false });
    expect(buffer([line, feature({ type: 'Point', coordinates: [10, 25] })], 10)).toMatchObject({ ok: false, error: expect.stringContaining('6°') });
  });
  it('overlays add up: both + only the first = the first', () => {
    const a = [feature({ type: 'Polygon', coordinates: [square(83, 25, 0.2)] })], b = [feature({ type: 'MultiPolygon', coordinates: [[square(83.1, 25.1, 0.2)], [square(84, 25, 0.1)]] })];
    const area = (how: 'both' | 'either' | 'first') => { const r = overlay(a, b, how); if (!r.ok) throw new Error(r.error); return r.area; }, first = polygonArea(square(83, 25, 0.2) as LngLat[]);
    expect(area('both')).toBeCloseTo(polygonArea(square(83.1, 25.1, 0.1) as LngLat[]), -2);
    expect((area('both') + area('first')) / first).toBeCloseTo(1, 8);
    expect((area('either') + area('both')) / (first + polygonArea(square(83.1, 25.1, 0.2) as LngLat[]) + polygonArea(square(84, 25, 0.1) as LngLat[]))).toBeCloseTo(1, 8);
    expect(overlay(a, [feature({ type: 'Polygon', coordinates: [square(10, 10, 1)] })], 'both')).toEqual({ ok: false, error: 'The two do not meet anywhere.' });
    expect(overlay(a, a, 'first')).toMatchObject({ ok: false });
    expect(overlay(a, [line], 'both')).toMatchObject({ ok: false, error: expect.stringContaining('buffer') });
    expect(areasOf([feature({ type: 'GeometryCollection', geometries: [a[0].geometry, line.geometry] })])).toHaveLength(1);
  });
});

describe('surfaces', () => {
  const at = (x: number, y: number, value: number): Sample => ({ at: fromMercator([x, y + 2_800_000], 83), value });
  const four = [at(0, 0, 10), at(1000, 0, 20), at(1000, 1000, 30), at(0, 1000, 40)];
  it('give the mean at the middle of a square, and stay within the lowest and highest value', () => {
    const r = surface(four, 2, 9);
    if (!r.ok) throw new Error(r.error);
    expect(r.surface.cells).toHaveLength(9);
    expect(r.surface.cells[4].value).toBeCloseTo(25, 2);
    expect(r.surface.cells.every((c) => c.value > 10 && c.value < 40)).toBe(true);
    expect(r.surface.side).toBeCloseTo(1000 / 3, 1);
  });
  it('agree with a hand calculation', () => {
    // Estimated from the other three at distances 1000, 1000·√2 and 1000 with power 2: (20 + 30/2 + 40) / 2.5 = 30.
    const r = surface(four, 2, 9);
    expect(r.ok && r.surface.worst).toBeCloseTo(20, 6);
    expect(r.ok && r.surface.mean).toBeCloseTo((20 + Math.abs((10 + 30 + 40 / 2) / 2.5 - 20) + Math.abs((20 + 40 + 10 / 2) / 2.5 - 30) + Math.abs((10 + 30 + 20 / 2) / 2.5 - 40)) / 4, 6);
  });
  it('average points at one place, and refuse too few, a line and a wrong power', () => {
    const doubled = surface([...four, { ...four[0], value: 30 }], 2, 9);
    expect(doubled.ok && doubled.surface.used).toBe(4);
    expect(surface(four.slice(0, 2), 2)).toMatchObject({ ok: false });
    expect(surface([at(0, 0, 1), at(500, 0, 2), at(1000, 0, 3)], 2)).toMatchObject({ ok: false, error: expect.stringContaining('one line') });
    expect(surface(four, 0)).toMatchObject({ ok: false });
  });
  it('take numbers from the properties of points', () => {
    const f = [feature({ type: 'Point', coordinates: [83, 25] }, { bed: 5, name: 'a' }), feature({ type: 'Point', coordinates: [83.1, 25] }, { bed: '6.5', name: 'b' }), feature({ type: 'Point', coordinates: [83.2, 25] }, { bed: null, name: 'c' })];
    expect(numericProperties(f)).toEqual(['bed']);
    expect(samplesOf(f, 'bed').map((s) => s.value)).toEqual([5, 6.5]);
  });
});

describe('colours by value', () => {
  const data = (v: unknown[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: v.map((depth) => feature({ type: 'Point', coordinates: [83, 25] }, { depth })) });
  it('divide a range into even classes and put each feature in one', () => {
    const by = evenClasses(data([0, 6, 12]), 'depth')!;
    expect(by.limits).toEqual([2, 4, 6, 8, 10]);
    expect([0, 1.99, 2, 6, 12, 'x', null].map((v) => classOf(by, data([v]).features[0]))).toEqual([0, 0, 1, 3, 5, null, null]);
    expect(Array.from({ length: CLASSES }, (_, i) => classColor(i, 5))).toEqual(['depth-1', 'depth-2', 'depth-3', 'depth-4', 'depth-5', 'depth-6']);
    expect([0, 3, 5].map((i) => classLabel(by.limits, i))).toEqual(['Below 2', '6 to 8', '10 and above']);
    expect(evenClasses(data([3, 3]), 'depth')).toBeNull();
    expect(evenClasses(data([3, 4]), 'other')).toBeNull();
  });
  it('survive saving, and are dropped when damaged', () => {
    const l = newLayer('Depth', data([1, 2]), 2, { source: 'Test' }), by = { property: 'depth', limits: [1, 2, 3] };
    expect(l.source).toBe('Test');
    expect(readLayer(JSON.parse(JSON.stringify({ ...l, style: { ...l.style, by } })))!.style.by).toEqual(by);
    expect(readLayer({ ...l, style: { ...l.style, by: { property: 'depth', limits: [3, 2] } } })!.style.by).toBeUndefined();
  });
});
