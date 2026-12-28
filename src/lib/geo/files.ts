/** Map files other than GeoJSON, read into GeoJSON features. The result still goes through the checks of readGeoJSON. */
import type { Crs } from './project';
import { crsFromText } from './project';

export class BadFile extends Error {}
type Read = { features: GeoJSON.Feature[]; crs?: Crs };

/** Google Earth's KML. Its coordinates are always WGS 84 longitude and latitude; heights are left out. */
export function readKml(text: string): Read {
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new BadFile('This file is not valid KML.');
  const kids = (n: Element, ...names: string[]) => [...n.children].filter((c) => names.includes(c.localName)), said = (n: Element, name: string) => kids(n, name)[0]?.textContent?.trim() ?? '';
  const points = (n: Element) => (kids(n, 'coordinates')[0]?.textContent ?? '').trim().split(/\s+/).filter(Boolean).map((t) => { const p = t.split(',').slice(0, 2).map(Number); if (p.length < 2 || !p.every(Number.isFinite)) throw new BadFile(`“${t.slice(0, 40)}” is not a coordinate.`); return p; });
  const geometry = (n: Element): GeoJSON.Geometry[] => {
    if (n.localName === 'Point') return [{ type: 'Point', coordinates: points(n)[0] }];
    if (n.localName === 'LineString' || n.localName === 'LinearRing') return [{ type: 'LineString', coordinates: points(n) }];
    if (n.localName === 'Polygon') return [{ type: 'Polygon', coordinates: [...kids(n, 'outerBoundaryIs'), ...kids(n, 'innerBoundaryIs')].flatMap((b) => kids(b, 'LinearRing')).map(points) }];
    return n.localName === 'MultiGeometry' ? [...n.children].flatMap(geometry) : [];
  };
  const features = [...doc.getElementsByTagNameNS('*', 'Placemark')].flatMap((p): GeoJSON.Feature[] => {
    const found = [...p.children].flatMap(geometry).filter((g) => 'coordinates' in g && g.coordinates?.length);
    const extra = Object.fromEntries(kids(p, 'ExtendedData').flatMap((e) => [...e.getElementsByTagNameNS('*', 'Data'), ...e.getElementsByTagNameNS('*', 'SimpleData')]).map((d) => [d.getAttribute('name') ?? '', (said(d, 'value') || d.textContent?.trim()) ?? '']).filter(([k]) => k));
    return found.length === 0 ? [] : [{ type: 'Feature', properties: { ...(said(p, 'name') && { name: said(p, 'name') }), ...(said(p, 'description') && { description: said(p, 'description').slice(0, 2000) }), ...extra }, geometry: found.length === 1 ? found[0] : { type: 'GeometryCollection', geometries: found } }];
  });
  if (features.length === 0) throw new BadFile('No place with a point, line or area was found. Only places inside the file are read, not links to others.');
  return { features, crs: { kind: 'lnglat' } };
}

