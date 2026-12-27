import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as changes } from '@/app/api/v1/changes/route';
import { GET as readings, POST as send } from '@/app/api/v1/observations/route';
import { GET as series } from '@/app/api/v1/series/route';
import { DELETE as removeSeries } from '@/app/api/v1/series/[id]/route';
import { DELETE as signOut, POST as signIn } from '@/app/api/v1/session/route';
import { GET as copies, POST as keep } from '@/app/api/v1/snapshots/route';
import { DELETE as removeCopy, GET as copy } from '@/app/api/v1/snapshots/[id]/route';
import { GET as status } from '@/app/api/v1/status/route';
import { readSubmission, readTime } from '@/lib/api/observations';
import { resetTries } from './access';
import { serverConfig } from './config';
import { Storage } from './storage';

const TOKEN = 'a-long-made-up-token-for-tests', T = '2026-07-01T06:00:00+05:30', T0 = Date.parse(T);
const folders: string[] = [];
beforeEach(() => { const d = mkdtempSync(path.join(tmpdir(), 'riversight-')); folders.push(d); vi.stubEnv('RIVERSIGHT_DATA_DIR', d); vi.stubEnv('RIVERSIGHT_TOKEN', TOKEN); resetTries(); });
afterAll(() => folders.forEach((d) => rmSync(d, { recursive: true, force: true })));

type Options = { body?: unknown; token?: string | null; headers?: Record<string, string> };
const ask = (method: string, query = '', { body, token = TOKEN, headers = {} }: Options = {}) => new Request(`http://localhost:3000/api/v1/x${query}`, { method, headers: { host: 'localhost:3000', ...(token && { authorization: `Bearer ${token}` }), ...(body !== undefined && { 'content-type': 'application/json' }), ...headers }, ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }) });
const read = async (r: Promise<Response>) => { const x = await r; return { status: x.status, body: await x.json(), headers: x.headers }; };
const id = (v: string) => ({ params: Promise.resolve({ id: v }) });
const reading = (minutes: number, value: number, metric = 'waterLevel', unit = 'm') => ({ metric, unit, value, time: new Date(T0 + minutes * 60_000).toISOString() });
const batch = (list: unknown[], more: object = {}) => ({ station: 'OWN-1', source: 'Test logger', nature: 'observed', readings: list, ...more });

describe('switching storage on', () => {
  it('is off without a folder, and refuses a short token', () => { expect(serverConfig({}).state).toBe('off'); expect(serverConfig({ RIVERSIGHT_DATA_DIR: 'd' }).state).toBe('no-token'); expect(serverConfig({ RIVERSIGHT_DATA_DIR: 'd', RIVERSIGHT_TOKEN: 'short' }).state).toBe('no-token'); expect(serverConfig({ RIVERSIGHT_DATA_DIR: 'd', RIVERSIGHT_TOKEN: TOKEN }).state).toBe('ready'); });
  it('says so, and stores nothing, while it is off', async () => { vi.stubEnv('RIVERSIGHT_DATA_DIR', ''); expect((await read(status(ask('GET')))).body).toMatchObject({ storage: 'off', allowed: false }); expect((await read(send(ask('POST', '', { body: batch([reading(0, 5)]) })))).status).toBe(503); });
});

describe('who may use it', () => {
  it('refuses every request without the token', async () => {
    for (const r of [series(ask('GET', '', { token: null })), send(ask('POST', '', { token: null, body: batch([reading(0, 5)]) })), changes(ask('GET', '', { token: 'wrong' })), copies(ask('GET', '', { token: null })), copy(ask('GET', '', { token: null }), id('x')), removeSeries(ask('DELETE', '', { token: null }), id('1')), removeCopy(ask('DELETE', '', { token: null }), id('x'))]) expect((await read(r)).status).toBe(401);
  });
  it('tells a stranger only whether it is on', async () => expect(Object.keys((await read(status(ask('GET', '', { token: null })))).body).sort()).toEqual(['allowed', 'meta', 'storage', 'success']));
  it('gives a browser a cookie that scripts cannot read and that does not hold the token', async () => {
    const r = await read(signIn(ask('POST', '', { token: null, body: { token: TOKEN } }))), c = r.headers.get('set-cookie')!;
    expect(c).toMatch(/HttpOnly/); expect(c).toMatch(/SameSite=Strict/); expect(c).not.toContain(TOKEN);
    expect((await read(series(ask('GET', '', { token: null, headers: { cookie: c.split(';')[0] } })))).status).toBe(200);
    expect((await read(signOut(ask('DELETE')))).headers.get('set-cookie')).toMatch(/Max-Age=0/);
  });
  it('marks the cookie as secure behind a proxy that ends HTTPS', async () => {
    const cookie = async (headers: Record<string, string>) => (await read(signIn(ask('POST', '', { token: null, body: { token: TOKEN }, headers })))).headers.get('set-cookie')!;
    expect(await cookie({ 'x-forwarded-proto': 'https' })).toMatch(/; Secure/);
    expect(await cookie({})).not.toMatch(/Secure/);
  });
  it('slows down guessing but never locks out the right token', async () => {
    for (let i = 0; i < 10; i++) expect((await read(signIn(ask('POST', '', { token: null, body: { token: 'guess' } })))).status).toBe(401);
    expect((await read(signIn(ask('POST', '', { token: null, body: { token: 'guess' } })))).status).toBe(429);
    expect((await read(signIn(ask('POST', '', { token: null, body: { token: TOKEN } })))).status).toBe(200);
  });
  it('refuses a request that a page on another site caused', async () => {
    const other = { origin: 'https://example.com' };
    expect((await read(send(ask('POST', '', { body: batch([reading(0, 5)]), headers: other })))).status).toBe(403);
    expect((await read(signIn(ask('POST', '', { body: { token: TOKEN }, headers: other })))).status).toBe(403);
    expect((await read(send(ask('POST', '', { body: batch([reading(0, 5)]), headers: { origin: 'http://localhost:3000' } })))).status).toBe(201);
    expect((await read(send(ask('POST', '', { body: '{}', headers: { 'content-type': 'text/plain' } })))).status).toBe(415);
  });
});

