import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { mockStations } from '@/data/mockStations';
import { newDataset, type Dataset } from '@/lib/datasets/dataset';

/**
 * The store behind every workspace, opened fresh each time as a browser does. What matters most: imported readings are never mixed
 * with simulated ones, only the user's rules judge them, and nothing simulated is shown while saved data is still being read.
 */
const T = Date.UTC(2026, 5, 1), H = 3_600_000, [A, B] = mockStations;
const flood = (id: string, more: Partial<Dataset> = {}) => newDataset({ id, name: id, kind: 'time-series', source: 'Gauge owner', columns: ['time', 'level'], rows: Array.from({ length: 200 }, (_, i) => [T + i * H, i > 100 && i < 120 ? 12 : 5]), fields: [{ metric: 'waterLevel', unit: 'm' }], nature: 'observed', stationId: A.id, ...more });
const rule = { id: 'r1', name: 'High', metric: 'waterLevel' as const, stationIds: null, side: 'above' as const, value: 10, severity: 'warning' as const, hold: 1, enabled: true, basis: 'Owner' };
async function fresh() {
  vi.resetModules();
  const [t, d, r, s, l, use, v] = await Promise.all([import('./telemetryStore'), import('@/data/datasetStore'), import('@/data/ruleStore'), import('@/data/stationStore'), import('@/data/alertLogStore'), import('./useTelemetry'), import('@/data/versionStore')]);
  return { store: t.telemetryStore, get: () => t.telemetryStore.getSnapshot(), ...t, ...d, ...r, ...s, ...l, ...use, ...v };
}
let stop = () => {};
afterEach(async () => { stop(); stop = () => {}; vi.useRealTimers(); const { datasetCollection } = await import('@/data/datasetStore'); await datasetCollection.ready(); await datasetCollection.replace([]); localStorage.clear(); });

describe('imported data on screen', () => {
  it('stands alone: only its stations, its rows and the user’s rules', async () => {
    const x = await fresh(); stop = x.store.subscribe(() => {});
    await x.datasetCollection.ready();
    x.store.setMode('data'); expect(x.get().mode).toBe('live'); // nothing to show yet
    await act(async () => { await x.addDataset(flood('a')); });
    expect(x.get().hasData).toBe(true);
    x.saveRule(rule); x.store.setMode('data');
    expect(x.get()).toMatchObject({ mode: 'data', stations: [{ id: A.id, sensors: ['waterLevel'] }], cursor: T + 199 * H });
    expect(x.get().archive.rows(B.id)).toEqual([]);
    // One crossing up and one back, both from the user's own rule.
    expect(x.get().events.map((e) => [e.state, new Date(e.timestamp).toISOString()])).toEqual([['normal', new Date(T + 120 * H).toISOString()], ['warning', new Date(T + 101 * H).toISOString()]]);
    const label = renderHook(() => x.useDataLabel('Simulated')).result.current;
    expect(label).toEqual({ kind: 'imported', text: '1 station, 1 dataset, stated by you to be observations. Not checked by RIVERSIGHT.' });
    // The simulated views never list it.
    x.store.setMode('record'); expect(x.get().archive.kind).toBe('simulated');
    expect(renderHook(() => x.useDataLabel('Made up')).result.current).toEqual({ kind: 'simulated', text: 'Made up' });
  });
  it('opens again where it was, and shows nothing simulated as the user’s data while it is being read', async () => {
    let x = await fresh(); stop = x.store.subscribe(() => {});
    await act(async () => { await x.addDataset(flood('a')); });
    x.store.setMode('data'); x.store.setRange(T, T + 50 * H); x.store.seek(T + 20 * H);
    stop();
    x = await fresh(); stop = x.store.subscribe(() => {});
    expect(x.get()).toMatchObject({ waiting: true, mode: 'record' });
    await waitFor(() => expect(x.get().waiting).toBe(false));
    expect(x.get()).toMatchObject({ mode: 'data', from: T, to: T + 50 * H, cursor: T + 20 * H });
  });
  it('follows its newest reading when the clock stood there, and stays put when it did not', async () => {
    const x = await fresh(); stop = x.store.subscribe(() => {});
    await act(async () => { await x.addDataset(flood('a')); }); x.store.setMode('data');
    const longer = flood('a').rows.concat([[T + 200 * H, 5]]);
    await act(async () => { await x.changeDataset('a', { rows: longer }, 'More'); });
    expect(x.get().cursor).toBe(T + 200 * H);
    x.store.seek(T + 60 * H);
    await act(async () => { await x.changeDataset('a', { rows: longer.concat([[T + 201 * H, 5]]) }, 'More'); });
    expect(x.get().cursor).toBe(T + 60 * H);
  });
  it('gives way to the record when its last dataset is unlinked, and opens on a measure that it has', async () => {
    const x = await fresh(); stop = x.store.subscribe(() => {});
    await act(async () => { await x.addDataset(flood('a', { fields: [{ metric: 'discharge', unit: 'm³/s' }] })); }); x.store.setMode('data');
    expect(x.get().metric).toBe('discharge');
    await act(async () => { await x.linkDataset('a', null); });
    expect(x.get()).toMatchObject({ mode: 'record', hasData: false, playing: false });
  });
  it('shows no current reading once the last one is old', async () => {
    const x = await fresh(); stop = x.store.subscribe(() => {});
    const gap = flood('a', { rows: [...flood('a').rows.slice(0, 50), ...flood('a').rows.slice(150)] });
    await act(async () => { await x.addDataset(gap); }); x.store.setMode('data');
    x.store.seek(T + 50 * H); expect(renderHook(() => x.useTelemetry(A.id)).result.current.current?.timestamp).toBe(T + 49 * H);
    x.store.seek(T + 100 * H); expect(renderHook(() => x.useTelemetry(A.id)).result.current.current).toBeNull();
  });
  it('remembers events that were handled, and sets aside those that are shelved', async () => {
    let x = await fresh(); stop = x.store.subscribe(() => {});
    await act(async () => { await x.addDataset(flood('a')); }); x.saveRule(rule); x.store.setMode('data');
    const [back, up] = x.get().events;
    act(() => { x.store.acknowledge([up.id]); x.store.resolve([back.id]); });
    expect(x.get().events.map((e) => [e.acknowledged === true, e.resolved === true])).toEqual([[true, true], [true, false]]);
    expect(x.alertLogStore.getSnapshot().log.map((l) => l.action)).toEqual(['resolved', 'acknowledged']);
    act(() => { x.shelve({ scope: 'data', stationId: A.id, metric: 'waterLevel', from: T, until: T + 1000 * H, reason: 'Repair' } as never, 'Level'); });
    expect(x.get().events.every((e) => e.shelved)).toBe(true);
    stop(); x = await fresh(); stop = x.store.subscribe(() => {});
    await waitFor(() => expect(x.get().mode).toBe('data'));
    expect(x.get().events.map((e) => e.resolved === true)).toEqual([true, false]);
  });
});

