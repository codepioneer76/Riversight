import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { mappingFor, optionsFrom, type Mapping } from '@/data/mappingStore';
import { createCollection } from '@/lib/collection';
import { HOUR } from '@/lib/simulation/record';
import { parseCsv, toCsv } from './csv';
import { newDataset, readDataset } from './dataset';
import { datasetToJson, parseJson } from './json';
import { ambiguousDates, buildSeries, guessOptions, offsetLabel, parseTime, type SeriesOptions } from './timeSeries';

const table = (text: string) => { const r = parseCsv(text); if (!r.ok) throw new Error(r.error); return r.table; };
const build = (text: string, o: Partial<SeriesOptions> = {}) => { const t = table(text); return buildSeries(t, { ...guessOptions(t)!, offset: 0, ...o }); };
const T = Date.UTC(2026, 6, 1, 6);

describe('written times', () => {
  it('are read in the zone that is stated, or the one chosen', () => {
    expect(parseTime('2026-07-01T06:00', 'iso', 0)).toBe(T);
    expect(parseTime('2026-07-01T06:00', 'iso', 330)).toBe(T - 330 * 60_000);
    expect(parseTime('2026-07-01T06:00Z', 'iso', 330)).toBe(T);
    expect(parseTime('2026-07-01 11:30:00+05:30', 'iso', 0)).toBe(T);
    expect(parseTime('2026-07-01T00:00-06:00', 'iso', 0)).toBe(T);
    expect(parseTime('2026-07-01', 'iso', 0)).toBe(Date.UTC(2026, 6, 1));
    expect(parseTime('2026-07-01T06:00:30.250', 'iso', 0)).toBe(T + 30_250);
  });
  it('keep day first and month first apart', () => {
    expect(parseTime('01/07/2026 06:00', 'dmy', 0)).toBe(T);
    expect(parseTime('07/01/2026 06:00', 'mdy', 0)).toBe(T);
    expect(guessOptions(table('time,v\n13/07/2026,1\n'))!.format).toBe('dmy');
    expect(guessOptions(table('time,v\n07/13/2026,1\n'))!.format).toBe('mdy');
    const t = table('time,v\n01/02/2026,1\n03/04/2026,1\n');
    expect(ambiguousDates(t, guessOptions(t)!)).toBe(true);
  });
  it('never invent a day', () => { for (const bad of ['2026-02-30', '2026-13-01', '2026-07-01T24:00', '2026-07-01T06:60', 'yesterday', '', '2026-7']) expect(parseTime(bad, 'iso', 0)).toBeNaN(); expect(parseTime('2028-02-29', 'iso', 0)).toBe(Date.UTC(2028, 1, 29)); });
  it('starts without columns that hold only text, but keeps one with a stray word', () => {
    expect(guessOptions(table('time,level,note,mixed\n2026-07-01T06:00,1,dry,2\n2026-07-01T07:00,2,,broken\n'))!.use).toEqual([1, 3]);
  });
  it('can be counted from 1970', () => { expect(guessOptions(table(`timestamp,v\n${T / 1000},1\n`))!.format).toBe('epoch-s'); expect(parseTime(String(T / 1000), 'epoch-s', 330)).toBe(T); expect(parseTime(String(T), 'epoch-ms', null)).toBe(T); });
  it('names the zone', () => { expect([0, 330, -210].map(offsetLabel)).toEqual(['UTC', 'UTC+05:30', 'UTC−03:30']); });
});

describe('faults in a time series', () => {
  it('stop the import until the user chooses what to do', () => {
    const r = build('time,level_m\n2026-07-01T06:00,5\n2026-07-01T07:00,oops\n2026-07-01T08:00,6\n');
    expect(r.problems).toEqual([{ row: 3, message: expect.stringContaining('oops') }]);
    const s = build('time,level_m\n2026-07-01T06:00,5\n2026-07-01T07:00,oops\n2026-07-01T08:00,6\n', { malformed: 'skip' });
    expect([s.problems, s.rows.length, s.notes]).toEqual([[], 2, ['Left out 1 malformed row: 3']]);
  });
  it('blank cells and named texts are kept as gaps, and counted', () => {
    const r = build('time,a,b\n2026-07-01T06:00,,1\n2026-07-01T07:00,-999,2\n2026-07-01T08:00,3,3\n', { missing: ['-999'] });
    expect(r.rows.map((x) => x[1])).toEqual([NaN, NaN, 3]);
    expect([r.blanks, r.problems]).toEqual([[2, 0], []]);
    expect(build('time,a\n2026-07-01T06:00,\n').problems[0].message).toMatch(/Every reading/);
  });
  it('repeated times can be refused, chosen between or averaged', () => {
    const csv = 'time,a\n2026-07-01T06:00,1\n2026-07-01T06:00,3\n2026-07-01T07:00,9\n';
    expect(build(csv).problems[0].row).toBe(3);
    expect((['first', 'last', 'mean'] as const).map((duplicates) => build(csv, { duplicates }).rows.map((r) => r[1]))).toEqual([[1, 9], [3, 9], [2, 9]]);
  });
  it('rows out of order are sorted only when asked', () => {
    const csv = 'time,a\n2026-07-01T08:00,3\n2026-07-01T06:00,1\n2026-07-01T07:00,2\n';
    expect(build(csv).problems).toHaveLength(1);
    expect(build(csv, { sort: true }).rows.map((r) => r[1])).toEqual([1, 2, 3]);
  });
  it('only the chosen columns are read, so a text column does no harm', () => { const r = build('time,a,remark\n2026-07-01T06:00,1,fine\n', { use: [1] }); expect([r.problems, r.columns]).toEqual([[], ['time', 'a']]); });
  it('dates that look like day numbers of the record are refused', () => expect(build('time,a\n1970-01-05,1\n').problems[0].message).toMatch(/1970/));
});

