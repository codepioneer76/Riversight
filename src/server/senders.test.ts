/** Keys for single senders, reports of devices, and faults sent by browsers: the whole way through the routes, on a real file. */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DELETE as clearFaults, GET as faults, POST as sendFaults } from '@/app/api/v1/faults/route';
import { GET as health } from '@/app/api/v1/health/route';
import { GET as log } from '@/app/api/v1/log/route';
import { GET as readings, POST as send } from '@/app/api/v1/observations/route';
import { GET as rules } from '@/app/api/v1/rules/route';
import { GET as senders, POST as make } from '@/app/api/v1/senders/route';
import { DELETE as end } from '@/app/api/v1/senders/[id]/route';
import { GET as series } from '@/app/api/v1/series/route';
import { DELETE as removeSeries } from '@/app/api/v1/series/[id]/route';
import { resetTries } from './access';
import { sqlite } from './config';
import { STORAGE_LIMITS, Storage, UPGRADES } from './storage';

const TOKEN = 'a-long-made-up-token-for-tests', T0 = Date.parse('2026-07-01T06:00:00+05:30');
const folders: string[] = [];
const folder = () => { const d = mkdtempSync(path.join(tmpdir(), 'riversight-')); folders.push(d); return d; };
beforeEach(() => { vi.stubEnv('RIVERSIGHT_DATA_DIR', folder()); vi.stubEnv('RIVERSIGHT_TOKEN', TOKEN); resetTries(); });
afterAll(() => folders.forEach((d) => rmSync(d, { recursive: true, force: true })));

const ask = (method: string, body?: unknown, token: string | null = TOKEN, query = '') => new Request(`http://localhost:3000/api/v1/x${query}`, { method, headers: { host: 'localhost:3000', ...(token && { authorization: `Bearer ${token}` }), ...(body !== undefined && { 'content-type': 'application/json' }) }, ...(body !== undefined && { body: JSON.stringify(body) }) });
const read = async (r: Response | Promise<Response>) => { const x = await r; return { status: x.status, body: await x.json() }; };
const id = (v: string | number) => ({ params: Promise.resolve({ id: String(v) }) });
const batch = (station = 'OWN-1', more: object = {}) => ({ station, source: 'Test logger', nature: 'observed', readings: [{ metric: 'waterLevel', unit: 'm', value: 5, time: T0 }], ...more });
const keyFor = async (name: string, station: string | null = null) => (await read(make(ask('POST', { name, station })))).body as { id: number; key: string };

