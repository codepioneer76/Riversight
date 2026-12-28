import { describe, expect, it } from 'vitest';
import { importTable, newDataset, readDataset } from '@/lib/datasets/dataset';
import { distance } from '@/lib/geo/geodesy';
import { crsOf, fromUtm } from '@/lib/geo/project';
import { reachChange } from './change';
import { depthShapes, placeOn, positionError, zoneShapes } from './onMap';
import { surveyReach } from './reach';
import { describeRule, findZones, readRule, type ZoneRule } from './zones';

const utm = crsOf('32644')!;
/** Five sections 100 m apart, each 60 m wide, flat bed. The channel runs north and the sections run east. */
const survey = (bed: number[], placed = true) => {
  const rows = bed.flatMap((z, i) => [[0, z + 6], [10, z], [50, z], [60, z + 6]].map(([d, e]) => [i * 100, d, e, ...(placed ? [700_000 + d, 2_800_000 + i * 100] : [])].join(',')));
  const r = importTable(`chainage,distance,elevation${placed ? ',easting,northing' : ''}\n${rows.join('\n')}`, 'reach-survey', undefined, placed ? utm : null);
  if (!r.ok) throw new Error(JSON.stringify(r.problems));
  return newDataset({ id: String(bed), name: 'S', kind: 'reach-survey', source: 'T', columns: r.columns, rows: r.rows });
};
const before = survey([50, 50, 50, 50, 50]), after = survey([50, 51, 51.5, 50, 50.4]);
const rule = (r: Partial<ZoneRule>): ZoneRule => ({ change: 'risen', measure: 'mean', limit: 0.5, least: 0, basis: 'Test', ...r });

describe('surveys with positions', () => {
  it('keep longitude and latitude with each point, and get back to the written distances', () => {
    expect(after.columns).toEqual(['chainage', 'distance', 'elevation', 'longitude', 'latitude']);
    expect(distance([after.rows[0][3], after.rows[0][4]], fromUtm([700_000, 2_800_000], 44, false))).toBeLessThan(1e-3);
    const r = surveyReach(after);
    expect(r.placed).toBe(true);
    // UTM shortens lengths here by up to 0.04%, which over 40 m is 16 mm.
    expect(positionError(r)).toBeLessThan(0.02);
    expect(readDataset(JSON.parse(JSON.stringify(after)))!.rows).toEqual(after.rows);
    expect(readDataset({ ...after, rows: after.rows.map((x) => [...x.slice(0, 3), 999, 0]) })).toBeNull();
    expect(readDataset({ ...after, columns: after.columns.slice(0, 4), rows: after.rows.map((x) => x.slice(0, 4)) })).toBeNull();
  });
  it('say what is wrong with a position, row by row', () => {
    expect(importTable('chainage,distance,elevation,easting,northing\n0,0,5,83.1,25.2', 'reach-survey', undefined, utm)).toMatchObject({ ok: false, problems: [{ row: 2, message: expect.stringContaining('cannot be easting') }] });
    expect(importTable('chainage,distance,elevation,easting,northing\n0,0,5,x,25.2', 'reach-survey', undefined, utm)).toMatchObject({ ok: false, problems: [{ row: 2, message: 'The position is not two numbers.' }] });
    expect(importTable('chainage,distance,elevation\n0,0,5', 'reach-survey', undefined, utm)).toMatchObject({ ok: false, problems: [{ row: null }] });
  });
  it('still work without positions', () => {
    const r = surveyReach(survey([1, 1], false));
    expect(r.placed).toBe(false);
    expect(r.stations[0].at).toBeUndefined();
  });
  it('place a point between two surveyed ones, and find the depth between sections', () => {
    const r = surveyReach(after), mid = placeOn(r.stations[0], 30);
    expect(distance(mid, fromUtm([700_030, 2_800_000], 44, false))).toBeLessThan(0.02);
    const cells = depthShapes(r, 53), flat = cells.filter((c) => c.properties!.between_sections === '300 to 400 m').map((c) => c.properties!.depth_m as number);
    // The bed there rises from 50 to 50.4 m, so half way the flat part is 2.8 m deep.
    expect(Math.max(...flat)).toBeCloseTo(2.8, 6);
    expect(depthShapes(r, 40)).toEqual([]);
    expect(cells.length).toBeLessThanOrEqual(4500);
  });
});

describe('zones of change by the user’s own rule', () => {
  const c = reachChange(surveyReach(before), surveyReach(after));
  it('measure the change of each section', () => {
    // Raising a whole section by 1.5 m moves its banks too: 60 m × 1.5 m = 90 m².
    expect(c.points[2].risen).toBeCloseTo(90, 9);
    expect(c.points[2].rise).toBeCloseTo(1.5, 9);
    expect(c.points[2].fall).toBe(0);
  });
  it('join neighbours that meet the rule, and add up only what lies between them', () => {
    expect(findZones(c, rule({}))).toEqual([{ from: 100, to: 200, sections: 2, volume: expect.closeTo(((60 + 90) / 2) * 100, 6), worst: expect.closeTo(1.5, 9), worstAt: 200 }]);
    expect(findZones(c, rule({ limit: 0.4 }))).toMatchObject([{ from: 100, to: 200 }, { from: 400, to: 400, sections: 1, volume: 0 }]);
    expect(findZones(c, rule({ limit: 0.4, least: 50 }))).toHaveLength(1);
    expect(findZones(c, rule({ measure: 'area', limit: 85 }))).toMatchObject([{ from: 200, to: 200 }]);
    expect(findZones(c, rule({ measure: 'peak', limit: 1 }))).toMatchObject([{ from: 100, to: 200 }]);
    expect(findZones(c, rule({ change: 'lowered', limit: 0.1 }))).toEqual([]);
    expect(findZones(reachChange(surveyReach(after), surveyReach(before)), rule({ change: 'lowered', limit: 1 }))).toMatchObject([{ from: 100, to: 200 }]);
  });
  it('become shapes with their numbers', () => {
    const [a, b] = zoneShapes(surveyReach(after), findZones(c, rule({ limit: 0.4 })));
    expect(a.geometry.type).toBe('Polygon');
    expect((a.geometry as GeoJSON.Polygon).coordinates[0]).toHaveLength(5);
    expect(a.properties).toMatchObject({ name: 'Zone 1', from_m: 100, to_m: 200, volume_m3: 7500 });
    expect(b.geometry.type).toBe('LineString');
  });
  it('need a limit, a length and a source', () => {
    const t = { change: 'risen' as const, measure: 'mean' as const, limit: '0.5', least: '0', basis: 'Survey accuracy ± 0.15 m, note of 3 July' };
    expect(readRule(t)).toEqual({ ok: true, rule: { ...t, limit: 0.5, least: 0 } });
    expect(readRule({ ...t, limit: '' })).toEqual({ ok: false, missing: 'a limit above 0' });
    expect(readRule({ ...t, least: '' })).toMatchObject({ ok: false });
    expect(readRule({ ...t, basis: ' ' })).toEqual({ ok: false, missing: 'where the limit comes from' });
    expect(describeRule(rule({ least: 50 }))).toBe('Mean change of bed level across the section, risen by at least 0.5 m, over at least 50 m');
  });
});
