import { describe, expect, it } from 'vitest';
import { nearestStation, surveyReach } from '@/lib/reach/reach';
import { datumFrom } from '@/features/river-training/CaseData';
import { compareGaugings, gaugingColumns, summariseGaugings } from '@/lib/hydraulics/gaugings';
import { sectionDischarge } from '@/lib/hydraulics/hds4';
import { sectionProperties } from '@/lib/section/geometry';
import { reachChange } from '@/lib/reach/change';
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
  it('change between two surveys is area at shared sections, joined along the reach', () => {
    const at = (bed: number, list: number[]) => surveyReach(survey('chainage,distance,elevation\n' + list.flatMap((c) => [`${c},0,10`, `${c},10,${bed}`, `${c},20,10`]).join('\n')));
    const c = reachChange(at(0, [0, 100, 200]), at(1, [0, 100, 300]));
    // Raising the point of a triangle 20 m wide by 1 m adds 10 m².
    expect(c.points.map((p) => [p.chainage, p.risen, p.lowered])).toEqual([[0, 10, 0], [100, 10, 0]]);
    expect([c.risen, c.lowered, c.unmatched]).toEqual([1000, 0, 2]);
  });
  it('says which section is wrong', () => {
    expect(importTable('chainage,distance,elevation\n0,0,1\n0,5,0\n0,9,1\n50,0,1\n50,0,0\n50,9,1\n', 'reach-survey')).toMatchObject({ ok: false, problems: [{ message: expect.stringContaining('Section at 50 m') }] });
    expect(importTable('chainage,distance,elevation\n0,0,1\n0,5,0\n0,9,1\n', 'reach-survey').ok).toBe(false);
  });
  it('a stored survey that breaks the rules is not used', () => { const d = survey(KINDS['reach-survey'].example); expect(readDataset(d)).not.toBeNull(); expect(readDataset({ ...d, rows: d.rows.slice(0, 4) })).toBeNull(); });
  it('reads back a time from the 90-day record', () => expect(importTable('time,v\n"Day 2, 06:00",1\n"Day 2, 07:00",2\n', 'time-series')).toMatchObject({ ok: true, rows: [[194_400_000, 1], [198_000_000, 2]] }));
});

describe('a value for an engineering case', () => {
  it('carries its source, and needs a unit the studio knows', () => {
    const d = newDataset({ id: 'g', name: 'Gauge', kind: 'time-series', source: 't', columns: ['time', 'level_cm'], rows: [[1, 200], [2, NaN], [3, 350]], fields: [{ metric: 'waterLevel', unit: 'cm' }], nature: 'observed' });
    expect(datumFrom(d, 1, 'max', 'x')).toEqual({ id: 'x', name: 'Highest of level_cm', value: 3.5, unit: 'm', source: 'Gauge, version 1, 2 readings, observed' });
    expect(datumFrom({ ...d, fields: [{ metric: null, unit: '' }] }, 1, 'max', 'x')).toBeNull();
  });
});

describe('measured against calculated discharge', () => {
  const box = [{ distance: 0, elevation: 105 }, { distance: 1, elevation: 100 }, { distance: 11, elevation: 100 }, { distance: 12, elevation: 105 }];
  const d = newDataset({ id: 'g', name: 'G', kind: 'time-series', source: 't', columns: ['time', 'h', 'q'], rows: [[1, 200, 50], [2, 700, 50], [3, NaN, 50], [4, -100, 50], [5, 300, 90]], fields: [{ metric: 'waterLevel', unit: 'cm' }, { metric: 'discharge', unit: 'm³/s' }] });
  it('uses the gauge zero and counts what it leaves out', () => {
    const r = compareGaugings(d, box, 0.03, 0.001, 100);
    expect(r).toMatchObject({ below: 1, above: 1, missing: 1 });
    const p = sectionProperties(box, 102);
    expect(r.list[0]).toEqual({ t: 1, stage: 102, measured: 50, calculated: sectionDischarge(p.area, p.hydraulicRadius, 0.03, 0.001) });
    expect(summariseGaugings(r.list)!.count).toBe(2);
    expect(gaugingColumns({ ...d, fields: [{ metric: 'waterLevel', unit: '' }, d.fields[1]] })).toBeNull();
  });
});