describe('a sender with a key of its own', () => {
  it('sends readings, and its name in the log is proven', async () => {
    const { key } = await keyFor('Level logger 7');
    expect(key).toMatch(/^rsk_[\w-]{32}$/);
    expect((await read(send(ask('POST', batch(), key)))).body).toMatchObject({ added: 1 });
    expect((await read(send(ask('POST', batch())))).body).toMatchObject({ repeated: 1 });
    const { writes } = (await read(log(ask('GET')))).body;
    expect(writes.slice(0, 2).map((w: { sender: string; proven: boolean }) => [w.sender, w.proven])).toEqual([['a script with the token', false], ['Level logger 7', true]]);
    expect((await read(senders(ask('GET')))).body.senders[0]).toMatchObject({ name: 'Level logger 7', station: null, used: expect.any(Number), ended: null });
  });
  it('opens nothing else', async () => {
    const { key } = await keyFor('Logger');
    for (const r of [series(ask('GET', undefined, key)), readings(ask('GET', undefined, key, '?series=1')), rules(ask('GET', undefined, key)), log(ask('GET', undefined, key)), senders(ask('GET', undefined, key)), make(ask('POST', { name: 'Another' }, key)), end(ask('DELETE', undefined, key), id(1)), removeSeries(ask('DELETE', undefined, key), id(1)), health(ask('GET', undefined, key)), faults(ask('GET', undefined, key)), sendFaults(ask('POST', { browser: 'x', faults: [] }, key))]) expect([401, 429]).toContain((await read(r)).status);
  });
  it('stays with its station', async () => {
    const { key } = await keyFor('Logger', 'OWN-1');
    expect((await read(send(ask('POST', batch('OWN-1'), key)))).status).toBe(201);
    const r = await read(send(ask('POST', batch('OWN-2'), key)));
    expect([r.status, r.body.error.message]).toEqual([403, 'This key may send readings of OWN-1 only.']);
    expect((await read(series(ask('GET')))).body.series).toHaveLength(1);
    expect((await read(log(ask('GET')))).body.writes[0]).toMatchObject({ station: 'OWN-2', sender: 'Logger', proven: true, result: 'Refused: this key is for OWN-1' });
  });
  it('is ended at once, stays in the list, and frees its name', async () => {
    const { key, id: n } = await keyFor('Logger');
    expect((await read(end(ask('DELETE'), id(n)))).status).toBe(200);
    expect((await read(send(ask('POST', batch(), key)))).status).toBe(401);
    expect((await read(end(ask('DELETE'), id(n)))).status).toBe(404);
    expect((await keyFor('Logger')).id).toBeGreaterThan(n);
    expect((await read(senders(ask('GET')))).body.senders.map((s: { ended: number | null }) => s.ended !== null)).toEqual([false, true]);
  });
  it('has a name that no other has, and a wrong key counts as a wrong guess', async () => {
    await keyFor('Logger');
    expect((await read(make(ask('POST', { name: 'Logger' })))).status).toBe(409);
    expect((await read(make(ask('POST', { name: ' <> ' })))).status).toBe(400);
    expect((await read(make(ask('POST', { name: 'x', station: 'no code' })))).status).toBe(400);
    const wrong = 'rsk_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
    for (let i = 0; i < 10; i++) expect((await read(send(ask('POST', batch(), wrong)))).status).toBe(401);
    expect((await read(send(ask('POST', batch(), wrong)))).status).toBe(429);
  });
  it('the file holds a mark of the key, not the key', async () => {
    const dir = process.env.RIVERSIGHT_DATA_DIR!, { key } = await keyFor('Logger');
    await send(ask('POST', batch(), key));
    for (const f of ['riversight.db', 'riversight.db-wal']) expect(readFileSync(path.join(dir, f)).includes(key)).toBe(false);
  });
  it(`at most ${STORAGE_LIMITS.senders} at a time`, () => { const s = new Storage(':memory:'); for (let i = 0; i < STORAGE_LIMITS.senders; i++) s.addSender({ name: `n${i}`, mark: `m${i}`, station: null }, 1); expect(() => s.addSender({ name: 'one more', mark: 'x', station: null }, 1)).toThrow(/At most/); s.endSender(1, 2); expect(s.addSender({ name: 'one more', mark: 'x', station: null }, 3)).toBeGreaterThan(0); s.close(); });
});

describe('what a device says about itself', () => {
  const report = { clock: new Date(Date.now() + 600_000).toISOString(), batteryVolts: 12.4, batteryPercent: 81, signalDbm: -71, temperatureC: 33.5, note: 'Door opened' };
  it('is kept beside the readings, with the difference of its clock', async () => {
    expect((await read(send(ask('POST', batch('OWN-1', { health: report }))))).status).toBe(201);
    const [r] = (await read(health(ask('GET')))).body.reports;
    expect(r).toMatchObject({ station: 'OWN-1', batteryVolts: 12.4, batteryPercent: 81, signalDbm: -71, temperatureC: 33.5, note: 'Door opened' });
    expect(r.ahead).toBeGreaterThan(590_000); expect(r.ahead).toBeLessThanOrEqual(600_000);
  });
  it('may come alone, as a sign of life, and only the last of each station is shown first', async () => {
    for (const v of [12.4, 12.1]) expect((await read(send(ask('POST', batch('OWN-1', { readings: [], health: { batteryVolts: v } }))))).body).toMatchObject({ added: 0 });
    await send(ask('POST', batch('OWN-2', { readings: [], health: { signalDbm: -90 } })));
    expect((await read(health(ask('GET')))).body.reports.map((r: { station: string; batteryVolts: number | null }) => [r.station, r.batteryVolts])).toEqual([['OWN-1', 12.1], ['OWN-2', null]]);
    expect((await read(health(ask('GET', undefined, TOKEN, '?station=OWN-1')))).body.reports.map((r: { batteryVolts: number }) => r.batteryVolts)).toEqual([12.1, 12.4]);
    expect((await read(series(ask('GET')))).body.series).toEqual([]);
  });
  it.each([[{ batteryVolts: 'full' }, 'health.batteryVolts'], [{ batteryPercent: 140 }, 'health.batteryPercent'], [{ clock: 'yesterday' }, 'health.clock'], [{ battery: 12 }, 'health.battery'], [{}, 'health'], ['ok', 'health']])('refuses %j and names the fault', async (h, at) => {
    const r = await read(send(ask('POST', batch('OWN-1', { health: h }))));
    expect([r.status, r.body.error.problems[0].at]).toEqual([400, at]);
    expect((await read(series(ask('GET')))).body.series).toEqual([]);
  });
  it('without readings and without a report there is nothing to store', async () => expect((await read(send(ask('POST', batch('OWN-1', { readings: [] }))))).status).toBe(400));
});

