import { describe, expect, it } from 'vitest';
import { mockStations } from '@/data/mockStations';
import { readIncident } from '@/data/incidentStore';
import { BUILT_IN_SCENARIOS, SCENARIO_FORMAT, importRiverScenarios, readRiverScenario, readShape } from '@/data/scenarioStore';
import { oneAtATime } from '@/features/scenarios/sensitivity';
import { applyChanges, readStationBook } from '@/data/stationStore';
import { archiveEvents, readTimeline } from '@/hooks/telemetryStore';
import { DEMO_BOOK } from '@/lib/rules/rules';
import { simulatedArchive } from '@/lib/series/archive';
import { exportTime, formatRecordTime } from '@/lib/formatters';
import { AS_DRAWN, DAY, HOUR, PLANTED_FAULTS, RECORD_DAYS, STATION_LAG, isRecordTime, recordFor, thin } from '@/lib/simulation/record';
import { DEFAULTS, FORECAST_METHODS, autoregress, backtest, fitLine, holt, skill, solve } from './forecast';
import { aggregate, episodes, exceedance, histogram, lagCorrelation } from './history';
import { QUALITY_DEFAULTS, checkQuality } from './quality';

const series = (v: number[]) => v.map((x, i) => ({ t: i * HOUR, v: x }));

describe('synthetic record', () => {
  const r = recordFor('STN-001');
  it('is hourly, reproducible and never negative', () => {
    expect(r).toHaveLength(RECORD_DAYS * 24 + 1);
    expect(r[100].timestamp).toBe(100 * HOUR);
    expect(recordFor('STN-001', { ...AS_DRAWN })).toEqual(r);
    for (const x of r) for (const m of mockStations[0].sensors) expect(x[m]).toBeGreaterThanOrEqual(0);
  });
  it('its times cannot be mistaken for dates', () => {
    expect(isRecordTime(r.at(-1)!.timestamp)).toBe(true);
    expect(isRecordTime(Date.now())).toBe(false);
    expect(formatRecordTime(37 * DAY + 6 * HOUR)).toBe('Day 37, 06:00');
    expect(exportTime(0)).toBe('Day 0, 00:00');
  });
  it('responds to its scenario in the direction the name says', () => {
    const peak = (flood: number) => Math.max(...recordFor('STN-001', { ...AS_DRAWN, flood }).map((x) => x.discharge));
    expect(peak(1.4)).toBeGreaterThan(peak(1));
    expect(peak(0)).toBeLessThan(2100);
    const top = (delay: number) => { const s = recordFor('STN-001', { ...AS_DRAWN, delay }); return s.indexOf(s.reduce((a, b) => (b.discharge > a.discharge ? b : a))); };
    expect(Math.abs(top(24) - top(0) - 24)).toBeLessThanOrEqual(6);
  });
  it('events rise and fall in pairs, and a station in maintenance raises none', () => {
    const e = archiveEvents(simulatedArchive(AS_DRAWN), mockStations, DEMO_BOOK);
    expect(e.length).toBeGreaterThan(50);
    expect(e.some((x) => x.stationId === 'STN-006')).toBe(false);
    expect(e.every((x, i) => i === 0 || x.timestamp >= e[i - 1].timestamp)).toBe(true);
  });
  it('thinning keeps both ends', () => { const t = thin(r, 100); expect(t.length).toBeLessThanOrEqual(102); expect([t[0], t.at(-1)]).toEqual([r[0], r.at(-1)]); });
});