describe('storing readings', () => {
  it('keeps them, lists the series and gives them back in order', async () => {
    expect((await read(send(ask('POST', '', { body: batch([reading(60, 5.4), reading(0, 5.2), reading(0, 180, 'discharge', 'm³/s')]) })))).body).toMatchObject({ added: 3, repeated: 0, conflicts: [], meta: { simulated: false } });
    const { body } = await read(series(ask('GET')));
    expect(body.series).toHaveLength(2);
    expect(body.series[0]).toMatchObject({ station: 'OWN-1', metric: 'waterLevel', unit: 'm', nature: 'observed', source: 'Test logger', count: 2, first: T0, last: T0 + 3_600_000 });
    expect((await read(readings(ask('GET', `?series=${body.series[0].id}`)))).body.readings).toEqual([[T0, 5.2], [T0 + 3_600_000, 5.4]]);
    expect((await read(readings(ask('GET', `?series=${body.series[0].id}&limit=1`)))).body.readings).toEqual([[T0 + 3_600_000, 5.4]]);
    const csv = await (await readings(ask('GET', `?series=${body.series[0].id}&format=csv`))).text();
    expect(csv).toContain('waterLevel (m)'); expect(csv).toContain('2026-07-01T00:30:00.000Z,5.2');
  });
  it('counts a repeat, and never replaces a stored value', async () => {
    await send(ask('POST', '', { body: batch([reading(0, 5.2)]) }));
    expect((await read(send(ask('POST', '', { body: batch([reading(0, 5.2), reading(1, 5.3)]) })))).body).toMatchObject({ added: 1, repeated: 1 });
    expect((await read(send(ask('POST', '', { body: batch([reading(0, 9.9)]) })))).body.conflicts).toEqual([{ metric: 'waterLevel', time: T0, stored: 5.2, sent: 9.9 }]);
  });
  it('refuses another unit or nature for a stored series', async () => {
    await send(ask('POST', '', { body: batch([reading(0, 5.2)]) }));
    expect((await read(send(ask('POST', '', { body: batch([reading(1, 520, 'waterLevel', 'cm')]) })))).status).toBe(409);
    expect((await read(send(ask('POST', '', { body: batch([reading(1, 5)], { nature: 'simulated' }) })))).body.error.message).toMatch(/another station code/);
  });
  it('stores nothing when one reading is faulty, and names each fault', async () => {
    const r = await read(send(ask('POST', '', { body: batch([reading(0, 5.2), { ...reading(1, 5), time: '2026-07-01T06:00:00' }, { ...reading(2, 5), unit: 'furlong' }, { ...reading(3, 5), value: '5' }]) })));
    expect(r.status).toBe(400);
    expect(r.body.error.problems.map((p: { at: string }) => p.at)).toEqual(['readings[1]', 'readings[2]', 'readings[3]']);
    expect((await read(series(ask('GET')))).body.series).toEqual([]);
  });
  it('sends only what is new', async () => {
    await send(ask('POST', '', { body: batch([reading(0, 5)]) }));
    const first = (await read(changes(ask('GET')))).body;
    expect(first.readings).toHaveLength(1);
    expect((await read(changes(ask('GET', `?after=${first.seq}`)))).body).toMatchObject({ readings: [], seq: first.seq, more: false });
    await send(ask('POST', '', { body: batch([reading(5, 6)]) }));
    expect((await read(changes(ask('GET', `?after=${first.seq}`)))).body.readings.map((r: number[]) => r.slice(1))).toEqual([[T0 + 300_000, 6]]);
  });
  it('deletes a series with its readings', async () => {
    await send(ask('POST', '', { body: batch([reading(0, 5)]) }));
    const n = (await read(series(ask('GET')))).body.series[0].id;
    expect((await read(removeSeries(ask('DELETE'), id(String(n))))).status).toBe(200);
    expect((await read(changes(ask('GET')))).body.readings).toEqual([]);
    expect((await read(removeSeries(ask('DELETE'), id('1; DROP TABLE reading')))).status).toBe(404);
  });
  it('refuses too much and damaged JSON', async () => {
    expect((await read(send(ask('POST', '', { body: '{"a":' })))).status).toBe(400);
    expect((await read(send(ask('POST', '', { body: `"${'x'.repeat(2_000_001)}"` })))).status).toBe(413);
  });
  it('is still there after the file is closed and opened again', () => {
    const file = path.join(folders.at(-1)!, 'again.db'), a = new Storage(file), s = readSubmission(batch([reading(0, 5.2)]), T0 + 1e9);
    if (!s.ok) throw new Error('fixture');
    a.add(s.submission, 1); a.close();
    const b = new Storage(file); expect(b.series()[0].count).toBe(1); b.close();
  });
});

