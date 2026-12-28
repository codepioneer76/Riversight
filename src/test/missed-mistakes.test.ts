/**
 * Mistakes that no other test noticed. On 27 December 2026, 240 single mistakes, such as a plus for a minus or a number that is one
 * too high, were put into the calculations one after the other. Those that got through and would have changed a result are caught here.
 */
import { expect, it } from 'vitest';
import { readSubmission } from '@/lib/api/observations';
import { DEFAULTS, FORECAST_METHODS, backtest } from '@/lib/analysis/forecast';
import { checkQuality } from '@/lib/analysis/quality';
import { newDataset } from '@/lib/datasets/dataset';
import { buffer, surface } from '@/lib/geo/analyse';
import { formatArea, formatDistance, nearestOnPath, offset, polygonArea, type LngLat } from '@/lib/geo/geodesy';
import { elevationAt } from '@/lib/section/geometry';
import { summariseGaugings } from '@/lib/hydraulics/gaugings';
import { findPulses } from '@/lib/pressure/analysis';
import { depthShapes } from '@/lib/reach/onMap';
import { levelAt, surveyReach } from '@/lib/reach/reach';
import { planPoint } from '@/lib/reach/spur';
import { calibrate } from '@/lib/river-training/lookup';
import { compare, practiceDraft, scrutinise, type MethodDraft } from '@/lib/river-training';
import { coverage, latestOf, usualStep } from '@/lib/series/archive';
import type { TelemetryReading } from '@/types/telemetry';