/** Ring area with a sign: above zero when it runs clockwise, as the outer rings of a shapefile do. */
const turn = (r: number[][]) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + (q[0] - p[0]) * (q[1] + p[1]); }, 0);
const holds = (r: number[][], [x, y]: number[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

/**
 * An ESRI shapefile (ESRI Shapefile Technical Description, 1998): points, lines and areas, with or without heights, which are
 * left out. The names and values come from the .dbf file and the coordinate system from the .prj file beside it.
 */
export function readShapefile(shp: ArrayBuffer, dbf?: ArrayBuffer, prj?: string, encoding = 'utf-8'): Read {
  const v = new DataView(shp);
  if (shp.byteLength < 100 || v.getInt32(0) !== 9994) throw new BadFile('This is not a shapefile.');
  const rows = dbf ? readDbf(dbf, encoding) : [], features: GeoJSON.Feature[] = [];
  const xy = (o: number) => [v.getFloat64(o, true), v.getFloat64(o + 8, true)];
  let record = 0;
  for (let o = 100; o + 12 <= shp.byteLength; record++) {
    const size = v.getInt32(o + 4) * 2, at = o + 8;
    if (size < 4 || at + size > shp.byteLength) throw new BadFile('The shapefile ends in the middle of a shape.');
    // 1, 11 and 21 are points without heights, with heights and with measures, and so on. 31 is a solid body, which is none of these.
    const kind = v.getInt32(at, true), type = kind === 31 ? 9 : kind % 10, damaged = (need: number) => { if (need > size) throw new BadFile(`Shape ${record + 1} is damaged.`); };
    damaged({ 1: 20, 3: 44, 5: 44, 8: 40 }[type] ?? 0);
    if (type === 8) damaged(40 + v.getInt32(at + 36, true) * 16);
    o = at + size;
    let geometry: GeoJSON.Geometry | null = null;
    if (type === 1) geometry = { type: 'Point', coordinates: xy(at + 4) };
    else if (type === 8) geometry = { type: 'MultiPoint', coordinates: Array.from({ length: v.getInt32(at + 36, true) }, (_, i) => xy(at + 40 + i * 16)) };
    else if (type === 3 || type === 5) {
      const parts = v.getInt32(at + 36, true), points = v.getInt32(at + 40, true), first = at + 44 + parts * 4;
      damaged(parts < 1 ? Infinity : first + points * 16 - at);
      const starts = [...Array.from({ length: parts }, (_, i) => v.getInt32(at + 44 + i * 4, true)), points];
      const lines = starts.slice(1).map((end, i) => Array.from({ length: Math.max(0, end - starts[i]) }, (_, k) => xy(first + (starts[i] + k) * 16)));
      if (type === 3) geometry = lines.length === 1 ? { type: 'LineString', coordinates: lines[0] } : { type: 'MultiLineString', coordinates: lines };
      else {
        const outer = lines.filter((r) => turn(r) >= 0).map((r) => [r]);
        // A hole belongs to the area around it. One without any is kept as an area, so nothing disappears.
        for (const r of lines) if (turn(r) < 0) (outer.find(([a]) => holds(a, r[0])) ?? outer[outer.push([]) - 1]).push(r);
        geometry = outer.length === 1 ? { type: 'Polygon', coordinates: outer[0] } : { type: 'MultiPolygon', coordinates: outer };
      }
    } else if (type !== 0) throw new BadFile('This kind of shapefile is not supported. Points, lines and areas are.');
    if (geometry) features.push({ type: 'Feature', properties: rows[record] ?? {}, geometry });
  }
  if (features.length === 0) throw new BadFile('The shapefile holds no shape.');
  return { features, crs: prj ? crsFromText(prj) : undefined };
}

/** The table beside a shapefile, in dBASE III form. */
function readDbf(b: ArrayBuffer, encoding: string): Array<Record<string, unknown>> {
  const v = new DataView(b), text = new TextDecoder(encoding);
  if (b.byteLength < 33) throw new BadFile('The .dbf file is damaged.');
  const count = v.getUint32(4, true), head = v.getUint16(8, true), size = v.getUint16(10, true), fields: Array<{ name: string; type: string; at: number; length: number }> = [];
  for (let o = 32, at = 1; o + 32 <= head && v.getUint8(o) !== 0x0d; o += 32) {
    const name = text.decode(new Uint8Array(b, o, 11)).split('\0')[0].trim(), length = v.getUint8(o + 16);
    fields.push({ name, type: String.fromCharCode(v.getUint8(o + 11)), at, length }); at += length;
  }
  if (size < 1 || head + count * size > b.byteLength + 1) throw new BadFile('The .dbf file is shorter than it says.');
  return Array.from({ length: count }, (_, i) => Object.fromEntries(fields.map((f) => {
    const raw = text.decode(new Uint8Array(b, head + i * size + f.at, f.length)).replace(/\0+$/, '').trim();
    if (f.type === 'L') return [f.name, /^[YyTt]$/.test(raw) ? true : /^[NnFf]$/.test(raw) ? false : null];
    return [f.name, raw === '' || /^\*+$/.test(raw) ? null : (f.type === 'N' || f.type === 'F') && Number.isFinite(Number(raw)) ? Number(raw) : raw];
  })));
}
