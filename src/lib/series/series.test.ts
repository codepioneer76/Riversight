import { describe, expect, it } from 'vitest';
import { mockStations } from '@/data/mockStations';
import { bookFor, readRules } from '@/data/ruleStore';
import { archiveEvents, readTimeline } from '@/hooks/telemetryStore';
import { newDataset, type Dataset, type Field } from '@/lib/datasets/dataset';
import { detectEvents, mergeRepeats, scanEvents, stateKey, type ConfirmedStates, type LimitEvent } from '@/lib/events/detect';
import { DEMO_BOOK, DEMO_RULES, judge, readRule, ruleBook, type AlertRule } from '@/lib/rules/rules';
import { AS_DRAWN, DAY, HOUR, RECORD_END, recordFor } from '@/lib/simulation/record';
import type { Station } from '@/types/station';
import { between, coverage, gaps, importedArchive, linkProblem, pointsOf, simulatedArchive, toGrid } from './archive';
import { agreement, columnSeries } from './compare';
import { guessField, toMetric } from './metricUnits';
import { chartRows, pairUp, prepare } from './prepare';

const T0 = Date.UTC(2026, 6, 1);
const level: Field = { metric: 'waterLevel', unit: 'm' };
const make = (id: string, rows: number[][], fields: Field[], stationId: string | null = 'own-1'): Dataset => newDataset({ id, name: id, kind: 'time-series', source: 'test', columns: ['time', ...fields.map((_, i) => `c${i}`)], rows, fields, stationId });
const mine = { ...mockStations[0], id: 'own-1', own: true, sensors: ['waterLevel', 'discharge'] } as Station;
const rule = (c: Partial<AlertRule> = {}): AlertRule => ({ id: 'r1', name: 'High', metric: 'waterLevel', stationIds: null, side: 'above', value: 5, severity: 'warning', hold: 2, enabled: true, basis: 'test', ...c });

describe('units', () => {
  it('convert exactly, and an unknown unit is refused', () => {
    expect(toMetric('discharge', 'ft³/s')).toBeCloseTo(0.028316846592, 12);
    expect(toMetric('waterLevel', 'ft')).toBe(0.3048);
    expect(toMetric('sedimentConcentration', 'kg/m³')).toBe(1000);
    expect(toMetric('discharge', 'ML/day')! * 86.4).toBeCloseTo(1, 12);
    for (const u of ['', 'furlong', 'toString', 'constructor']) expect(toMetric('waterLevel', u)).toBeNull();
  });
  it('are suggested from a column name only when the name states them', () => {
    expect(guessField('water_level_m')).toEqual({ metric: 'waterLevel', unit: 'm' });
    expect(guessField('Discharge (m3/s)')).toEqual({ metric: 'discharge', unit: 'm³/s' });
    expect(guessField('stage')).toEqual({ metric: 'waterLevel', unit: '' });
    expect(guessField('SSC mg/L')).toEqual({ metric: 'sedimentConcentration', unit: 'mg/L' });
    expect(guessField('remarks').metric).toBeNull();
  });
});

describe('imported archive', () => {
  it('joins datasets of one station by time, converts units and fills nothing in', () => {
    const a = importedArchive([make('a', [[T0, 10], [T0 + HOUR, NaN], [T0 + 2 * HOUR, 20]], [{ metric: 'waterLevel', unit: 'ft' }]), make('b', [[T0 + HOUR, 3], [T0 + 2 * HOUR, 4]], [{ metric: 'discharge', unit: 'm³/s' }])])!;
    expect(a.kind).toBe('imported');
    const rows = a.rows('own-1');
    expect(rows.map((r) => [r.timestamp, r.waterLevel, r.discharge])).toEqual([[T0, expect.closeTo(3.048, 9), NaN], [T0 + HOUR, NaN, 3], [T0 + 2 * HOUR, expect.closeTo(6.096, 9), 4]]);
    expect(a.metrics('own-1')).toEqual(['waterLevel', 'discharge']);
    expect([a.start, a.end]).toEqual([T0, T0 + 2 * HOUR]);
  });
  it('gives one measure of a station one source only', () => {
    const a = importedArchive([make('first', [[T0, 1]], [level]), make('second', [[T0, 9], [T0 + HOUR, 9]], [level])])!;
    expect(a.rows('own-1').map((r) => r.waterLevel)).toEqual([1]);
    expect(a.sources('own-1').map((s) => s.name)).toEqual(['first']);
  });
  it('never takes the synthetic record for dated observations', () => {
    const d = make('rec', [[0, 1], [HOUR, 2]], [level]);
    expect(linkProblem(d)).toMatch(/day numbers/);
    expect(importedArchive([d])).toBeNull();
    expect(linkProblem(make('x', [[T0, 1]], [{ metric: 'waterLevel', unit: '' }]))).toMatch(/unit/);
  });
  it('is empty until something is linked', () => { expect(importedArchive([])).toBeNull(); expect(importedArchive([make('a', [[T0, 1]], [level], null)])).toBeNull(); });
  it('changes its key with the content, the link and the version', () => {
    const d = make('a', [[T0, 1], [T0 + HOUR, 2]], [level]), key = (x: Dataset) => importedArchive([x])!.key;
    expect(new Set([key(d), key({ ...d, revision: 2 }), key({ ...d, stationId: 'own-2' })]).size).toBe(3);
  });
});

