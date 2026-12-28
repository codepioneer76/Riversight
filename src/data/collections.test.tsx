import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { newDataset, type Dataset } from '@/lib/datasets/dataset';
import { PUBLISHED } from '@/lib/river-training/published';
import type { StoredSeries } from '@/lib/api/storageTypes';
import { mockStations } from './mockStations';
import { MAX_DATASETS, addDataset, allDatasets, changeDataset, datasetCollection, linkDataset, removeDataset, returnTo, supplierOf, swapLink, useDatasets, useDatasetsReady } from './datasetStore';
import { keepOffline, offlinePossible, offlineStore, readOffline, renewOffline, stopOffline } from './offlineStore';
import { REFERENCE_LIMITS, addReference, removeReference, setOffset, useReferenceFiles } from './referenceFiles';
import { freezeVersion, useVersions as useMethodVersions } from './runStore';
import { listCopies, readCopy, removeCopy, saveCopy, serverStore } from './serverStore';
import { VERSION_LIMITS, useVersions, versionCollection } from './versionStore';

const [A, B] = mockStations, T = Date.UTC(2026, 5, 1);
const level = (id: string, more: Partial<Dataset> = {}) => newDataset({ id, name: id, kind: 'time-series', source: 'Test', columns: ['time', 'level'], rows: [[T, 1], [T + 1000, 2]], fields: [{ metric: 'waterLevel', unit: 'm' }], nature: 'observed', ...more });
const get = (id: string) => allDatasets().find((d) => d.id === id)!;
afterEach(async () => { await act(async () => { await datasetCollection.replace([]); await versionCollection.replace([]); }); vi.unstubAllGlobals(); });

describe('datasets', () => {
  it('are kept, changed with a history, and returned to an earlier version', async () => {
    const ready = renderHook(useDatasetsReady), series = renderHook(() => useDatasets('time-series')), versions = renderHook(() => useVersions('a'));
    await waitFor(() => expect(ready.result.current).toBe(true));
    await act(async () => { await addDataset(level('a')); });
    await act(async () => { expect(await changeDataset('a', { source: 'Renamed' }, 'Source changed')).toBeNull(); });
    expect(versions.result.current).toHaveLength(0);
    await act(async () => { expect(await changeDataset('a', { rows: [[T, 5], [T + 1000, 6]] }, 'Corrected')).toBeNull(); });
    expect(versions.result.current.map((v) => [v.revision, v.replacedBy, v.dataset.rows[0][1]])).toEqual([[2, 'Corrected', 1]]);
    await act(async () => { expect(await returnTo(versions.result.current[0])).toBeNull(); });
    expect(get('a')).toMatchObject({ revision: 4, rows: [[T, 1], [T + 1000, 2]], source: 'Renamed' });
    expect(get('a').history.map((h) => h.what)).toEqual(['Added', 'Source changed', 'Corrected', 'Returned to version 2']);
    expect([await changeDataset('none', {}, ''), await linkDataset('none', A.id)]).toEqual(Array(2).fill('This dataset is no longer here.'));
    await act(async () => { await removeDataset('a'); });
    expect([series.result.current, versions.result.current]).toEqual([[], []]);
  });
  it('keep a limited number of versions, the newest ones', async () => {
    await act(async () => { await addDataset(level('a')); for (let i = 0; i < VERSION_LIMITS.each + 3; i++) await changeDataset('a', { rows: [[T, i]] }, `Change ${i}`); });
    const v = renderHook(() => useVersions('a')).result.current;
    expect(v).toHaveLength(VERSION_LIMITS.each);
    expect(v[0].replacedBy).toBe(`Change ${VERSION_LIMITS.each + 2}`);
  });
  it('never give one measure of a station two sources', async () => {
    await act(async () => { await addDataset(level('a')); await addDataset(level('b')); await addDataset(level('c', { rows: [[T + 1000, 2], [T, 1]] })); });
    await act(async () => { expect(await linkDataset('a', A.id, A.name)).toBeNull(); });
    expect(supplierOf(A.id, 'waterLevel')?.id).toBe('a');
    expect(await linkDataset('b', A.id, A.name)).toMatch(new RegExp(`${A.name} already takes this measure from “a”`));
    await act(async () => { expect(await swapLink('a', 'b')).toBeNull(); });
    expect([get('a').stationId, get('b').stationId]).toEqual([null, A.id]);
    expect(get('b').history.at(-1)?.what).toContain('Stands in for “a”');
    expect(await swapLink('a', 'b')).toBe('The dataset to replace is not linked to a station.');
    await act(async () => { await linkDataset('a', B.id); await linkDataset('b', null); });
    expect(get('b').history.at(-1)?.what).toBe('Unlinked from its station');
    // A version cannot come back when another dataset has taken over its measure.
    await act(async () => { await linkDataset('b', A.id); await changeDataset('b', { fields: [{ metric: 'discharge', unit: 'm³/s' }] }, 'Now a discharge'); await linkDataset('a', null); await linkDataset('a', A.id); });
    expect(await returnTo(versionCollection.getSnapshot().find((v) => v.datasetId === 'b')!)).toMatch(/Another dataset supplies one of its measures now/);
  });
  it('stop at their greatest number, and say so when the browser has no room', async () => {
    await act(async () => { for (let i = 0; i < MAX_DATASETS; i++) await addDataset(level(`d${i}`)); });
    expect(await addDataset(level('more'))).toMatch(/You can keep up to 50/);
    await act(async () => { await datasetCollection.replace([]); });
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError'); });
    await act(async () => { expect(await addDataset(level('a'))).toMatch(/no room to save the dataset/); });
    // It is still used until the page closes.
    expect(get('a').name).toBe('a');
  });
});