describe('saved state', () => {
  it('repairs a damaged timeline', () => {
    expect(readTimeline('x')).toMatchObject({ mode: 'live', speed: 6, metric: 'waterLevel' });
    expect(readTimeline({ mode: 'record', from: 10 * DAY, to: 12 * DAY, cursor: 90 * DAY, speed: 999, shape: { flood: 99 } })).toMatchObject({ mode: 'record', cursor: 12 * DAY, speed: 6, shape: AS_DRAWN });
  });
  it('station changes switch off only known sensors', () => {
    const b = readStationBook({ changes: { 'STN-001': { status: 'maintenance', off: ['lad', 'nonsense'] }, nope: { status: 'active' } }, log: [{ id: '1', stationId: 'STN-001', kind: 'repair', text: 'x', at: '' }, { id: '2' }] });
    expect(b.changes).toEqual({ 'STN-001': { status: 'maintenance', off: ['lad'] } });
    expect(b.log).toHaveLength(1);
    const s = applyChanges(b.changes)[0];
    expect([s.status, s.sensors.includes('lad')]).toEqual(['maintenance', false]);
  });
  it('scenario and incident readers refuse nonsense', () => {
    for (const s of BUILT_IN_SCENARIOS) expect(readShape(s.shape)).toEqual(s.shape);
    expect(readShape({ ...AS_DRAWN, flood: 5 })).toBeNull();
    expect(readIncident({ id: 'a', title: 'T', status: 'gone' })).toBeNull();
  });
});

describe('river scenarios', () => {
  it('come back from a file with new ids, and damaged ones are left out', () => {
    const s = { id: 'a', name: 'Mine', shape: { ...AS_DRAWN, flood: 1.5 }, notes: 'why' };
    const r = importRiverScenarios(JSON.stringify({ format: SCENARIO_FORMAT, scenarios: [s, { ...s, shape: { ...AS_DRAWN, flood: 9 } }] })); if (!r.ok) throw new Error(r.error);
    expect(r.list).toEqual([{ ...s, id: expect.any(String) }]);
    expect(r.list[0].id).not.toBe('a');
    for (const bad of ['x', 'null', '{}', JSON.stringify({ format: SCENARIO_FORMAT, scenarios: [] })]) expect(importRiverScenarios(bad).ok).toBe(false);
    expect(readRiverScenario({ ...s, id: 'drawn' })).toBeNull();
  });
  it('sensitivity moves one setting at a time, inside its limits, largest effect first', () => {
    const e = oneAtATime({ flood: 1.9, sediment: 1, lowWater: 1, delay: 0 }, 0.25, (s) => 10 * s.flood + s.sediment);
    expect(e[0]).toEqual({ field: 'flood', low: { value: 1.4, result: 15 }, high: { value: 2, result: 21 } });
    expect(e[1]).toMatchObject({ field: 'sediment', low: { value: 0.5 }, high: { value: 1.5 } });
    expect(e.slice(2).every((x) => x.low.result === 20 && x.high.result === 20)).toBe(true);
  });
});

describe('quality checks', () => {
  it('finds a stuck sensor, a spike and a gap, and leaves clean data alone', () => {
    const clean = Array.from({ length: 60 }, (_, i) => 10 + Math.sin(i / 3) + (i % 2) * 0.05);
    expect(checkQuality(series(clean), HOUR, QUALITY_DEFAULTS)).toEqual([]);
    const bad = [...clean]; bad[20] = 40; for (let i = 40; i < 48; i++) bad[i] = 9;
    const gap = series(bad).filter((_, i) => i !== 30 && i !== 31);
    expect(checkQuality(gap, HOUR, QUALITY_DEFAULTS).map((f) => [f.kind, f.from / HOUR])).toEqual([['spike', 20], ['missing', 29], ['stuck', 40]]);
  });
  it('a dry rain gauge is not stuck', () => {
    expect(checkQuality(series(new Array<number>(50).fill(0)), HOUR, { ...QUALITY_DEFAULTS, zeroIsNormal: true })).toEqual([]);
  });
  it('finds every fault planted in the record, and nothing else', () => {
    const found = mockStations.filter((s) => s.status === 'active').flatMap((s) => s.sensors.flatMap((m) => checkQuality(recordFor(s.id).map((x) => ({ t: x.timestamp, v: x[m] })), HOUR, { ...QUALITY_DEFAULTS, zeroIsNormal: m === 'rainfall' }).map((f) => `${s.id} ${m} ${f.kind} ${f.from / HOUR}`)));
    expect(found.sort()).toEqual(PLANTED_FAULTS.map((f) => `${f.stationId} ${f.metric} ${f.kind} ${f.from}`).sort());
  });
});

