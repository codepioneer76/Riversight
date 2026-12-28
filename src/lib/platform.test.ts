import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { citedPages } from '@/data/referenceFiles';
import { describe, expect, it } from 'vitest';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { BASEMAPS } from '@/config/siteConfig';
import { mockStations } from '@/data/mockStations';
import { generateHistoricalData } from '@/data/mockTelemetry';
import { RIVER_CENTRELINE, sedimentZones } from '@/data/riverGeoJSON';
import { readSpur } from '@/data/spurStore';
import { readMapPreferences } from '@/features/map/mapStore';
import { readNote } from '@/features/research/notesStore';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import { detectEvents, HOLD_READINGS } from '@/lib/events/detect';
import { DEMO_BOOK, ruleBook } from '@/lib/rules/rules';
import { distance, nearestOnPath, parseLatLng, pointAlong, sphereDistance, type LngLat } from '@/lib/geo/geodesy';
import { readGeoJSON } from '@/lib/geo/geojson';
import { depthClass } from '@/lib/reach/depthScale';
import { spurAxis, spurGeometry, type Spur } from '@/lib/reach/spur';
import { compareScenarios, createScenario, type Scenario, type SiteDatum } from '@/lib/river-training';
import { EQUATIONS } from '@/lib/research/register';
import { BASELINE, CONDITIONS, RAMP_MS, applyCondition, changeAt, switchCondition, type ConditionId } from '@/lib/simulation/conditions';
import { stationState } from '@/lib/stationState';
import { evaluateMetric } from '@/lib/thresholds/evaluate';
import { WORKSPACE_ICONS } from '@/workspace/icons';
import { readPreferences } from '@/workspace/workspaceStore';

const T0 = 1_798_000_000_000;
const station = mockStations[0];

describe('navigation', () => {
  it('every workspace has a page and an icon', () => {
    for (const n of NAVIGATION_ITEMS) {
      expect(existsSync(join(import.meta.dirname, '../app/(workspaces)', n.path, 'page.tsx')), n.path).toBe(true);
      expect(WORKSPACE_ICONS[n.icon], n.icon).toBeDefined();
    }
    expect(new Set(NAVIGATION_ITEMS.map((n) => n.path)).size).toBe(NAVIGATION_ITEMS.length);
  });
  it('damaged preferences fall back to usable ones', () => {
    expect(readPreferences('x')).toMatchObject({ tabs: ['/'], stationId: 'STN-001', inspectorOpen: true });
    expect(readPreferences({ tabs: ['/gis', '/gis', '/nowhere', 4], stationId: 7, panels: ['map', 'bad'] })).toMatchObject({ tabs: ['/gis'], stationId: 'STN-001', panels: ['map'] });
  });
});

describe('basemap', () => {
  it('the default needs no key, credits its source, and an offline choice exists', () => {
    expect(BASEMAPS[0]).toMatchObject({ id: 'osm', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' });
    expect(BASEMAPS[0].attribution).toContain('openstreetmap.org/copyright');
    expect(BASEMAPS.some((b) => b.url === null)).toBe(true);
    // Without a key in the environment, a provider that would show "API key required" is not offered.
    expect(BASEMAPS.some((b) => b.id === 'carto')).toBe(Boolean(process.env.NEXT_PUBLIC_CARTO_KEY));
  });
  it('damaged map settings are repaired and bad drawings dropped', () => {
    const p = readMapPreferences({ basemap: 'gone', layers: { river: { visible: false, opacity: 9 } }, drawings: [{ id: 'a', name: 'ok', kind: 'line', coordinates: [[83, 25], [83.1, 25]] }, { id: 'b', name: 'short', kind: 'area', coordinates: [[83, 25]] }, { id: 'c', name: 'off earth', kind: 'point', coordinates: [[999, 25]] }] });
    expect(p.basemap).toBe('osm');
    expect(p.layers.river).toEqual({ visible: false, opacity: 1 });
    expect(p.drawings.map((d) => d.id)).toEqual(['a']);
  });
});

describe('map positions', () => {
  it('stations at Varanasi are on the river', () => {
    for (const s of mockStations.slice(0, 4)) expect(nearestOnPath(RIVER_CENTRELINE, [s.longitude, s.latitude]).away, s.name).toBeLessThan(350);
  });
  it('sample zones lie where their river distances say', () => {
    for (const z of sedimentZones) {
      const middle = pointAlong(RIVER_CENTRELINE, ((z.fromKm + z.toKm) / 2) * 1000).point;
      expect(Math.min(...z.ring.map((p) => distance(p, middle)))).toBeLessThan(z.halfWidth * 2);
    }
  });
  it('finds the nearest place on a path', () => {
    const r = nearestOnPath([[0, 0], [1, 0]], [0.25, 0.01]);
    expect(r.along / distance([0, 0], [1, 0])).toBeCloseTo(0.25, 6);
    expect(r.away).toBeCloseTo(distance([0.25, 0.01], [0.25, 0]), 3);
    expect(nearestOnPath([[0, 0], [1, 0]], [2, 0]).away).toBeCloseTo(distance([1, 0], [2, 0]), 3);
  });
  it('reads latitude first', () => {
    expect(parseLatLng('25.3065, 83.0125')).toEqual([83.0125, 25.3065]);
    expect([parseLatLng('83.01'), parseLatLng('95, 10'), parseLatLng('a, b')]).toEqual([null, null, null]);
  });
});

describe('GeoJSON import', () => {
  const file = (geometry: unknown) => JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { a: 1 }, geometry }] });
  it('accepts valid features and drops the third coordinate', () => {
    const r = readGeoJSON(file({ type: 'LineString', coordinates: [[83, 25, 70], [83.1, 25.1]] }));
    expect(r.ok && r.data.features[0].geometry).toEqual({ type: 'LineString', coordinates: [[83, 25], [83.1, 25.1]] });
    expect(readGeoJSON(JSON.stringify({ type: 'Point', coordinates: [83, 25] })).ok).toBe(true);
  });
  it.each([
    ['not JSON', '{', /valid JSON/], ['another format', '{"type":"Topology"}', /geometry type/], ['projected coordinates', file({ type: 'Point', coordinates: [700000, 2800000] }), /projected/],
    ['no geometry', file(null), /no geometry/], ['text coordinates', file({ type: 'Point', coordinates: ['83', '25'] }), /not a number/], ['an empty line', file({ type: 'LineString', coordinates: [] }), /no coordinates/],
    ['an empty collection', '{"type":"FeatureCollection","features":[]}', /no features/],
  ])('refuses %s', (_, text, why) => { const r = readGeoJSON(text); expect(r.ok).toBe(false); if (!r.ok) expect(r.error).toMatch(why); });
});

