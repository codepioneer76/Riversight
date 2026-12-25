import type { Drawing } from '@/features/map/mapStore';
import { formatArea, formatDistance, formatLatLng, pathLength, polygonArea, type LngLat } from '@/lib/geo/geodesy';

export const toFeature = (d: Drawing): GeoJSON.Feature => ({
  type: 'Feature', properties: { name: d.name, ...(d.notes && { notes: d.notes }) },
  geometry: d.kind === 'point' ? { type: 'Point', coordinates: d.coordinates[0] } : d.kind === 'line' ? { type: 'LineString', coordinates: d.coordinates } : { type: 'Polygon', coordinates: [[...d.coordinates, d.coordinates[0]]] },
});
export const measure = (kind: Drawing['kind'], p: LngLat[]) => (kind === 'area' ? `${formatArea(polygonArea(p))}, perimeter ${formatDistance(pathLength([...p, p[0]]))}` : kind === 'line' ? formatDistance(pathLength(p)) : formatLatLng(p[0]));
/** A drawn shape from an imported feature, when it is one simple point, line or polygon without holes. */
export function toDrawing(f: GeoJSON.Feature, name: string): Pick<Drawing, 'name' | 'kind' | 'coordinates'> | null {
  const g = f.geometry;
  if (g.type === 'Point') return { name, kind: 'point', coordinates: [g.coordinates as LngLat] };
  if (g.type === 'LineString') return { name, kind: 'line', coordinates: g.coordinates as LngLat[] };
  if (g.type !== 'Polygon' || g.coordinates.length !== 1) return null;
  const ring = g.coordinates[0] as LngLat[], [a, z] = [ring[0], ring[ring.length - 1]];
  return { name, kind: 'area', coordinates: a[0] === z[0] && a[1] === z[1] ? ring.slice(0, -1) : ring };
}
