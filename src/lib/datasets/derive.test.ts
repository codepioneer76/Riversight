import { describe, expect, it } from 'vitest';
import { describeUnits, importTable, newDataset, readDataset, type Dataset } from './dataset';
import { applyWhatIf, derive, describeWhatIf, symbolsFor, withColumn, type Recipe } from './derive';

const H = 3_600_000, T = Date.UTC(2026, 0, 1);
const d: Dataset = newDataset({ id: 'd', name: 'Gauge', kind: 'time-series', source: 'Made up', columns: ['time', 'Level (m)', 'Q'], fields: [{ metric: 'waterLevel', unit: 'm' }, { metric: 'discharge', unit: 'm³/s' }], rows: [[T, 1, 10], [T + H, 2, NaN], [T + 2 * H, 4, 40], [T + 4 * H, 3, 30]] });
const recipe = (c: Partial<Recipe>): Recipe => ({ operation: 'formula', formula: '', column: 0, hours: 2, ...c });
const values = (c: Partial<Recipe>) => { const r = derive(d, recipe(c)); if (!r.ok) throw new Error(r.error); return r.values; };

describe('calculated columns', () => {
  it('names columns so that a formula can use them', () => expect(symbolsFor(['Level (m)', 'level m', '2nd', 'Q', 'max', 'Débit'])).toEqual(['Level_m', 'level_m_2', 'nd', 'Q', 'column_5', 'De_bit']));
  it('calculates row by row and leaves a gap where an input is missing', () => { expect(values({ formula: 'Q / Level_m' })).toEqual([10, NaN, 10, 10]); });
  it('counts results that are not numbers', () => expect(derive(d, recipe({ formula: 'sqrt(Level_m - 2)' }))).toMatchObject({ ok: true, undefinedRows: 1 }));
  it('explains a formula that cannot be used', () => {
    expect(derive(d, recipe({ formula: 'depth * 2' }))).toEqual({ ok: false, error: '“depth” is not a column. The columns are Level_m, Q.' });
    expect(derive(d, recipe({ formula: '3 + 4' }))).toMatchObject({ ok: false });
    expect(derive(d, recipe({ formula: 'Q *' }))).toMatchObject({ ok: false });
  });
  it('takes a moving mean over time, not over rows, and only once a whole period has passed', () => expect(values({ operation: 'mean', hours: 2 })).toEqual([NaN, NaN, 3, 3]));
  it('finds the change per hour across a gap, and a running total', () => {
    expect(values({ operation: 'rate', column: 0 })).toEqual([NaN, 1, 2, -0.5]);
    expect(values({ operation: 'rate', column: 1 })).toEqual([NaN, NaN, 15, -5]);
    expect(values({ operation: 'total', column: 1 })).toEqual([10, NaN, 50, 80]);
  });
  it('adds the column with a note of how it was made, which survives saving', () => {
    const r = withColumn(d, 'Ratio', { metric: null, unit: 'm²/s' }, derive(d, recipe({ formula: 'Q/Level_m' })));
    if (!r.ok) throw new Error(r.error);
    const back = readDataset(JSON.parse(JSON.stringify({ ...d, ...r.change })))!;
    expect(back.columns).toEqual(['time', 'Level (m)', 'Q', 'Ratio']);
    expect(back.fields[2]).toEqual({ metric: null, unit: 'm²/s', how: 'Q/Level_m, where Q is “Q” and Level_m is “Level (m)”' });
    expect(back.rows[1][3]).toBeNaN();
    expect(withColumn(d, 'q', { metric: null, unit: '' }, derive(d, recipe({ formula: 'Q' })))).toMatchObject({ ok: false });
    expect(withColumn({ ...d, stationId: 'S' }, 'x', { metric: 'waterLevel', unit: 'm' }, derive(d, recipe({ formula: 'Q' })))).toMatchObject({ ok: false });
  });
});

describe('what-if copies', () => {
  const all = { shiftHours: 0, from: -Infinity, to: Infinity };
  const span = { from: T, to: T + 2 * H };
  it('changes only the chosen column and period, and never the original', () => {
    const before = structuredClone(d.rows), r = applyWhatIf(d, { adjustments: [{ column: 0, factor: 2, offset: 1 }], shiftHours: 0, ...span });
    expect(r).toEqual({ ok: true, rows: [[T, 3, 10], [T + H, 5, NaN], [T + 2 * H, 9, 40], [T + 4 * H, 3, 30]], changed: 3, below: 0 });
    expect(d.rows).toEqual(before);
  });
  it('moves every time together, and counts impossible values', () => {
    expect(applyWhatIf(d, { adjustments: [], shiftHours: -6, ...span })).toMatchObject({ ok: true, rows: [[T - 6 * H, 1, 10], expect.anything(), expect.anything(), expect.anything()] });
    expect(applyWhatIf(d, { adjustments: [{ column: 0, factor: 1, offset: -3.5 }], shiftHours: 0, from: T, to: T + 9 * H })).toMatchObject({ below: 3 });
  });
  it('refuses an empty change and one that is not a number', () => {
    expect(applyWhatIf(d, { adjustments: [{ column: 0, factor: 1, offset: 0 }], shiftHours: 0, ...span })).toEqual({ ok: false, error: 'Nothing is changed yet.' });
    expect(applyWhatIf(d, { adjustments: [{ column: 0, factor: NaN, offset: 0 }], ...all, ...span })).toMatchObject({ ok: false });
  });
  it('says what was changed', () => expect(describeWhatIf(d, { adjustments: [{ column: 0, factor: 1.2, offset: -0.5 }, { column: 1, factor: 1, offset: 0 }], shiftHours: 6, ...span })).toBe('“Level (m)” × 1.2 − 0.5 m, every time 6 hours later'));
});

describe('surveys in other units', () => {
  it('converts lengths exactly and checks the result', () => {
    const r = importTable('chainage,distance,elevation\n0,0,10\n0,100,-10\n0,200,10\n1,0,10\n1,100,-10\n1,200,10\n', 'reach-survey', { chainage: 'km', distance: 'ft', elevation: 'cm' });
    expect(r).toMatchObject({ ok: true, rows: [[0, 0, 0.1], [0, 30.48, -0.1], [0, 60.96, 0.1], [1000, 0, 0.1], [1000, 30.48, -0.1], [1000, 60.96, 0.1]] });
    expect(describeUnits('reach-survey', { chainage: 'km', distance: 'ft', elevation: 'm' })).toBe('chainage from km (× 1000), distance from ft (× 0.3048)');
    expect(describeUnits('cross-section', { chainage: 'km', distance: 'm', elevation: 'm' })).toBe('');
  });
  it('leaves metres and grain sizes as they are', () => {
    expect(importTable('distance,elevation\n0,3.2\n20,-1.5\n60,2.8\n', 'cross-section')).toMatchObject({ rows: [[0, 3.2], [20, -1.5], [60, 2.8]] });
    expect(importTable('size,finer\n0.1,10\n1,90\n', 'gradation', { chainage: 'ft', distance: 'ft', elevation: 'ft' })).toMatchObject({ rows: [[0.1, 10], [1, 90]] });
  });
});