describe('simulated conditions', () => {
  const hold = (c: ConditionId) => switchCondition(BASELINE, c, T0);
  it('ramps from the state in force, without a jump', () => {
    const c = hold('high');
    expect(changeAt(c, T0).waterLevel).toBe(0);
    expect(changeAt(c, T0 + RAMP_MS / 2).waterLevel).toBeCloseTo(3.2, 9);
    const back = switchCondition(c, 'baseline', T0 + RAMP_MS / 2);
    expect(changeAt(back, T0 + RAMP_MS / 2).waterLevel).toBeCloseTo(3.2, 9);
    expect(changeAt(back, T0 + 2 * RAMP_MS).waterLevel).toBe(0);
  });
  it('leaves readings from before the change alone', () => {
    const r = generateHistoricalData('STN-001', 1, 2000, T0 - 10_000)[0];
    expect(applyCondition(r, hold('high'))).toBe(r);
  });
  const settled = (c: ConditionId) => generateHistoricalData('STN-001', 30, 2000, T0 + 200_000).map((r) => applyCondition(r, hold(c)));
  it('each condition reaches limits, and the baseline reaches none', () => {
    const reached = (c: ConditionId) => station.sensors.filter((m) => settled(c).every((r) => evaluateMetric(m, r[m]) !== 'normal'));
    expect(reached('baseline')).toEqual([]);
    expect(reached('high')).toEqual(expect.arrayContaining(['waterLevel', 'discharge']));
    expect(reached('low')).toContain('lad');
    expect(reached('sediment')).toEqual(expect.arrayContaining(['turbidity', 'sedimentConcentration']));
    expect(Object.keys(CONDITIONS)).toHaveLength(4);
  });
  it('never makes a reading negative', () => { for (const r of settled('low')) for (const m of station.sensors) expect(r[m]).toBeGreaterThanOrEqual(0); });
});

describe('events', () => {
  const base = generateHistoricalData('STN-001', 1, 2000, T0)[0];
  const at = (values: number[]) => values.map((waterLevel, i) => ({ ...base, waterLevel, lad: 3.5, discharge: 1800, turbidity: 100, sedimentConcentration: 300, rainfall: 1, flowVelocity: 1, timestamp: T0 + i * 2000 }));
  it('waits until a state has held, then reports it once', () => {
    const { warning } = DEMO_THRESHOLDS.waterLevel;
    expect(detectEvents(station, at([5, warning + 1, 5, warning + 1]), {}).events).toEqual([]);
    const r = detectEvents(station, at([5, ...Array<number>(HOLD_READINGS).fill(warning + 0.5)]), {});
    expect(r.events).toMatchObject([{ metric: 'waterLevel', previous: 'normal', state: 'warning', limit: warning, acknowledged: false }]);
    expect(detectEvents(station, at(Array<number>(HOLD_READINGS).fill(warning + 0.6)), r.confirmed).events).toEqual([]);
    expect(detectEvents(station, at(Array<number>(HOLD_READINGS).fill(5)), r.confirmed).events).toMatchObject([{ state: 'normal', previous: 'warning', acknowledged: true }]);
  });
  it('a station that is not reporting is unknown, never normal', () => {
    expect(stationState(mockStations[5], {}, {}, DEMO_BOOK)).toBe('unknown');
    expect(stationState(station, {}, {}, DEMO_BOOK)).toBe('unknown');
    expect(stationState(station, { 'STN-001:lad': 'critical', 'STN-001:turbidity': 'warning' }, { 'STN-001': [base] }, DEMO_BOOK)).toBe('critical');
    expect(stationState(station, {}, { 'STN-001': [base] }, ruleBook([]))).toBe('unset');
  });
});