describe('simulated archive', () => {
  it('knows only the demonstration stations', () => {
    const a = simulatedArchive(AS_DRAWN);
    expect(a.rows('STN-001')).toEqual(recordFor('STN-001', AS_DRAWN));
    expect(a.rows('own-1')).toEqual([]);
    expect([a.start, a.end]).toEqual([0, RECORD_END]);
  });
});

describe('preparing a series', () => {
  const v = Array.from({ length: 72 }, (_, i) => 10 + Math.sin(i / 3) + (i % 2) * 0.05); v[30] = 90;
  const rows = importedArchive([make('a', v.map((x, i) => [T0 + i * HOUR, i > 40 && i < 46 ? NaN : x]), [level])])!.rows('own-1');
  it('leaves out only flagged readings, and only when asked', () => {
    expect(prepare(rows, 'waterLevel', HOUR, { dropFlagged: false, period: null }).points).toHaveLength(67);
    const p = prepare(rows, 'waterLevel', HOUR, { dropFlagged: true, period: null });
    expect([p.points.length, p.dropped, p.read]).toEqual([66, 1, 67]);
    expect(p.gaps).toHaveLength(2);
  });
  it('a chart draws only real values and leaves gaps empty', () => {
    const p = prepare(rows, 'waterLevel', HOUR, { dropFlagged: false, period: null }), drawn = chartRows({ v: p.points }, HOUR, 400);
    expect(drawn.filter((r) => r.v === null)).toHaveLength(5);
    expect(drawn.flatMap((r) => (r.v === null ? [] : [r.v]))).toEqual(p.points.map((x) => x.v));
    const few = chartRows({ v: p.points }, HOUR, 20), all = new Set(p.points.map((x) => x.v));
    expect(few.every((r) => r.v === null || all.has(r.v))).toBe(true);
  });
  it('coverage counts the steps that hold a reading', () => {
    expect(coverage([{ t: 0 }, { t: 1 }, { t: 3 }], 0, 3, 1)).toBe(0.75);
    expect(gaps([{ t: 0 }, { t: 1 }, { t: 3 }], 1)).toEqual([{ from: 1, to: 3 }]);
    expect(toGrid([{ t: 0, v: 1 }, { t: 0.2, v: 3 }, { t: 2, v: 5 }], 0, 2, 1)).toEqual([2, NaN, 5]);
  });
  it('pairs only equal times', () => expect(pairUp([{ t: 0, v: 1 }, { t: 1, v: 2 }], [{ t: 1, v: 8 }])).toEqual([{ t: 1, a: 2, b: 8 }]));
  it('a range includes both its ends', () => expect(between(rows, T0, T0 + 2 * HOUR)).toHaveLength(3));
});

describe('comparing datasets', () => {
  it('pairs near times once, and measures a known difference', () => {
    const a = columnSeries(make('a', Array.from({ length: 20 }, (_, i) => [T0 + i * HOUR, i]), [level]), 1);
    const b = columnSeries(make('b', Array.from({ length: 20 }, (_, i) => [T0 + i * HOUR + 60_000, (i + 0.5) * 100]), [{ metric: 'waterLevel', unit: 'cm' }]), 1);
    const x = agreement(a, b)!, y = agreement(b, a)!;
    expect([x.pairs.length, x.bias, x.mae, x.rmse].map((v) => Number(v.toFixed(9)))).toEqual([20, 0.5, 0.5, 0.5]);
    expect(y.bias).toBeCloseTo(-0.5, 9);
    expect(x.r).toBeCloseTo(1, 9);
  });
  it('does not pair readings that are far apart', () => {
    const at = (h: number) => columnSeries(make(`d${h}`, Array.from({ length: 5 }, (_, i) => [T0 + (i * 10 + h) * HOUR, i]), [level]), 1);
    expect(agreement(at(0), at(100))).toBeNull();
  });
});

