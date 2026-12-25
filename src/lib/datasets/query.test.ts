import { describe, expect, it } from 'vitest';
import { nearestStation, surveyReach } from '@/lib/reach/reach';
import { analyseNavigation } from '@/lib/reach/navigation';
import { KINDS, importTable, newDataset, readDataset, type Dataset } from './dataset';
import { filterRows, sortRows } from './query';

const rows = [[1, 5], [2, 3], [3, 9], [4, 3]];
describe('dataset query', () => {
  it('keeps rows that pass every filter, in order', () => {
    expect(filterRows(rows, [{ column: 1, operator: 'atLeast', value: 3 }, { column: 1, operator: 'below', value: 9 }])).toEqual([[1, 5], [2, 3], [4, 3]]);
    expect(filterRows(rows, [{ column: 1, operator: 'not', value: 3 }])).toEqual([[1, 5], [3, 9]]);
  });
  it('sorts a copy, and equal values keep their order', () => {
    expect(sortRows(rows, { column: 1, descending: false }).map((r) => r[0])).toEqual([2, 4, 1, 3]);
    expect(rows[0]).toEqual([1, 5]);
  });
  it('puts missing values last in both directions, and never lets one pass a filter', () => {
    const gaps = [[1, NaN], [2, 5], [3, 1]];
    expect(sortRows(gaps, { column: 1, descending: false }).map((r) => r[0])).toEqual([3, 2, 1]);
    expect(sortRows(gaps, { column: 1, descending: true }).map((r) => r[0])).toEqual([2, 3, 1]);
    for (const operator of ['atLeast', 'atMost', 'above', 'below', 'equals', 'not'] as const) expect(filterRows(gaps, [{ column: 1, operator, value: 99 }]).some((r) => Number.isNaN(r[1]))).toBe(false);
  });
});

const survey = (csv: string): Dataset => { const r = importTable(csv, 'reach-survey'); if (!r.ok) throw new Error(r.problems[0].message); return newDataset({ id: 'x', name: 'S', kind: 'reach-survey', source: 'test', columns: r.columns, rows: r.rows }); };
describe('reach survey', () => {
  it('every example in the import form is valid', () => { for (const k of Object.keys(KINDS) as Array<keyof typeof KINDS>) expect(importTable(KINDS[k].example, k).ok).toBe(true); });
  it('becomes a reach with sections in order, at any height reference', () => {
    const r = surveyReach(survey('chainage,distance,elevation\n500,0,104\n500,50,98\n500,100,103\n0,10,105\n0,60,99\n0,110,104.5\n'));
    expect(r.stations.map((s) => s.chainage)).toEqual([0, 500]);
    expect(r).toMatchObject({ length: 500, spacing: 500, bed: [98, 105], stage: [98, 104.5], start: 103, width: 100 });
    expect(r.stations[0].mesh).toHaveLength(41);
    expect(nearestStation(r.stations, 260)).toBe(1);
    // At chainage 0 the bed falls 6 m in 50 m and rises 5.5 m in 50 m. A 10 m channel fits where both sides are h above the lowest point: h/0.12 + h/0.11 = 10.
    expect(analyseNavigation(r.stations, 10, 2, 103)!.controlling.depth).toBeCloseTo(4 - 10 / (1 / 0.12 + 1 / 0.11), 9);
  });
  it('says which section is wrong', () => {
    expect(importTable('chainage,distance,elevation\n0,0,1\n0,5,0\n0,9,1\n50,0,1\n50,0,0\n50,9,1\n', 'reach-survey')).toMatchObject({ ok: false, problems: [{ message: expect.stringContaining('Section at 50 m') }] });
    expect(importTable('chainage,distance,elevation\n0,0,1\n0,5,0\n0,9,1\n', 'reach-survey').ok).toBe(false);
  });
  it('a stored survey that breaks the rules is not used', () => { const d = survey(KINDS['reach-survey'].example); expect(readDataset(d)).not.toBeNull(); expect(readDataset({ ...d, rows: d.rows.slice(0, 4) })).toBeNull(); });
  it('reads back a time from the 90-day record', () => expect(importTable('time,v\n"Day 2, 06:00",1\n"Day 2, 07:00",2\n', 'time-series')).toMatchObject({ ok: true, rows: [[194_400_000, 1], [198_000_000, 2]] }));
});