describe('the simulated views', () => {
  it('run, pause, change condition and scan again when a rule changes', async () => {
    vi.useFakeTimers({ now: T, toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
    const x = await fresh(); stop = x.store.subscribe(() => {});
    const n = x.get().history[A.id].length; expect(n).toBeGreaterThan(5);
    x.store.setLive(false); const last = x.get().history[A.id].at(-1)!.timestamp;
    vi.advanceTimersByTime(20_000); expect(x.get().history[A.id].at(-1)!.timestamp).toBe(last);
    // The gap is filled when it runs again.
    x.store.setLive(true); expect(x.get().history[A.id].at(-1)!.timestamp).toBeGreaterThan(last);
    x.store.setCondition('high'); x.store.setLive(true);
    const everything = { ...rule, id: 'low', value: -1000 };
    act(() => { x.saveRule(everything); });
    expect(x.get().events.filter((e) => e.state === 'warning').length).toBeGreaterThan(0);
    act(() => { x.store.resolve([x.get().events[0].id]); }); expect(x.get().events[0].resolved).toBe(true);
    // A station that is switched off reports nothing.
    act(() => { x.changeDemo(A.id, { status: 'inactive' }); }); vi.advanceTimersByTime(10_000);
    expect(x.get().history[A.id]).toBeUndefined();
  });
  it('keep the clock inside the record, and widen the range for a time outside it', async () => {
    const x = await fresh(); stop = x.store.subscribe(() => {}); const DAY = 24 * H;
    x.store.setPlaying(true); expect(x.get().playing).toBe(false); // the live feed has no clock to play
    x.store.setMode('record'); x.store.setRange(40 * DAY, 40 * DAY + H);
    expect(x.get().to - x.get().from).toBe(DAY);
    x.store.seek(10 * DAY); expect(x.get()).toMatchObject({ from: 10 * DAY, cursor: 10 * DAY });
    x.store.seek(1e6 * DAY); expect(x.get().cursor).toBe(90 * DAY);
    x.store.setPlaying(true); expect(x.get().cursor).toBe(10 * DAY); x.store.setPlaying(false);
    x.store.setMetric('lad'); x.store.setSpeed(48); expect(x.get()).toMatchObject({ metric: 'lad', speed: 48 });
    const range = renderHook(() => x.useRangeReadings()).result.current[A.id]; expect(range[0].timestamp).toBe(10 * DAY);
    expect(renderHook(() => x.useCursor()).result.current).toBe(x.get().cursor);
    const before = x.get().archive.rows(A.id); x.store.setScenario('larger', { ...x.get().shape, flood: 1.35 }); expect(x.get().archive.rows(A.id)).not.toBe(before);
  });
  it('read a saved clock that makes no sense as a new one', async () => {
    const { readTimeline } = await fresh(), first = readTimeline(null);
    expect(first.mode).toBe('live');
    expect(readTimeline({ mode: 'record', from: 9e9, to: 1, cursor: NaN, speed: 7, metric: 'x', shape: {} })).toMatchObject({ mode: 'record', from: first.from, to: first.to, speed: first.speed, metric: first.metric });
    expect(readTimeline({ mode: 'data', from: 5, to: 5, cursor: 5 }).mode).toBe('live');
    expect(readTimeline({ mode: 'data', from: 1, to: 5, cursor: 3, atEnd: true, otherSpan: 4 })).toMatchObject({ mode: 'data', atEnd: true, otherSpan: { from: first.from } });
  });
  it('a trend needs three readings and more than one percent', async () => {
    const { computeTrend } = await fresh();
    expect([[1, 2], [10, 10, 10.05], [10, 11, 12], [12, 11, 10], [1, 9, 9, 9, 9, 9]].map((v) => computeTrend(v))).toEqual(['stable', 'stable', 'rising', 'falling', 'stable']);
  });
});