describe('alert rules', () => {
  it('no rule means unset, never normal', () => {
    expect(judge([], 3).state).toBe('unset');
    expect(judge([rule()], NaN).state).toBe('unknown');
    expect([4.99, 5, 9].map((v) => judge([rule(), rule({ id: 'r2', severity: 'critical', value: 8 })], v).state)).toEqual(['normal', 'warning', 'critical']);
    expect([5, 4.99].map((v) => judge([rule({ side: 'below' })], v).state)).toEqual(['normal', 'warning']);
  });
  it('demonstration rules never judge imported data', () => {
    const s = readRules({ own: [rule()], demoOff: ['demo:lad:warning', 'nonsense'], quietHours: 6 });
    expect(bookFor(s, 'imported').rules.map((r) => r.id)).toEqual(['r1']);
    expect(bookFor(s, 'simulated').rules).toHaveLength(DEMO_RULES.length);
    expect(s).toMatchObject({ demoOff: ['demo:lad:warning'], quietHours: 6 });
  });
  it('a stored rule needs a name, a basis and a sensible limit', () => {
    expect(readRule(rule())).toEqual(rule());
    for (const bad of [{ basis: ' ' }, { name: '' }, { value: NaN }, { hold: 0 }, { hold: 2.5 }, { metric: 'x' }, { side: 'x' }, { stationIds: [] }, { id: 'demo:x' }]) expect(readRule({ ...rule(), ...bad })).toBeNull();
  });
  it('apply only to their stations', () => {
    const b = ruleBook([rule({ stationIds: ['A'] }), rule({ id: 'off', enabled: false })]);
    expect([b.for('A', 'waterLevel').length, b.for('B', 'waterLevel').length]).toEqual([1, 0]);
  });
  it('one pass over the record finds what reading by reading does', () => {
    for (const s of mockStations.filter((x) => x.status === 'active')) {
      const rows = recordFor(s.id, AS_DRAWN).slice(0, 60 * 24); let confirmed: ConfirmedStates = {}; const slow: LimitEvent[] = [];
      for (let i = 0; i < rows.length; i++) { const r = detectEvents(s, rows.slice(Math.max(0, i - 47), i + 1), confirmed, DEMO_BOOK); confirmed = r.confirmed; slow.push(...r.events); }
      expect(scanEvents(s, rows, DEMO_BOOK).map((e) => e.id).sort()).toEqual(slow.map((e) => e.id).sort());
    }
  });
  it('a gap neither starts nor ends a state', () => {
    const a = importedArchive([make('a', [4, 6, NaN, 6, 6, NaN, 4, 4].map((v, i) => [T0 + i * HOUR, v]), [level])])!;
    expect(archiveEvents(a, [mine], ruleBook([rule()])).map((e) => [(e.timestamp - T0) / HOUR, e.state, e.limit])).toEqual([[3, 'warning', 5], [7, 'normal', 5]]);
  });
  it('folds repeats inside the quiet time, and only those', () => {
    const e = (h: number, state: LimitEvent['state']): LimitEvent => ({ id: `${h}`, stationId: 'A', metric: 'lad', state, previous: 'normal', value: 1, limit: 1, ruleId: 'r', timestamp: h * HOUR, acknowledged: false });
    const all = [e(0, 'warning'), e(1, 'normal'), e(2, 'warning'), e(3, 'normal'), e(20, 'warning')];
    expect(mergeRepeats(all, 0)).toBe(all);
    expect(mergeRepeats(all, 6 * HOUR).map((x) => [x.id, x.repeats ?? 0])).toEqual([['0', 1], ['3', 0], ['20', 0]]);
    expect(stateKey('A', 'lad')).toBe('A:lad');
  });
});

describe('the clock', () => {
  it('remembers the range of imported data, and keeps the record’s own beside it', () => {
    const r = readTimeline({ mode: 'data', from: T0, to: T0 + 5 * DAY, cursor: T0 + DAY, otherSpan: { from: 10 * DAY, to: 12 * DAY, cursor: 11 * DAY } });
    expect(r).toMatchObject({ mode: 'data', from: T0, cursor: T0 + DAY, otherSpan: { from: 10 * DAY, to: 12 * DAY, cursor: 11 * DAY } });
  });
  it('a calendar range never leaks into the record', () => expect(readTimeline({ mode: 'record', from: T0, to: T0 + 5 * DAY, cursor: T0 }).to).toBeLessThanOrEqual(RECORD_END));
  it('points leave out missing readings', () => expect(pointsOf([{ ...recordFor('STN-001')[0], lad: NaN }], 'lad')).toEqual([]));
});
