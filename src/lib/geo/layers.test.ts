import { describe, expect, it } from 'vitest';
import { readMapPreferences } from '@/features/map/mapStore';
import { toDrawing, toFeature } from '@/features/gis/shapes';
import { polygonArea, type LngLat } from './geodesy';
import { NO_QUERY, PLAIN_STYLE, bearing, boundsOf, crossesItself, featureName, findFeatures, newLayer, propertyNames, readLayer, sides, sizeOf } from './layers';

const square = (x: number, y: number, s: number): LngLat[] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];
const data: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [
  { type: 'Feature', properties: { name: 'Old ghat', kind: 'step' }, geometry: { type: 'Point', coordinates: [83, 25.3] } },
  { type: 'Feature', properties: { name: 'Bank', length: 12 }, geometry: { type: 'LineString', coordinates: [[83, 25.3], [83.01, 25.31]] } },
  { type: 'Feature', properties: { kind: 'bar' }, geometry: { type: 'Polygon', coordinates: [square(83, 25.2, 0.1), square(83.02, 25.22, 0.02)] } },
] };

describe('map layers', () => {
  it('survive saving, with a repaired style and no trust in stored shapes', () => {
    const l = newLayer('Banks', data, 13);
    expect(readLayer(JSON.parse(JSON.stringify(l)))).toEqual({ ...l, points: 13 });
    expect(readLayer({ ...l, style: { color: 'url(x)', weight: 99, opacity: 0.5 } })!.style).toEqual({ ...PLAIN_STYLE, opacity: 0.5 });
    expect(readLayer({ ...l, data: { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [500, 0] } }] } })).toBeNull();
  });
  it('name features by a likely property, and by number without one', () => {
    const l = newLayer('Banks', data, 13);
    expect(l.label).toBe('name');
    expect(data.features.map((f, i) => featureName(l, f, i))).toEqual(['Old ghat', 'Bank', 'Feature 3']);
    expect(propertyNames(data).slice(0, 2).sort()).toEqual(['kind', 'name']);
  });
  it('find features by text, property and shape', () => {
    expect(findFeatures(data, { ...NO_QUERY, text: 'BA' })).toEqual([1, 2]);
    expect(findFeatures(data, { text: 'ba', property: 'kind', type: 'any' })).toEqual([2]);
    expect(findFeatures(data, { ...NO_QUERY, type: 'line' })).toEqual([1]);
  });
  it('measure areas without their holes', () => {
    const outer = polygonArea(square(83, 25.2, 0.1)), hole = polygonArea(square(83.02, 25.22, 0.02));
    expect(sizeOf(data.features[2].geometry)).toEqual({ kind: 'area', value: outer - hole });
    expect(sizeOf(data.features[0].geometry)).toBeNull();
    expect(boundsOf(data.features)).toEqual([83, 25.2, 83.1, 25.31]);
  });
});

describe('drawings', () => {
  it('sides, directions and crossings', () => {
    expect(sides([[0, 0], [1, 0], [1, 1]], true)).toHaveLength(3);
    expect(bearing([0, 0], [1, 0])).toBeCloseTo(90, 9);
    expect(bearing([0, 0], [0, -1])).toBeCloseTo(180, 9);
    expect(crossesItself(square(0, 0, 1).slice(0, 4))).toBe(false);
    expect(crossesItself([[0, 0], [1, 1], [1, 0], [0, 1]])).toBe(true);
  });
  it('go out as GeoJSON and come back the same; a shape with holes cannot be edited', () => {
    const d = { id: 'a', name: 'Bar', kind: 'area' as const, coordinates: square(83, 25, 0.1).slice(0, 4), notes: 'n', color: 'ink' as const };
    expect(toDrawing(toFeature(d), 'Bar')).toEqual({ name: 'Bar', kind: 'area', coordinates: d.coordinates });
    expect(toDrawing(data.features[2], 'x')).toBeNull();
  });
  it('from an earlier version get the newer details', () => expect(readMapPreferences({ drawings: [{ id: 'a', name: 'P', kind: 'point', coordinates: [[83, 25]] }] }).drawings).toEqual([{ id: 'a', name: 'P', kind: 'point', coordinates: [[83, 25]], notes: '', color: 'series-2' }]));
});