describe('JSON', () => {
  it('reads records with missing names, tables, and refuses nested values', () => {
    expect(parseJson('[{"time":"2026-07-01","a":1},{"time":"2026-07-02","b":2}]')).toMatchObject({ ok: true, table: { header: ['time', 'a', 'b'], rows: [['2026-07-01', '1', ''], ['2026-07-02', '', '2']] } });
    expect(parseJson('{"columns":["time","a"],"rows":[["2026-07-01",null]]}')).toMatchObject({ ok: true, table: { rows: [['2026-07-01', '']] } });
    for (const bad of ['{', '[]', '[1,2]', '{"a":1}', '[{"a":{"b":1}}]', '[{"A":1,"a":2}]']) expect(parseJson(bad).ok).toBe(false);
  });
  it('a dataset survives export and import, gaps and history included', () => {
    const d = newDataset({ id: 'x', name: 'S', kind: 'time-series', source: 'gauge', columns: ['time', 'a'], rows: [[T, 1], [T + HOUR, NaN]], fields: [{ metric: 'lad', unit: 'm' }], nature: 'observed', datum: 'gauge zero', stationId: 'STN-001' });
    const r = parseJson(datasetToJson(d));
    expect(r.ok && 'dataset' in r && r.dataset).toEqual(d);
  });
  it('a missing value is a blank cell in CSV', () => expect(toCsv(['t', 'v'], [['a', NaN]])).toBe('t,v\r\na,\r\n'));
});

describe('saved mappings', () => {
  const m: Mapping = { id: '1', name: 'CWC', time: 'Date', fields: { 'WL (m)': { metric: 'waterLevel', unit: 'm' } }, format: 'dmy', offset: 330, missing: ['NA'], duplicates: 'first', malformed: 'skip', sort: true };
  it('fit files with the same columns, whatever their order', () => {
    expect(mappingFor(['Remark', 'WL (m)', 'Date'], [m])).toBe(m);
    expect(mappingFor(['Date'], [m])).toBeUndefined();
    expect(optionsFrom(m, ['Remark', 'WL (m)', 'Date'])).toMatchObject({ time: 2, use: [1], format: 'dmy', offset: 330, sort: true });
  });
});

describe('collection in the browser’s database', () => {
  interface Item { id: string; v: number }
  const read = (x: unknown): Item | null => { const i = x as Item; return typeof i?.v === 'number' ? { id: i.id, v: i.v } : null; };
  let n = 0;
  const local = new Map<string, string>();
  beforeEach(() => { n++; local.clear(); (globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => local.get(k) ?? null, removeItem: (k: string) => local.delete(k) }; });
  const open = (o = {}) => createCollection<Item>(`test${n}`, read, { max: 5, ...o });
  it('keeps items and their order between visits', async () => {
    const a = open(); await a.ready();
    for (const id of ['a', 'b', 'c']) expect(await a.put({ id, v: 1 })).toBe(true);
    await a.put({ id: 'b', v: 2 }); await a.move('c', -1); await a.move('a', -1); await a.remove('a');
    const b = open(); await b.ready();
    expect(b.getSnapshot()).toEqual([{ id: 'c', v: 1 }, { id: 'b', v: 2 }]);
  });
  it('keeps missing readings, which local storage could not', async () => {
    const c = createCollection<{ id: string; rows: number[][] }>(`nan${n}`, (x) => x as { id: string; rows: number[][] }, { max: 5 }); await c.ready(); await c.put({ id: 'a', rows: [[1, NaN]] });
    const d = createCollection<{ id: string; rows: number[][] }>(`nan${n}`, (x) => x as { id: string; rows: number[][] }, { max: 5 }); await d.ready();
    expect(d.getSnapshot()[0].rows[0][1]).toBeNaN();
  });
  it('moves what an earlier version saved, once, and drops damaged items', async () => {
    local.set('old', JSON.stringify([{ id: 'x', v: 1 }, { id: 'y' }]));
    const a = open({ legacyKey: 'old' }); await a.ready();
    expect(a.getSnapshot()).toEqual([{ id: 'x', v: 1 }]);
    expect(local.has('old')).toBe(false);
    const b = open({ legacyKey: 'old' }); await b.ready();
    expect(b.getSnapshot()).toHaveLength(1);
  });
  it('replaces everything, as a restored backup does', async () => { const a = open(); await a.ready(); await a.put({ id: 'a', v: 1 }); await a.replace([{ id: 'p', v: 3 }, { id: 'q', v: 4 }]); const b = open(); await b.ready(); expect(b.getSnapshot().map((x) => x.id)).toEqual(['p', 'q']); });
  it('upgrades datasets from the version before', () => {
    const old = { id: 'x', name: 'S', kind: 'time-series', source: 'Synthetic record, Assi Ghat', columns: ['time', 'a'], rows: [[0, 1], [HOUR, 2]], importedAt: '2026-12-24' };
    expect(readDataset(old)).toMatchObject({ nature: 'simulated', stationId: null, fields: [{ metric: null, unit: '' }], revision: 1 });
  });
});