it('a version number of a method stands for one content only', async () => {
  const d = PUBLISHED[0](), v = renderHook(useMethodVersions);
  await act(async () => { expect(await freezeVersion(d, ' First ')).toBeNull(); });
  expect(v.result.current).toMatchObject([{ version: d.version, note: 'First' }]);
  expect(await freezeVersion(d, '')).toMatch(/nothing has changed since/);
  expect(await freezeVersion({ ...d, steps: d.steps.slice(1) }, '')).toMatch(/Raise the version number first/);
});

describe('the reference document', () => {
  const file = (name: string, type: string, content = '%PDF-1.7 x') => new File([content], name, { type });
  it('is taken only when it is one PDF or pictures, and keeps its page numbers', async () => {
    const r = renderHook(useReferenceFiles);
    expect(await addReference([])).toBeNull();
    expect(await addReference([file('a.pdf', 'application/pdf'), file('b.png', 'image/png')])).toMatch(/Choose one PDF, or pictures/);
    expect(await addReference([file('a.txt', 'text/plain')])).toMatch(/Choose one PDF, or pictures/);
    expect(await addReference([file('a.pdf', 'application/pdf', 'PK zip')])).toBe('This file is not a PDF, although its name says so.');
    expect(await addReference(Array.from({ length: REFERENCE_LIMITS.images + 1 }, (_, i) => file(`${i}.png`, 'image/png')))).toMatch(/pictures or fewer/);
    const large = file('a.pdf', 'application/pdf'); Object.defineProperty(large, 'size', { value: REFERENCE_LIMITS.bytes + 1 });
    expect(await addReference([large])).toMatch(/larger than 80 MB/);
    await act(async () => { expect(await addReference([file('p10.png', 'image/png', 'ten'), file('p9.png', 'image/png', 'nine')])).toBeNull(); expect(await addReference([file('Book.PDF', '')])).toBeNull(); });
    const [pictures, pdf] = r.result.current;
    expect(pictures).toMatchObject({ kind: 'images', name: '2 pictures, from p10.png' });
    // Page 9 comes before page 10, although "p10" comes first in the alphabet.
    expect(pictures.pages.map((p) => p.size)).toEqual([4, 3]);
    expect(pdf.sha256).toMatch(/^[0-9a-f]{64}$/);
    await act(async () => { await setOffset(pdf.id, 12); });
    expect(r.result.current[1].offset).toBe(12);
    await act(async () => { while ((await addReference([file('x.pdf', 'application/pdf')])) === null); });
    expect(r.result.current).toHaveLength(REFERENCE_LIMITS.files);
    await act(async () => { for (const f of r.result.current) await removeReference(f.id); });
    expect(r.result.current).toEqual([]);
  });
});

