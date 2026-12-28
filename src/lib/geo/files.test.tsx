import { describe, expect, it } from 'vitest';
import { BadFile, readKml, readShapefile } from './files';

const kml = (inside: string) => `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>${inside}</Document></kml>`;
const place = (shape: string, more = '') => kml(`<Placemark><name>Ghat</name>${more}${shape}</Placemark>`);
const at = (t: string) => `<coordinates>${t}</coordinates>`;

describe('KML', () => {
  const one = (text: string) => { const { features, crs } = readKml(text); expect(crs).toEqual({ kind: 'lnglat' }); expect(features).toHaveLength(1); return features[0]; };
  it('points, lines and areas, with holes and without heights', () => {
    expect(one(place(`<Point>${at('83.01,25.3,77')}</Point>`)).geometry).toEqual({ type: 'Point', coordinates: [83.01, 25.3] });
    expect(one(place(`<LineString>${at('\n 1,2,0\n 3,4 ')}</LineString>`)).geometry).toEqual({ type: 'LineString', coordinates: [[1, 2], [3, 4]] });
    const ring = (s: string) => `<LinearRing>${at(s)}</LinearRing>`;
    expect(one(place(`<Polygon><outerBoundaryIs>${ring('0,0 9,0 9,9 0,0')}</outerBoundaryIs><innerBoundaryIs>${ring('5,1 6,1 6,2 5,1')}</innerBoundaryIs></Polygon>`)).geometry).toEqual({ type: 'Polygon', coordinates: [[[0, 0], [9, 0], [9, 9], [0, 0]], [[5, 1], [6, 1], [6, 2], [5, 1]]] });
  });
  it('several shapes in one place, its description and its own values', () => {
    const f = one(place(`<MultiGeometry><Point>${at('1,2')}</Point><Point>${at('3,4')}</Point></MultiGeometry>`, '<description>Left bank</description><ExtendedData><Data name="bed"><value>71.2</value></Data><SchemaData><SimpleData name="kind">steps</SimpleData><SimpleData>nameless</SimpleData></SchemaData></ExtendedData>'));
    expect(f.geometry).toMatchObject({ type: 'GeometryCollection', geometries: [{ type: 'Point' }, { type: 'Point' }] });
    expect(f.properties).toEqual({ name: 'Ghat', description: 'Left bank', bed: '71.2', kind: 'steps' });
  });
  it.each([['<kml><Placemark>', /not valid KML/], [kml('<NetworkLink><Link><href>http://x</href></Link></NetworkLink>'), /No place with a point, line or area/], [place(`<Point>${at('83.01;25.3')}</Point>`), /“83.01;25.3” is not a coordinate/], [place(`<Point>${at('')}</Point>`), /No place/], [place('<Model/>'), /No place/]])('refuses %.40s…', (text, why) => { expect(() => readKml(text)).toThrow(BadFile); expect(() => readKml(text)).toThrow(why); });
});

/** A shapefile written here byte by byte from the technical description, one record for each shape. */
function shp(records: Array<{ type: number; body: (v: DataView, o: number) => void; words: number }>) {
  const total = 100 + records.reduce((n, r) => n + 8 + r.words * 2, 0), b = new ArrayBuffer(total), v = new DataView(b);
  v.setInt32(0, 9994); v.setInt32(24, total / 2); v.setInt32(28, 1000, true);
  let o = 100;
  records.forEach((r, i) => { v.setInt32(o, i + 1); v.setInt32(o + 4, r.words); v.setInt32(o + 8, r.type, true); r.body(v, o + 8); o += 8 + r.words * 2; });
  return b;
}
const point = (x: number, y: number, type = 1) => ({ type, words: type === 1 ? 10 : 18, body: (v: DataView, o: number) => { v.setFloat64(o + 4, x, true); v.setFloat64(o + 12, y, true); } });
const parts = (type: 3 | 5, rings: number[][][]) => { const n = rings.flat().length; return { type, words: (44 + rings.length * 4 + n * 16) / 2, body: (v: DataView, o: number) => { v.setInt32(o + 36, rings.length, true); v.setInt32(o + 40, n, true); let k = 0; rings.forEach((r, i) => { v.setInt32(o + 44 + i * 4, k, true); k += r.length; }); rings.flat().forEach(([x, y], i) => { const a = o + 44 + rings.length * 4 + i * 16; v.setFloat64(a, x, true); v.setFloat64(a + 8, y, true); }); } }; };
const square = (x: number, y: number, s: number) => [[x, y], [x, y + s], [x + s, y + s], [x + s, y], [x, y]];