describe('faults that browsers send', () => {
  const f = (message: string, times = 1, page = '/gis') => ({ message, page, version: '2.0.0', times });
  it('are counted, not repeated, and can be cleared', async () => {
    await sendFaults(ask('POST', { browser: 'Firefox 153 on Windows', faults: [f('Error: a', 2), f('Error: b')] }));
    expect((await read(sendFaults(ask('POST', { browser: 'Firefox 153 on Windows', faults: [f('Error: a')] })))).status).toBe(201);
    await sendFaults(ask('POST', { browser: 'Chrome 150 on Android', faults: [f('Error: a')] }));
    expect((await read(faults(ask('GET')))).body.faults.map((x: { message: string; browser: string; times: number }) => [x.message, x.browser.split(' ')[0], x.times]).sort()).toEqual([['Error: a', 'Chrome', 1], ['Error: a', 'Firefox', 3], ['Error: b', 'Firefox', 1]]);
    expect((await read(clearFaults(ask('DELETE')))).body.removed).toBe(3);
    expect((await read(faults(ask('GET')))).body.faults).toEqual([]);
  });
  it.each([[{ browser: 'x', faults: [f('a', 1, '/gis?name=private')] }], [{ browser: 'x', faults: [f('a', 0)] }], [{ browser: 'x', faults: [] }], [{ faults: [f('a')] }], [{ browser: 'x', faults: Array(51).fill(f('a')) }], [{ browser: 'x', faults: [null] }]])('refuses %j', async (b) => expect((await read(sendFaults(ask('POST', b)))).status).toBe(400));
  it('need the token', async () => expect((await read(sendFaults(ask('POST', { browser: 'x', faults: [f('a')] }, null)))).status).toBe(401));
  it('fill no more than their share of the file', () => { const s = new Storage(':memory:'); for (let i = 0; i < STORAGE_LIMITS.faults + 20; i++) s.addFault({ message: `m${i}`, page: '/', version: '1', browser: 'b', times: 1 }, i); expect(s.faults()).toHaveLength(STORAGE_LIMITS.faults); expect(s.faults()[0].message).toBe(`m${STORAGE_LIMITS.faults + 19}`); s.close(); });
});

it('a storage file of alpha.7 is brought up to date, with a copy, and its log stays', () => {
  const file = path.join(folder(), 'riversight.db'), db = new (sqlite()!.DatabaseSync)(file);
  db.exec(`${UPGRADES[0].sql} ${UPGRADES[1].sql} PRAGMA user_version = 2; INSERT INTO write_log (at, action, station, sender, result) VALUES (1, 'Readings sent', 'OWN-1', 'a script', '1 stored');`); db.close();
  const s = new Storage(file);
  expect(s.version()).toBe(3); expect(s.copiedTo).toMatch(/before-step-3$/);
  expect(s.writes(10)).toEqual([{ id: 1, at: 1, action: 'Readings sent', station: 'OWN-1', sender: 'a script', result: '1 stored', proven: false }]);
  expect([s.senders(), s.health(), s.faults()]).toEqual([[], [], []]);
  s.close();
});