describe('the copy for work without a server', () => {
  let store: Map<string, Map<string, Response>>, workers: Array<{ active: { scriptURL: string }; unregister: () => Promise<boolean> }>, list: { build: string; pages: string[]; files: string[] }, missing: string;
  beforeEach(() => {
    store = new Map(); workers = []; list = { build: 'b1', pages: ['/'], files: ['/a.js', '/a.js', '/b.css'] }; missing = '';
    const open = async (n: string) => { if (!store.has(n)) store.set(n, new Map()); const m = store.get(n)!; return { put: async (k: string, r: Response) => { m.set(k, r); }, match: async (k: string) => m.get(k)?.clone() }; };
    vi.stubGlobal('caches', { open, keys: async () => [...store.keys()], delete: async (n: string) => store.delete(n) });
    vi.stubGlobal('isSecureContext', true);
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register: async (u: string) => { workers.push({ active: { scriptURL: `http://x${u}` }, unregister: async () => { workers = []; return true; } }); }, getRegistrations: async () => workers } });
    vi.stubGlobal('fetch', async (u: string) => (u === '/api/v1/offline' ? Response.json(list) : u === missing ? new Response('', { status: 404 }) : new Response('12345')));
  });
  afterEach(() => { Reflect.deleteProperty(navigator, 'serviceWorker'); });
  it('is complete or absent, renewed after an update, and removed whole', async () => {
    expect(offlinePossible()).toBe(true);
    const shares: number[] = [];
    expect(await keepOffline((s) => shares.push(s))).toBeNull();
    expect(offlineStore.getSnapshot()).toMatchObject({ build: 'b1', files: 3, bytes: 15 });
    expect(shares.at(-1)).toBe(1);
    // An update that cannot be read whole leaves the old copy in use.
    list = { ...list, build: 'b2' }; missing = '/b.css';
    await renewOffline();
    expect([...store.keys()]).toEqual(['riversight-offline-b1']);
    missing = ''; await renewOffline();
    expect([...store.keys()]).toEqual(['riversight-offline-b2']);
    await readOffline(); expect(offlineStore.getSnapshot().build).toBe('b2');
    await stopOffline();
    expect([[...store.keys()], workers, offlineStore.getSnapshot().build]).toEqual([[], [], null]);
    await renewOffline(); expect(store.size).toBe(0);
  });
  it('says why it was not kept', async () => {
    missing = '/a.js'; expect(await keepOffline(() => {})).toBe('Not kept. /a.js could not be read.');
    vi.stubGlobal('fetch', async () => Response.json({ error: { message: 'Only for a built program.' } }, { status: 404 }));
    expect(await keepOffline(() => {})).toBe('Not kept. Only for a built program.');
    vi.stubGlobal('isSecureContext', false);
    expect(offlinePossible()).toBe(false); await stopOffline(); await readOffline(); await renewOffline();
  });
});