describe('sketched walls', () => {
  // A box channel 100 m wide with vertical-looking banks, bed at −4 m, banks at +5 m.
  const section = [{ distance: 0, elevation: 5 }, { distance: 0.001, elevation: -4 }, { distance: 99.999, elevation: -4 }, { distance: 100, elevation: 5 }];
  const reach = [{ index: 0, chainage: 0, x: 0, y: 0, nx: 0, ny: -1, section }];
  const spur: Spur = { id: 's', reachId: 'synthetic', name: 'Wall', bank: 'left', chainage: 0, length: 20, angle: 90, crest: 1, crestWidth: 3 };
  it('covers length × depth when square to the bank and above water', () => {
    const g = spurGeometry(spur, 0, reach)!;
    expect(g.projection).toBeCloseTo(20, 9);
    expect(g.areaCovered).toBeCloseTo(80, 1);
    expect(g.areaOpen).toBeCloseTo(320, 1);
    expect(g.widthCovered).toBeCloseTo(20, 1);
  });
  it('covers only up to the crest when submerged', () => {
    const g = spurGeometry({ ...spur, crest: -1 }, 0, reach)!;
    expect(g.areaCovered).toBeCloseTo(60, 1);
    expect(g.overCrest).toBe(1);
  });
  it('angled walls reach less far, and point downstream below 90°', () => {
    const g = spurGeometry({ ...spur, angle: 30 }, 0, reach)!;
    expect(g.projection).toBeCloseTo(10, 9);
    const [a, b] = spurAxis({ ...spur, angle: 30 }, g);
    expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(20, 6);
    expect(b[0] - a[0]).toBeCloseTo(20 * Math.cos(Math.PI / 6), 6); // flow is along +x in this reach
  });
  it('mirrors on the right bank, and refuses a wall that does not fit', () => {
    expect(spurGeometry({ ...spur, bank: 'right' }, 0, reach)!.areaCovered).toBeCloseTo(80, 1);
    expect(spurGeometry({ ...spur, length: 150 }, 0, reach)).toBeNull();
    expect(readSpur({ ...spur, length: 9999 })).toBeNull();
    expect(readSpur(spur)).toEqual(spur);
  });
});

describe('scenario comparison', () => {
  const datum = (name: string, value: number, unit: SiteDatum['unit']): SiteDatum => ({ id: name + value, name, value, unit, source: 'survey' });
  const make = (data: SiteDatum[]): Scenario => ({ ...createScenario('S', 's', '2026-01-01T00:00:00Z'), data });
  it('pairs by name, converts units, and does not subtract different dimensions', () => {
    const r = compareScenarios(make([datum('Width', 100, 'm'), datum('Flow', 5, 'm³/s'), datum('Only A', 1, '1')]), make([datum('width ', 0.12, 'km'), datum('Flow', 5, 'm'), datum('Only B', 2, '1')]));
    expect(r.map((x) => x.name)).toEqual(['Width', 'Flow', 'Only A', 'Only B']);
    expect(r[0].difference).toBeCloseTo(20, 9);
    expect(r.slice(1).map((x) => x.difference)).toEqual([null, null, null]);
  });
});

describe('library', () => {
  it('every equation has a source and a place it is used', () => { for (const e of EQUATIONS) { expect(e.source.length).toBeGreaterThan(5); expect(e.usedIn.length).toBeGreaterThan(0); } });
  it('the register names the formula that the map really uses', () => {
    const e = EQUATIONS.find((x) => x.id === 'geo')!, p: LngLat = [83, 25.3], q: LngLat = [83, 26.3];
    // Along a meridian the ellipsoid and the sphere differ by a third of a kilometre here, so the two cannot be confused.
    expect(Math.abs(distance(p, q) - sphereDistance(p, q))).toBeGreaterThan(300);
    expect(e.equation).toContain('Vincenty'); expect(e.source).toContain('Survey Review');
  });
  it('refuses damaged notes', () => {
    const n = { id: '1', title: 'T', source: '', text: '', tag: 'question', updatedAt: '2026-01-01' };
    expect(readNote(n)).toEqual(n);
    expect([readNote({ ...n, tag: 'x' }), readNote({ ...n, title: ' ' }), readNote(null)]).toEqual([null, null, null]);
  });
  it('depth classes meet at their limits', () => expect([-1, 0, 0.5, 1, 2.9, 4.5, 6, 20].map(depthClass)).toEqual([0, 0, 1, 2, 3, 5, 6, 6]));
});

it('finds the pages that a method cites, with every page of a short range', () => {
  expect(citedPages(['§5.7, p. 58–59', 'Eq. 3, page 57', 'pp. 60 to 62', 'Table 4', 'p. 5-400', 'p. 58'])).toEqual([5, 57, 58, 59, 60, 61, 62]);
});
