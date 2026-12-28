/**
 * Real files, not made-up ones: a gauge record of the US Geological Survey, a file in its own format, and a surveyed reach.
 * Expected figures were worked out separately with NumPy 2 from the same file, not copied from this program.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '@/lib/analysis/forecast';
import { aggregate, exceedance } from '@/lib/analysis/history';
import { buildModel, verdict } from '@/lib/analysis/models';
import { crsOf } from '@/lib/geo/project';
import { depthShapes, positionError } from '@/lib/reach/onMap';
import { analyseNavigation } from '@/lib/reach/navigation';
import { surveyReach } from '@/lib/reach/reach';
import { importedArchive } from '@/lib/series/archive';
import { guessField } from '@/lib/series/metricUnits';
import { summarise } from '@/lib/stats';
import { INDEPENDENT } from '@/test/independent';
import { lineOf, parseCsv } from './csv';
import { importTable, newDataset } from './dataset';
import { buildSeries, guessOptions } from './timeSeries';

const read = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), 'utf8'), DAY = 86_400_000;
const table = (text: string) => { const t = parseCsv(text); if (!t.ok) throw new Error(t.error); return t.table; };

describe('Choptank River, 12 years of daily discharge', () => {
  const t = table(read('public/examples/choptank-river-daily-discharge.csv')), b = buildSeries(t, { ...guessOptions(t)!, offset: -300 }), flow = b.rows.map((r) => r[1]);
  it('is read without a fault, with month before day', () => {
    expect(b.problems).toEqual([]);
    expect(b.rows).toHaveLength(4383);
    expect(new Date(b.rows[0][0]).toISOString()).toBe('1999-10-01T05:00:00.000Z');
    expect(new Date(b.rows[4382][0]).toISOString()).toBe('2011-09-30T05:00:00.000Z');
    expect(guessField('discharge_m3s')).toEqual({ metric: 'discharge', unit: 'm³/s' });
  });
  it('gives the statistics that NumPy gives', () => {
    const s = summarise(flow)!;
    expect(s).toMatchObject({ count: 4383, min: 0.009910896, max: 246.3565634 });
    expect(s.mean).toBeCloseTo(4.593312087298425, 10); expect(s.median).toBeCloseTo(2.633466712, 10);
    expect(s.p10).toBeCloseTo(0.538020081, 8); expect(s.p90).toBeCloseTo(8.89148976, 8);
    // The largest flow, of 28 August 2011, has rank 1 of 4,383.
    expect(exceedance(flow)[0]).toEqual({ percent: 100 / 4384, value: 246.3565634 });
    const months = aggregate(b.rows.map(([time, v]) => ({ t: time, v })), 'month', DAY);
    expect(months.reduce((n, m) => n + m.count, 0)).toBe(4383);
  });
  const d = newDataset({ id: 'c', name: 'Choptank', kind: 'time-series', source: 'USGS', columns: b.columns, rows: b.rows, fields: [guessField('discharge_m3s')], stationId: 's', nature: 'observed' }), archive = importedArchive([d])!, ref = { stationId: 's', station: 'Choptank', metric: 'discharge' as const };
  it('shows a small river with the decimals it needs, and a large one with none', () => {
    expect(archive.decimals('discharge')).toBe(2);
    expect(importedArchive([{ ...d, rows: d.rows.map(([t0, v]) => [t0, v * 1000]) }])!.decimals('discharge')).toBe(0);
  });
  const model = (lags: number) => { const m = buildModel(archive, { target: ref, inputs: [ref], step: DAY, lags, horizon: 7, from: archive.start, to: archive.end, split: 0.7, simple: DEFAULTS }, 'T', 'm', ''); if (!m.ok) throw new Error(m.error); return m.model; };
  it.each([3, 14] as const)('a model with %i past days makes the same choices and the same errors on unseen years as one built separately in NumPy', (lags) => {
    const m = model(lags), want = INDEPENDENT.forecast[`${lags}`].chosen;
    expect([m.model.lambda, m.model.scale, m.result.runs]).toEqual([want.penalty, want.log ? 'log' : 'plain', want.runs]);
    want.mae.forEach((v, h) => { expect(m.result.byLead[h].mae).toBeCloseTo(v, 8); expect(m.result.byLead[h].rmse).toBeCloseTo(want.rmse[h], 8); expect(m.result.reference[h].mae).toBeCloseTo(want.still[h], 10); });
    expect(m.result.inside).toBeCloseTo(want.inside!, 10); expect(m.result.insideHigh).toBeCloseTo(want.insideHigh!, 10);
    want.rises.forEach((v, i) => { expect(m.result.rises![i].mae).toBeCloseTo(v.mae, 8); expect(m.result.rises![i].still).toBeCloseTo(v.still, 8); expect(m.result.rises![i].share).toBeCloseTo(v.share, 8); });
  });
  it('says what that model gains, and where it gains nothing: before the river rises', () => {
    const m = model(14), [day, week] = m.result.rises!;
    expect(verdict(m, 1).gain).toBeCloseTo(0.215, 2); expect(verdict(m, 7).gain).toBeCloseTo(0.3, 2);
    // Over all days the error is a fifth to a third smaller. On the tenth of the days before the greatest rises it is hardly smaller, and that tenth holds more than half of the error.
    expect(1 - day.mae / day.still).toBeCloseTo(0.094, 2); expect(1 - week.mae / week.still).toBeLessThan(0); expect(day.share).toBeGreaterThan(0.5); expect(week.share).toBeGreaterThan(0.5);
    // A band in proportion to the forecast. One of a fixed width held 32% of these readings instead of 80%.
    expect(m.result.insideHigh).toBeGreaterThan(0.7);
    expect(m.data.sources).toEqual([{ name: 'Choptank', source: 'USGS', nature: 'observed' }]);
  });
  it('chooses the scale by the validation years alone, and values that reach zero keep it from using logarithms', () => {
    const flat = importedArchive([{ ...d, rows: d.rows.map(([t0, v], i) => [t0, i === 50 ? 0 : v]) }])!, m = buildModel(flat, { target: ref, inputs: [ref], step: DAY, lags: 3, horizon: 7, from: flat.start, to: flat.end, split: 0.7, simple: DEFAULTS }, 'T', 'm', '');
    expect(m.ok && m.model.model.scale).toBe('plain');
    // The test years are different, the choice is not.
    const cut = buildModel(importedArchive([{ ...d, rows: d.rows.map(([t0, v], i) => [t0, i > 3100 ? v * 3 : v]) }])!, { target: ref, inputs: [ref], step: DAY, lags: 3, horizon: 7, from: archive.start, to: archive.end, split: 0.7, simple: DEFAULTS }, 'T', 'm', '');
    expect(cut.ok && [cut.model.model, cut.model.validation]).toEqual([model(3).model, model(3).validation]);
  });
});

describe('a file as the US Geological Survey sends it', () => {
  const t = table(read('src/test/data/usgs-daily.rdb'));
  it('is read past its remarks and the line that says how wide the columns are', () => {
    expect(t.header).toEqual(['agency_cd', 'site_no', 'datetime', '01_00060_00003', '01_00060_00003_cd']);
    expect(t.rows).toHaveLength(31);
    expect(t.rows[0]).toEqual(['USGS', '02177000', '2012-09-01', '191', 'A']);
    expect(t.above).toBe(23); expect(lineOf(t, 0)).toBe(25);
    const b = buildSeries(t, { ...guessOptions(t)!, use: [3] });
    expect(b.problems).toEqual([]); expect(b.rows[17][1]).toBe(1470);
  });
  it('a header behind a # is still the header', () => {
    expect(table('# made by a logger\n#time,level\n2026-07-01T00:00Z,5\n')).toEqual({ header: ['time', 'level'], rows: [['2026-07-01T00:00Z', '5']], above: 1 });
    expect(table('time,level\n2026-07-01T00:00Z,5\n').above).toBeUndefined();
  });
});

it('the White River survey is read as it is: 61 sections with positions that fit their distances', () => {
  const r = importTable(read('public/examples/white-river-muncie-sections.csv'), 'reach-survey', undefined, crsOf('32616'));
  if (!r.ok) throw new Error(JSON.stringify(r.problems));
  const reach = surveyReach(newDataset({ id: 'w', name: 'White River', kind: 'reach-survey', source: 'HEC-RAS example', columns: r.columns, rows: r.rows }));
  expect(reach.stations).toHaveLength(61);
  expect(reach.length).toBeCloseTo(4711.78, 6);
  expect(positionError(reach)).toBeLessThan(5);
  expect(depthShapes(reach, 287).length).toBeGreaterThan(100);
  // With a level surface the upper sections are dry or the lower ones drowned. With the fall of the river they are alike.
  const depths = (fall: number) => analyseNavigation(reach.stations, 10, 0, 287, fall)!.profile.map((p) => p.depth), spread = (d: number[]) => Math.max(...d) - Math.min(...d);
  expect(spread(depths(1))).toBeLessThan(spread(depths(0)));
  const last = reach.stations.length - 1;
  expect(depths(0)[last] - depths(1)[last]).toBeCloseTo(4.71178, 6);
  expect(depths(0)[0]).toBe(depths(1)[0]);
});
