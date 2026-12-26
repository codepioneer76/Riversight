import { fixed } from './formatters';
import { describe, expect, it } from 'vitest';
import { RIVER_CENTRELINE, RIVER_LENGTH, sedimentZones } from '@/data/riverGeoJSON';
import { importTable, readDataset } from './datasets/dataset';
import { parseCsv, toCsv } from './datasets/csv';
import { distance, formatDms, offset, pointAlong, polygonArea, sphereDistance } from './geo/geodesy';
import { HYDRAULIC_CASES, HYDRAULIC_METHODS, UNIFORM_FLOW, sectionDischarge } from './hydraulics/hds4';
import { analyseNavigation, bestChannel } from './reach/navigation';
import { REACH_LENGTH, syntheticReach } from './reach/syntheticReach';
import { checkDefinition, runCalculation, verifyCase } from './river-training';
import { sectionChange, sectionProperties, type GroundPoint } from './section/geometry';
import { gradationSummary, checkGradation, percentileSize } from './sediment/gradation';
import { coveredTime, loadSeries, sedimentLoad, toTonnesPerDay } from './sediment/load';
import { correlation, summarise } from './stats';

const g = (...p: Array<[number, number]>): GroundPoint[] => p.map(([d, e]) => ({ distance: d, elevation: e }));

describe('geodesy', () => {
  it('matches known distances', () => {
    // One degree of the meridian from the equator, WGS 84: 110,574.3 to 110,574.4 m.
    expect(distance([0, 0], [0, 1])).toBeCloseTo(110_574.39, 1);
    // One degree along the equator is a π/180 of the semi-major axis.
    expect(distance([10, 0], [11, 0])).toBeCloseTo((6_378_137 * Math.PI) / 180, 3);
    expect(sphereDistance([0, 0], [0, 1])).toBeCloseTo(111_195, 0);
    // Almost opposite places, where the formula does not converge, still get an answer.
    expect(distance([0, 0], [179.7, 0.5]) / 1000).toBeGreaterThan(19_900);
    expect(distance([83, 25], [83, 25])).toBe(0);
    expect(distance([83, 25.3], offset([83, 25.3], 300, 400))).toBeCloseTo(500, 0);
  });
  it('measures a one-kilometre square, open or closed', () => {
    const o: [number, number] = [83, 25.3];
    const ring = [o, offset(o, 1000, 0), offset(o, 1000, 1000), offset(o, 0, 1000)];
    expect(polygonArea(ring) / 1e6).toBeCloseTo(1, 3);
    expect(polygonArea([...ring, o])).toBeCloseTo(polygonArea(ring), 6);
    // The whole globe, as eight octants: 510,065,622 km² for WGS 84.
    expect((8 * polygonArea([[0, 0], [90, 0], [90, 90], [0, 90]])) / 1e12).toBeCloseTo(510.065622, 5);
  });
  it('writes degrees, minutes and seconds', () => expect(formatDms([83.0125, -25.99999999])).toBe('26° 00′ 00.0″ S, 83° 00′ 45.0″ E'));
  it('keeps the traced river and its zones consistent', () => {
    expect(RIVER_LENGTH / 1000).toBeGreaterThan(34);
    expect(RIVER_LENGTH / 1000).toBeLessThan(37);
    expect(pointAlong(RIVER_CENTRELINE, 1e9).point).toEqual(RIVER_CENTRELINE.at(-1));
    for (const z of sedimentZones) expect(z.toKm * 1000).toBeLessThan(RIVER_LENGTH);
  });
});

describe('section geometry', () => {
  const trapezoid = g([0, 3], [6, 0], [8, 0], [14, 3]);
  it('is exact for a trapezoid 2 m wide with 2:1 sides', () => {
    const s = sectionProperties(trapezoid, 0.5);
    expect(s.area).toBeCloseTo(1.5, 12);
    expect(s.wettedPerimeter).toBeCloseTo(2 + Math.sqrt(5), 12);
    expect(s.topWidth).toBeCloseTo(4, 12);
    expect(s.overflowsSurvey).toBe(false);
  });
  it('is zero when dry, and reports water beyond the survey', () => {
    expect(sectionProperties(trapezoid, -1)).toMatchObject({ area: 0, wettedPerimeter: 0, hydraulicRadius: 0, maxDepth: 0 });
    expect(sectionProperties(trapezoid, 3.1).overflowsSurvey).toBe(true);
  });
  it('handles two channels split by a bar', () => {
    expect(sectionProperties(g([0, 1], [1, -1], [2, 1], [3, -1], [4, 1]), 0).area).toBeCloseTo(1, 12);
  });
  it('splits change into deposition and erosion where the surveys cross', () => {
    const c = sectionChange(g([0, 0], [5, 0], [10, 0]), g([0, 1], [5, 0], [10, -1]))!;
    expect(c).toMatchObject({ from: 0, to: 10 });
    expect(c.deposition).toBeCloseTo(2.5, 12);
    expect(c.erosion).toBeCloseTo(2.5, 12);
    expect(sectionChange(g([0, 0], [1, 1], [2, 0]), g([5, 0], [6, 0], [7, 0]))).toBeNull();
  });
});