describe('readings on the server', () => {
  let storage: string, allowed: boolean, rows: Array<[number, number, number]>, series: StoredSeries[], asked: string[], down: boolean;
  beforeEach(() => {
    storage = 'ready'; allowed = true; down = false; asked = []; rows = [[1, T, 4], [1, T + 1000, 5]];
    series = [{ id: 1, station: A.code, metric: 'waterLevel', unit: 'm', nature: 'observed', source: 'Logger', count: 2, first: T, last: T + 1000, received: T }, { id: 2, station: 'NOBODY-1', metric: 'lad', unit: 'm', nature: 'unstated', source: 'x', count: 0, first: null, last: null, received: null }];
    vi.stubGlobal('fetch', async (u: string, init?: RequestInit) => {
      asked.push(`${init?.method} ${u}`);
      if (down) throw new TypeError('no network');
      const path = u.replace('/api/v1/', '');
      if (path === 'status') return Response.json({ storage, allowed });
      if (path === 'series') return Response.json({ series, bytes: 10 });
      if (path.startsWith('observations')) return Response.json({ readings: rows.filter((r) => String(r[0]) === /series=(\d+)/.exec(path)![1]).map(([, t, v]) => [t, v]), seq: rows.length });
      if (path.startsWith('changes')) { const after = Number(/after=(\d+)/.exec(path)![1]); return Response.json({ readings: rows.slice(after, after + 1), seq: Math.min(rows.length, after + 1), more: after + 1 < rows.length }); }
      if (path === 'session') return (init?.body as string)?.includes('right') || init?.method === 'DELETE' ? Response.json({}) : Response.json({ error: { message: 'Wrong token.' } }, { status: 401 });
      if (path === 'series/1') return Response.json({});
      if (path === 'snapshots') return Response.json(init?.method === 'POST' ? { id: 's' } : { snapshots: [{ id: 's', name: 'n', version: '1', createdAt: 1, bytes: 1 }] });
      if (path === 'snapshots/s') return Response.json({ body: '{}' });
      return new Response('not JSON', { status: 500 });
    });
  });
  it('are shown only when asked for, and follow what arrives later', async () => {
    const stop = serverStore.subscribe(() => {});
    await serverStore.refresh();
    expect([serverStore.getSnapshot().status, serverStore.datasets()]).toEqual(['ready', []]);
    await serverStore.setOn(true);
    // The series of a station that is not in the list is not guessed at.
    expect(serverStore.datasets().map((d) => [d.id, d.stationId, d.nature, d.rows])).toEqual([['server:1', A.id, 'observed', [[T, 4], [T + 1000, 5]]]]);
    const before = serverStore.datasets(); await serverStore.refresh(); expect(serverStore.datasets()).toBe(before);
    // One late reading, one that is already here, and one that is new.
    rows = [...rows, [1, T + 500, 4.5], [1, T, 4], [1, T + 2000, 6]];
    await serverStore.refresh();
    expect(serverStore.datasets()[0].rows.map((r) => r[1])).toEqual([4, 4.5, 5, 6]);
    serverStore.rebuild(); expect(serverStore.datasets()).toHaveLength(1);
    series = series.slice(1); expect(await serverStore.removeSeries(1)).toBeNull();
    expect(serverStore.datasets()).toEqual([]);
    await serverStore.signOut(); expect(serverStore.getSnapshot().on).toBe(false);
    stop();
  });
  it('say what is wrong when they cannot be had', async () => {
    const stop = serverStore.subscribe(() => {}), status = async () => { await serverStore.refresh(); return serverStore.getSnapshot().status; };
    allowed = false; expect(await status()).toBe('locked');
    storage = 'no-token'; expect(await status()).toBe('no-token');
    down = true; expect(await status()).toBe('unreachable');
    expect(await serverStore.signIn('right')).toBe('The server did not answer.');
    down = false; storage = 'ready'; allowed = true;
    expect(await serverStore.signIn('wrong')).toBe('Wrong token.'); expect(await serverStore.signIn('right')).toBeNull();
    expect(await serverStore.removeSeries(9)).toBe('The server answered with status 500.');
    stop();
  });
  it('copies of the whole workspace are listed, saved, read and removed', async () => {
    expect((await listCopies())[0].name).toBe('n');
    expect([await saveCopy('n', '1', '{}'), await readCopy('s')]).toEqual([{ id: 's' }, '{}']);
    await removeCopy('s').catch(() => {}); expect(asked.at(-1)).toBe('DELETE /api/v1/snapshots/s');
  });
});
