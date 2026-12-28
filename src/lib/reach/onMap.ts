/** A surveyed reach with positions, as shapes for the map. */
import { distance, type LngLat } from '@/lib/geo/geodesy';
import { levelAt, type Reach } from './reach';
import type { ReachStation } from './syntheticReach';
import type { Zone } from './zones';

/** The place of a distance across a section, on the straight line between the two surveyed points beside it. */
export function placeOn(s: ReachStation, d: number): LngLat {
  const p = s.section, at = s.at!, j = Math.min(p.length - 1, Math.max(1, p.findIndex((q) => q.distance >= d))), t = Math.min(1, Math.max(0, (d - p[j - 1].distance) / (p[j].distance - p[j - 1].distance)));
  return [0, 1].map((k) => Number((at[j - 1][k] + (at[j][k] - at[j - 1][k]) * t).toFixed(7))) as LngLat;
}
/** The greatest difference between the distance across a section as written and as measured between the positions, m. A large one means that columns or zones were mixed up. */
export const positionError = (r: Reach) => Math.max(0, ...r.stations.flatMap((s) => s.section.slice(1).map((p, i) => Math.abs(p.distance - s.section[i].distance - distance(s.at![i], s.at![i + 1])))));

const CELLS = 4500;
/** Water depth between neighbouring sections as small shapes. Between sections the bed is joined by straight lines, as in the 3D view. */
export function depthShapes(r: Reach, stage: number, fall = 0): GeoJSON.Feature<GeoJSON.Polygon>[] {
  const out: GeoJSON.Feature<GeoJSON.Polygon>[] = [], across = Math.max(4, Math.min(40, Math.floor(CELLS / (r.stations.length - 1))));
  const points = r.stations.map((s) => { const a = s.section[0].distance, b = s.section[s.section.length - 1].distance, m = s.mesh ?? s.section; return Array.from({ length: across + 1 }, (_, j) => { const d = a + ((b - a) * j) / across, k = Math.min(m.length - 1, Math.max(1, m.findIndex((q) => q.distance >= d - 1e-9))), t = (d - m[k - 1].distance) / (m[k].distance - m[k - 1].distance); return { at: placeOn(s, d), bed: m[k - 1].elevation + (m[k].elevation - m[k - 1].elevation) * t }; }); });
  for (let i = 1; i < points.length; i++) for (let j = 1; j <= across; j++) {
    const c = [points[i - 1][j - 1], points[i - 1][j], points[i][j], points[i][j - 1]], bed = c.reduce((a, p) => a + p.bed, 0) / 4, depth = (levelAt(r.stations, r.stations[i - 1], stage, fall) + levelAt(r.stations, r.stations[i], stage, fall)) / 2 - bed;
    if (depth > 0) out.push({ type: 'Feature', properties: { depth_m: Number(depth.toFixed(2)), bed_m: Number(bed.toFixed(2)), between_sections: `${r.stations[i - 1].chainage} to ${r.stations[i].chainage} m` }, geometry: { type: 'Polygon', coordinates: [[...c, c[0]].map((p) => p.at)] } });
  }
  return out;
}
/** Each zone as the ground between its first and last section, bank to bank. A zone of one section is a line. */
export const zoneShapes = (r: Reach, zones: readonly Zone[]): GeoJSON.Feature[] => zones.map((z, n) => {
  const s = r.stations.filter((x) => x.chainage >= z.from && x.chainage <= z.to), left = s.map((x) => x.at![0]), right = s.map((x) => x.at![x.at!.length - 1]);
  const properties = { name: `Zone ${n + 1}`, from_m: z.from, to_m: z.to, sections: z.sections, volume_m3: Math.round(z.volume), greatest: Number(z.worst.toPrecision(4)), greatest_at_m: z.worstAt };
  return { type: 'Feature', properties, geometry: s.length < 2 ? { type: 'LineString', coordinates: s[0].at! } : { type: 'Polygon', coordinates: [[...left, ...right.toReversed(), left[0]]] } };
});