describe('least available depth', () => {
  const v = g([0, 0], [50, -5], [100, 0]);
  it('centres a channel in a symmetrical V', () => {
    const c = bestChannel(v, 20, 0)!;
    expect(c.depth).toBeCloseTo(4, 9);
    expect(c.from).toBeCloseTo(40, 6);
  });
  it('never does better than a brute-force search on the synthetic reach', () => {
    for (const s of syntheticReach.filter((_, i) => i % 10 === 0)) {
      const best = bestChannel(s.section, 60, 0)!;
      let brute = -Infinity;
      for (let from = 0; from <= 300; from += 0.5) {
        const inside = s.section.filter((p) => p.distance > from && p.distance < from + 60).map((p) => p.elevation);
        const end = (x: number) => { const i = Math.max(1, s.section.findIndex((p) => p.distance >= x)); const [a, b] = [s.section[i - 1], s.section[i]]; return a.elevation + ((b.elevation - a.elevation) * (x - a.distance)) / (b.distance - a.distance); };
        brute = Math.max(brute, -Math.max(...inside, end(from), end(from + 60)));
      }
      expect(best.depth).toBeGreaterThanOrEqual(brute - 1e-9);
      expect(best.depth).toBeLessThan(brute + 0.05);
    }
  });
  it('rises metre for metre with the stage, and refuses an impossible width', () => {
    const a = analyseNavigation(syntheticReach, 60, 2.5, 0)!, b = analyseNavigation(syntheticReach, 60, 2.5, 1)!;
    expect(b.controlling.depth - a.controlling.depth).toBeCloseTo(1, 9);
    expect(a.controlling.depth).toBe(Math.min(...a.profile.map((p) => p.depth)));
    expect(b.available).toBeGreaterThanOrEqual(a.available);
    expect(a.shortfalls.every((s) => s.to <= REACH_LENGTH && s.least < 2.5)).toBe(true);
    expect(analyseNavigation(syntheticReach, 1000, 2.5, 0)).toBeNull();
  });
});

describe('HDS-4 hydraulics', () => {
  it.each(HYDRAULIC_METHODS)('$id is fully traceable', (m) => expect(() => checkDefinition(m)).not.toThrow());
  it.each(HYDRAULIC_CASES)('reproduces $id', (c) => {
    const r = verifyCase(HYDRAULIC_METHODS.find((m) => m.id === c.methodologyId)!, c);
    expect(r.comparisons.filter((x) => !x.passed)).toEqual([]);
    expect(r.outcome).toBe('passed');
  });
  it('agrees with the section tools for the same trapezoid', () => {
    const s = sectionProperties(g([0, 3], [6, 0], [8, 0], [14, 3]), 0.5);
    const r = runCalculation(UNIFORM_FLOW, HYDRAULIC_CASES[0].inputs);
    if (r.status !== 'completed') throw new Error(r.status);
    expect(sectionDischarge(s.area, s.hydraulicRadius, 0.02, 0.003)).toBeCloseTo(r.outputs.Q.value, 10);
  });
});