it('the bias of a forecast is the mean of what happened less what was said', () => {
  // On a rise of 2 a step, “no change” is 2, 4 and 6 too low.
  const b = backtest(FORECAST_METHODS[0], Array.from({ length: 100 }, (_, i) => 2 * i), { config: { ...DEFAULTS, window: 10, horizon: 3 }, every: 5 });
  b.byLead.forEach((l, i) => { for (const v of [l.bias, l.mae, l.rmse, l.low, l.high]) expect(v).toBeCloseTo(2 * (i + 1), 10); });
});
it('one single missing reading is a gap, and the usual step is the middle one of uneven steps', () => {
  expect(checkQuality([0, 1, 3, 4].map((t) => ({ t, v: Math.sin(t) })), 1, { stuckRun: 6, spikeFactor: 1e9 })).toMatchObject([{ kind: 'missing', from: 1, to: 3, detail: '1 reading missing' }]);
  expect(usualStep([0, 100, 110, 120, 130, 1130])).toBe(10); expect(usualStep([0, 7, 107, 114, 121])).toBe(7);
  expect(coverage([-5, 0, 1, 2, 99].map((t) => ({ t })), 0, 3, 1)).toBe(0.75);
  expect(latestOf([{ timestamp: 5, waterLevel: 3 }, { timestamp: 6, waterLevel: NaN }] as TelemetryReading[], 'waterLevel')).toEqual({ value: 3, at: 5 });
});
it('a place is moved to the east and to the north, not the other way, and the nearest place on a slanting line is found', () => {
  const [lng, lat] = offset([83, 25], 1000, 2000);
  expect(lng).toBeGreaterThan(83); expect(lat).toBeGreaterThan(25); expect(offset([83, 25], -1000, -2000)[1]).toBeLessThan(25);
  const from: LngLat = [83, 25], to = offset(from, 4000, 3000), middle = offset(from, 2000, 1500), aside = offset(middle, -300, 400), n = nearestOnPath([from, to], aside);
  // The nearest place is found on a plane, which is good to a few metres here.
  expect(Math.abs(n.along - 2500)).toBeLessThan(5); expect(Math.abs(n.away - 500)).toBeLessThan(1);
});
it('a buffer goes round every line of a set of lines, and a surface is worked out at the middle of each cell', () => {
  const at = (e: number, n: number) => offset([83, 25], e, n), two: GeoJSON.Feature = { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: [[at(0, 0), at(1000, 0)], [at(0, 5000), at(1000, 5000)]] } };
  const b = buffer([two], 100);
  if (!b.ok) throw new Error(b.error);
  expect(b.feature.geometry.coordinates).toHaveLength(2); expect(b.area / (2 * (1000 * 200 + Math.PI * 100 ** 2))).toBeCloseTo(1, 2);
  // Two squares of 1 km in one feature: each grows to 1.2 km with round corners.
  const square = (n: number) => [[at(0, n), at(1000, n), at(1000, n + 1000), at(0, n + 1000), at(0, n)]], m = buffer([{ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: [square(0), square(5000)] } }], 100);
  if (!m.ok) throw new Error(m.error);
  expect(m.area / (2 * (1000 ** 2 + 4 * 1000 * 100 + Math.PI * 100 ** 2))).toBeCloseTo(1, 2);
  // Two points at 0 and two at 10, east of them: whatever the power, a cell and its mirror image add up to 10.
  const s = surface([[0, 0, 0], [0, 1000, 0], [1000, 0, 10], [1000, 1000, 10]].map(([e, n, value]) => ({ at: at(e, n), value })), 2, 400);
  if (!s.ok) throw new Error(s.error);
  const mean = (l: LngLat[]) => l.slice(0, 4).reduce((t, p) => t + p[0], 0) / 4, middle = (at(0, 0)[0] + at(1000, 0)[0]) / 2;
  for (const c of s.surface.cells) { const west = mean(c.ring) < middle; if (Math.abs(mean(c.ring) - middle) > 1e-5) expect(c.value < 5).toBe(west); }
});
it('the water falls by the metres for each kilometre, and a survey is drawn about the middle of each section', () => {
  const rows = [0, 2000, 5000].flatMap((chainage) => [[0, 10], [40, 2], [100, 10]].map(([d, z]) => [chainage, d, z])), r = surveyReach(newDataset({ id: 'x', name: 'X', kind: 'reach-survey', source: 't', columns: ['chainage', 'distance', 'elevation'], rows }));
  expect(r.stations.map((s) => levelAt(r.stations, s, 8, 0.5))).toEqual([8, 7, 5.5]);
  expect(r.stations[1].centre).toBe(50);
  expect(planPoint(r.stations[1], 50)).toEqual([2000, 0]); expect(planPoint(r.stations[1], 80)).toEqual([2000, -30]);
});
it('the depth on the map is that of the ground between two surveyed points', () => {
  // A bed that falls evenly from bank to bank: the mean of all depths is the depth in the middle.
  const place = (c: number, d: number) => offset([83, 25], d, -c), rows = [0, 500].flatMap((c) => [[0, 10], [30, 7], [100, 0]].map(([d, z]) => [c, d, z, ...place(c, d)]));
  const r = surveyReach(newDataset({ id: 'y', name: 'Y', kind: 'reach-survey', source: 't', columns: ['chainage', 'distance', 'elevation', 'longitude', 'latitude'], rows }));
  const cells = depthShapes(r, 10), weight = cells.map((f) => polygonArea(f.geometry.coordinates[0] as LngLat[])), depth = cells.map((f) => Number(Object.values(f.properties!).find((v) => typeof v === 'number')));
  const all = weight.reduce((a, b) => a + b, 0);
  expect(depth.reduce((s, d, i) => s + d * weight[i], 0) / all).toBeCloseTo(5, 0);
  expect(Math.max(...depth)).toBeGreaterThan(8); expect(Math.min(...depth)).toBeLessThan(2);
});
it('gaugings: mean difference, mean size of it, and ratio', () => {
  const g = (measured: number, calculated: number) => ({ t: 0, stage: 1, measured, calculated });
  expect(summariseGaugings([g(100, 110), g(200, 190), g(400, 460)])).toEqual({ count: 3, bias: 20, mae: 80 / 3, ratio: (1.1 + 0.95 + 1.15) / 3, above: 2 });
});
it('a pulse that is still going on at the last reading is kept, and said to be cut off', () => {
  expect(findPulses([0, 5, 7].map((v, t) => ({ t, v })), 1)).toMatchObject([{ start: 0, end: 2, peak: 7, peakAt: 2, readings: 2, cut: true }]);
});
it('a clock may be a little fast, but not ten minutes', () => {
  const now = Date.parse('2026-07-01T00:00:00Z'), send = (minutes: number) => readSubmission({ station: 'OWN-1', source: 'x', nature: 'observed', readings: [{ metric: 'waterLevel', unit: 'm', value: 1, time: now + minutes * 60_000 }] }, now).ok;
  expect([-60, 0, 4, 10].map(send)).toEqual([true, true, true, false]);
});
it('a chart with both axes at an angle: the size of one pixel is the larger of its two effects', () => {
  const c = calibrate({ a: { x: 0, y: 0 }, b: { x: 100, y: 10 }, va: 0, vb: 100, log: false }, { a: { x: 0, y: 0 }, b: { x: 10, y: -100 }, va: 0, vb: 1000, log: false });
  if (!c.ok) throw new Error(c.error);
  const p = c.perPixel({ x: 50, y: 50 }); expect(p.x).toBeCloseTo(0.990099, 5); expect(p.y).toBeCloseTo(9.90099, 4);
});
it('an error exactly as large as a relative tolerance passes, and one that is larger does not', () => {
  const at = (value: number) => compare({ resultId: 'a', value: 8, unit: 'm', tolerance: { relative: 0.25 }, toleranceReason: 'Test' }, { value, unit: 'm' }).passed;
  expect([6, 10, 10.001, 5.999].map(at)).toEqual([true, true, false, false]);
});
it('equations solved together cover each other: a printed answer for one says something about its partner', () => {
  const side = (id: string, expression: string, low: string, high: string) => ({ key: id, id, name: `Side ${id}`, unit: 'm' as const, locator: 'Test', equation: expression, expression, solve: { low, high, tolerance: '1e-9', together: 'sides' } });
  const given = (id: string, name: string, unit: 'm' | 'm²') => ({ key: `p-${id}`, id, name, unit, locator: 'Test', min: '0', max: '' });
  const d: MethodDraft = {
    ...practiceDraft('pair', '2026-12-27T00:00:00.000Z'), parameters: [given('A', 'Area', 'm²'), given('d', 'Diagonal', 'm')], steps: [side('a', 'a*b - A', '0', 'sqrt(A)'), side('b', 'a^2 + b^2 - d^2', 'sqrt(A)', 'd')],
    cases: [{ key: 'c', title: 'Three and four', locator: 'Test', notes: '', inputs: { A: { value: '12', unit: 'm²' }, d: { value: '5', unit: 'm' } }, expected: [{ id: 'a', value: '3', unit: 'm', tolerance: '1e-6', relative: false, reason: 'Exact' }] }],
  };
  expect(scrutinise(d)!.results.map((r) => [r.id, r.cover])).toEqual([['a', 'compared'], ['b', 'carried']]);
});
it('there is no ground beside a surveyed section, and lengths and areas are written in the unit that fits', () => {
  const g = [[10, 5], [20, 1], [30, 5]].map(([distance, elevation]) => ({ distance, elevation }));
  expect([9.9, 10, 15, 30, 30.1].map((x) => elevationAt(g, x))).toEqual([null, 5, 3, 5, null]);
  expect([999, 1500, 25_000].map(formatDistance)).toEqual(['999 m', '1.50 km', '25.00 km']); expect([500, 25_000, 3e7].map(formatArea)).toEqual(['500 m²', '2.50 ha', '30.00 km²']);
});