describe('checks on what is sent', () => {
  const faults = (x: unknown) => { const r = readSubmission(x, T0 + 1e9); return r.ok ? [] : r.problems.map((p) => p.message); };
  it('asks for a station, a source and a nature', () => expect(faults({ readings: [reading(0, 5)] })).toHaveLength(3));
  it.each([['no list', undefined], ['an empty list', []], ['a list that is too long', Array.from({ length: 5001 }, (_, i) => reading(i, 1))]])('refuses %s', (_n, list) => expect(faults(batch(list as never))[0]).toMatch(/1 to 5000/));
  it('refuses the future, two units and two values at one time', () => {
    expect(faults(batch([{ ...reading(0, 5), time: T0 + 2e9 }]))[0]).toMatch(/future/);
    expect(faults(batch([reading(0, 5), reading(1, 500, 'waterLevel', 'cm')]))[0]).toMatch(/two units/);
    expect(faults(batch([reading(0, 5), reading(0, 6)]))[0]).toMatch(/Two different values/);
  });
  it('reads times only with a zone', () => { expect(readTime(T)).toBe(T0); expect(readTime('2026-07-01T00:30:00Z')).toBe(T0); expect(readTime(T0)).toBe(T0); for (const x of ['2026-07-01', '2026-07-01T06:00', '2026-02-31T00:00:00Z', '2026-13-01T00:00:00Z', 5, null, T0 / 1000]) expect(readTime(x)).toBeNull(); });
});

describe('copies of a browser', () => {
  const body = JSON.stringify({ format: 'riversight-backup-2', items: { 'riversight.theme': 'dark' }, collections: {} });
  it('are kept, listed, given back and deleted', async () => {
    const n = (await read(keep(ask('POST', '', { body: { name: 'Before the visit', version: 'x', body } })))).body.id;
    expect((await read(copies(ask('GET')))).body.snapshots).toMatchObject([{ id: n, name: 'Before the visit' }]);
    expect((await read(copy(ask('GET'), id(n)))).body.body).toBe(body);
    expect((await read(removeCopy(ask('DELETE'), id(n)))).status).toBe(200);
    expect((await read(copy(ask('GET'), id(n)))).status).toBe(404);
  });
  it('must be a backup with a name', async () => { expect((await read(keep(ask('POST', '', { body: { name: 'x', body: '{}' } })))).status).toBe(400); expect((await read(keep(ask('POST', '', { body: { name: ' ', body } })))).status).toBe(400); });
});

it('counts of series follow every write and every deletion, though they are kept in between', () => {
  const s = new Storage(':memory:'), put = (station: string, times: number[]) => s.add({ station, source: 't', nature: 'observed', units: new Map([['waterLevel', 'm']]), readings: times.map((time) => ({ metric: 'waterLevel' as const, time, value: time })), health: null }, 1);
  put('A-1', [1, 2]); expect(s.series().map((x) => x.count)).toEqual([2]); expect(s.series()).toBe(s.series());
  put('A-1', [2, 3]); expect(s.series()[0]).toMatchObject({ count: 3, last: 3 });
  put('B-1', [9]); const [a, b] = s.series(); expect([a.count, b.count]).toEqual([3, 1]);
  expect(s.oneSeries(b.id)).toMatchObject({ station: 'B-1', count: 1 }); expect(s.oneSeries(99)).toBeNull();
  s.removeSeries(a.id); expect(s.series().map((x) => x.station)).toEqual(['B-1']); expect(s.oneSeries(a.id)).toBeNull();
  s.close();
});