describe('sediment', () => {
  it('converts concentration and discharge to load', () => {
    expect(sedimentLoad(350, 1800)).toBe(630);
    expect(toTonnesPerDay(1)).toBe(86.4);
  });
  it('accumulates by the trapezoidal rule', () => {
    const rows = [0, 1, 2, 10, 11].map((h) => ({ timestamp: h * 3_600_000, sedimentConcentration: h === 1 ? NaN : 1000, discharge: 1 }));
    // 1 kg/s for one hour is 3.6 t. The missing value and the long gap are passed over.
    expect(loadSeries(rows, 3 * 3_600_000).at(-1)!.cumulative).toBeCloseTo(3 * 3.6, 9);
    expect(coveredTime(loadSeries(rows, 3 * 3_600_000), 3 * 3_600_000)).toBe(3 * 3_600_000);
    const s = loadSeries([0, 1000, 2000].map((timestamp) => ({ timestamp, sedimentConcentration: 1000, discharge: 2000 })));
    expect(s.at(-1)!.cumulative).toBeCloseTo(4, 12);
  });
  it('interpolates grain size on a logarithmic scale and never extrapolates', () => {
    const p = [{ size: 0.1, finer: 0 }, { size: 1, finer: 100 }];
    expect(percentileSize(p, 50)).toBeCloseTo(Math.sqrt(0.1), 12);
    expect(percentileSize([{ size: 0.1, finer: 20 }, { size: 1, finer: 80 }], 10)).toBeNull();
    expect(gradationSummary(p).uniformity).toBeCloseTo(10 ** 0.5, 9);
    expect(checkGradation([{ size: 1, finer: 50 }, { size: 2, finer: 40 }])).toMatch(/cannot fall/);
  });
});

describe('statistics', () => {
  it('summarises and correlates', () => {
    expect(summarise([1, 2, 3, 4])).toMatchObject({ mean: 2.5, median: 2.5, min: 1, max: 4 });
    expect(summarise([1, 2, 3, 4])!.sd).toBeCloseTo(1.2909944, 6);
    expect(summarise([])).toBeNull();
    expect(correlation([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 12);
    expect(correlation([1, 1, 1], [1, 2, 3])).toBeNull();
  });
});

describe('data import', () => {
  it('reads quoted, semicolon and BOM files', () => {
    expect(parseCsv('\uFEFFa;b\n"x;1";"say ""hi"""\n')).toEqual({ ok: true, table: { header: ['a', 'b'], rows: [['x;1', 'say "hi"']] } });
    expect(parseCsv('a,b\n"open,1').ok).toBe(false);
  });
  it('accepts valid files of each kind', () => {
    const t = importTable('time,level\n2026-07-01T00:00Z,5\n2026-07-01T01:00Z,6', 'time-series');
    expect(t).toMatchObject({ ok: true, columns: ['time', 'level'] });
    expect(importTable('Elevation,Distance\n1,0\n-2,10\n1,20', 'cross-section')).toEqual({ ok: true, columns: ['Distance', 'Elevation'], rows: [[0, 1], [10, -2], [20, 1]] });
  });
  it('rejects the whole file and names each bad row', () => {
    const r = importTable('time,level\n2026-07-01,5\nyesterday,6\n2026-07-02,abc\n2026-07-01,7', 'time-series');
    if (r.ok) throw new Error('accepted');
    expect(r.problems.map((p) => p.row)).toEqual([3, 4, 5]);
    expect(importTable('distance,elevation\n0,1\n0,2\n5,1', 'cross-section').ok).toBe(false);
    expect(importTable('size,percent\n1,2', 'gradation').ok).toBe(false);
  });
  it('writes CSV that spreadsheets cannot execute', () => {
    expect(toCsv(['n', 'v'], [['=HYPERLINK("x")', -1]])).toBe('n,v\r\n"\'=HYPERLINK(""x"")",-1\r\n');
  });
  it('drops damaged stored data', () => {
    const d = { id: '1', name: 'n', kind: 'gradation', source: 's', columns: ['size', 'finer'], rows: [[0.1, 5], [0.5, 60], [2, 100]], importedAt: 'x' };
    expect(readDataset(d)).toMatchObject(d);
    expect(readDataset(d)).toMatchObject({ nature: 'unstated', stationId: null, revision: 1 });
    expect(readDataset({ ...d, rows: [[1]] })).toBeNull();
    expect(readDataset({ ...d, kind: 'toString' })).toBeNull();
  });
});

describe('numbers on screen', () => {
  it('shows no minus sign before nothing, and a dash for a missing reading', () => expect([fixed(-0.0004, 3), fixed(-0.4, 0), fixed(-0.0006, 3), fixed(-10, 1), fixed(0, 2), fixed(NaN, 2)]).toEqual(['0.000', '0', '-0.001', '-10.0', '0.00', '–']));
});