describe('history', () => {
  it('exceedance uses rank over n + 1', () => expect(exceedance([1, 3, 2])).toEqual([{ percent: 25, value: 3 }, { percent: 50, value: 2 }, { percent: 75, value: 1 }]));
  it('a histogram counts every value once', () => { const h = histogram([0, 1, 2, 3, 4, 10], 5); expect(h.map((b) => b.count)).toEqual([2, 2, 1, 0, 1]); expect(histogram([5, 5], 3).reduce((a, b) => a + b.count, 0)).toBe(2); });
  it('groups by day, and says how much of each day was read', () => { const g = aggregate([{ t: 0, v: 1 }, { t: HOUR, v: 3 }, { t: DAY, v: 9 }], 'day', HOUR); expect(g).toMatchObject([{ t: 0, min: 1, mean: 2, max: 3, count: 2 }, { t: DAY, mean: 9 }]); expect(g[0].coverage).toBeCloseTo(2 / 24, 9); });
  it('finds a known delay', () => {
    const a = Array.from({ length: 200 }, (_, i) => Math.exp(-(((i - 80) / 12) ** 2)));
    const b = Array.from({ length: 200 }, (_, i) => Math.exp(-(((i - 87) / 12) ** 2)));
    expect(lagCorrelation(a, b, 20).best).toMatchObject({ lag: 7 });
    expect(lagCorrelation(b, a, 20).best).toMatchObject({ lag: -7 });
  });
  it('recovers the lag drawn between two stations', () => {
    const v = (id: string) => recordFor(id).map((x) => x.discharge);
    expect(Math.abs(lagCorrelation(v('STN-005'), v('STN-004'), 48).best!.lag - (STATION_LAG['STN-004'] - STATION_LAG['STN-005']))).toBeLessThanOrEqual(1);
  });
  it('separates spells and finds each peak', () => expect(episodes(series([0, 5, 7, 6, 0, 0, 9, 0]), (v) => v > 4).map((e) => [e.from / HOUR, e.to / HOUR, e.peak])).toEqual([[1, 3, 7], [6, 6, 9]]));
});

describe('forecasting', () => {
  const line = Array.from({ length: 80 }, (_, i) => 2 + 0.5 * i);
  it('least squares recovers a line, and small systems solve', () => {
    expect(fitLine([1, 3, 5])).toEqual({ slope: 2, last: 5 });
    expect(solve([[2, 1], [1, 3]], [5, 10])).toEqual([1, 3]);
    expect(solve([[1, 1], [2, 2]], [1, 2])).toBeNull();
  });
  it('a trend is followed by every method but "no change"', () => {
    const at = (id: string) => FORECAST_METHODS.find((m) => m.id === id)!.predict(line, { ...DEFAULTS, horizon: 4, window: 48 })[3];
    expect(at('persistence')).toBe(line[79]);
    expect(at('line')).toBeCloseTo(line[79] + 2, 9);
    expect(autoregress(line, 4)[3]).toBeCloseTo(line[79] + 2, 1);
    expect(holt(line, 4)[3]).toBeGreaterThan(line[79] + 0.8);
  });
  it('a constant stays constant', () => { for (const m of FORECAST_METHODS) for (const v of m.predict(new Array<number>(60).fill(7), { ...DEFAULTS, horizon: 5 })) expect(v).toBeCloseTo(7, 9); });
  it('the backtest measures a known error', () => {
    const b = backtest(FORECAST_METHODS[0], line, { config: { ...DEFAULTS, window: 10, horizon: 3 }, every: 5 });
    expect(b.byLead.map((x) => x.mae)).toEqual([0.5, 1, 1.5]);
    expect(skill(0.25, 0.5)).toBe(0.5);
  });
  it('a forecast never sees the future', () => {
    const m = FORECAST_METHODS.find((x) => x.id === 'ar')!, seen: number[] = [];
    backtest({ ...m, predict: (y, c) => { seen.push(y[y.length - 1]); return m.predict(y, c); } }, line, { config: { ...DEFAULTS, window: 24, horizon: 6 }, every: 10 });
    expect(seen).toEqual([24, 34, 44, 54, 64, 74].filter((i) => i + 6 <= 80).map((i) => line[i - 1]));
  });
});