describe('shapefiles', () => {
  it('points with heights, several points, and empty records', () => {
    const several = { type: 8, words: (40 + 32) / 2, body: (v: DataView, o: number) => { v.setInt32(o + 36, 2, true); [1, 2, 3, 4].forEach((n, i) => v.setFloat64(o + 40 + i * 8, n, true)); } };
    const { features, crs } = readShapefile(shp([point(1, 2), point(3, 4, 11), { type: 0, words: 2, body: () => {} }, several]));
    expect(features.map((f) => f.geometry)).toEqual([{ type: 'Point', coordinates: [1, 2] }, { type: 'Point', coordinates: [3, 4] }, { type: 'MultiPoint', coordinates: [[1, 2], [3, 4]] }]);
    expect([crs, features[0].properties]).toEqual([undefined, {}]);
  });
  it('lines in parts, areas in parts, and each hole in the area around it', () => {
    const hole = square(12, 2, 3).toReversed();
    const g = readShapefile(shp([parts(3, [[[0, 0], [1, 1]], [[5, 5], [6, 6]]]), parts(5, [square(0, 0, 5), square(10, 0, 9), hole]), parts(5, [square(0, 0, 5).toReversed()])])).features.map((f) => f.geometry);
    expect(g[0]).toMatchObject({ type: 'MultiLineString' });
    expect(g[1]).toEqual({ type: 'MultiPolygon', coordinates: [[square(0, 0, 5)], [square(10, 0, 9), hole]] });
    // A hole with nothing around it is still shown.
    expect(g[2]).toMatchObject({ type: 'Polygon', coordinates: [square(0, 0, 5).toReversed()] });
  });
  it('refuses what is damaged or of another kind', () => {
    const cut = shp([point(1, 2)]).slice(0, 118), none = shp([{ type: 0, words: 2, body: () => {} }]), odd = shp([{ type: 31, words: 30, body: () => {} }]), short = shp([{ type: 1, words: 4, body: () => {} }]), claims = shp([parts(3, [[[0, 0], [1, 1]]])]); new DataView(claims).setInt32(108 + 40, 900, true);
    for (const [b, why] of [[new ArrayBuffer(4), /not a shapefile/], [cut, /ends in the middle/], [none, /holds no shape/], [odd, /not supported/], [short, /Shape 1 is damaged/], [claims, /Shape 1 is damaged/]] as const) expect(() => readShapefile(b)).toThrow(why);
  });
  it('reads the table beside it by type, and refuses one that is shorter than it says', () => {
    const fields: Array<[string, string, number]> = [['NAME', 'C', 6], ['DEPTH', 'N', 5], ['WET', 'L', 1]], rows = ['Ganga  12.5T', 'Yamuna*****?', 'Son        N'];
    const head = 32 + fields.length * 32 + 1, size = 13, b = new Uint8Array(head + rows.length * size), v = new DataView(b.buffer), put = (o: number, s: string) => b.set(new TextEncoder().encode(s), o);
    v.setUint32(4, rows.length, true); v.setUint16(8, head, true); v.setUint16(10, size, true); fields.forEach(([n, t, l], i) => { put(32 + i * 32, n); put(32 + i * 32 + 11, t); b[32 + i * 32 + 16] = l; }); b[head - 1] = 0x0d; rows.forEach((r, i) => put(head + i * size, ` ${r}`));
    const shape = shp([point(1, 1), point(2, 2), point(3, 3)]);
    expect(readShapefile(shape, b.buffer).features.map((f) => f.properties)).toEqual([{ NAME: 'Ganga', DEPTH: 12.5, WET: true }, { NAME: 'Yamuna', DEPTH: null, WET: null }, { NAME: 'Son', DEPTH: null, WET: false }]);
    expect(() => readShapefile(shape, b.buffer.slice(0, head + 5))).toThrow(/shorter than it says/); expect(() => readShapefile(shape, new ArrayBuffer(8))).toThrow(/\.dbf file is damaged/);
  });
});
