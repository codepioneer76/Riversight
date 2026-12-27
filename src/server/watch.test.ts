import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as events } from '@/app/api/v1/events/route';
import { GET as writes } from '@/app/api/v1/log/route';
import { POST as send } from '@/app/api/v1/observations/route';
import { GET as getRules, PUT as putRules } from '@/app/api/v1/rules/route';
import { DELETE as removeSeries } from '@/app/api/v1/series/[id]/route';
import { POST as signIn } from '@/app/api/v1/session/route';
import { readSubmission } from '@/lib/api/observations';
import type { ServerRule } from '@/lib/api/storageTypes';
import { resetTries } from './access';
import { sqlite } from './config';
import { Storage, UPGRADES, openStorage } from './storage';
import { WATCH_LIMITS, checkSilence, deliver, notifyAddress } from './watch';

const TOKEN = 'a-long-made-up-token-for-tests', T0 = Date.parse('2026-07-01T06:00:00+05:30'), MIN = 60_000;
const folders: string[] = [];
const folder = () => { const d = mkdtempSync(path.join(tmpdir(), 'riversight-watch-')); folders.push(d); return d; };
beforeEach(() => { vi.unstubAllEnvs(); vi.stubEnv('RIVERSIGHT_DATA_DIR', folder()); vi.stubEnv('RIVERSIGHT_TOKEN', TOKEN); resetTries(); });
afterAll(() => { vi.unstubAllEnvs(); folders.forEach((d) => rmSync(d, { recursive: true, force: true })); });

const ask = (method: string, body?: unknown, headers: Record<string, string> = {}, query = '') => new Request(`http://localhost:3000/api/v1/x${query}`, { method, headers: { host: 'localhost:3000', authorization: `Bearer ${TOKEN}`, ...(body !== undefined && { 'content-type': 'application/json' }), ...headers }, ...(body !== undefined && { body: JSON.stringify(body) }) });
const read = async (r: Promise<Response>) => { const x = await r; return { status: x.status, body: await x.json() }; };
const rule = (over: Partial<ServerRule> = {}): ServerRule => ({ id: 'r1', name: 'High level', metric: 'waterLevel', stations: null, side: 'above', value: 6, severity: 'warning', hold: 1, enabled: true, basis: 'Made up for a test', ...over });
const levels = (from: number, values: number[], more: object = {}) => send(ask('POST', { station: 'OWN-1', source: 'Test', nature: 'observed', readings: values.map((value, i) => ({ time: T0 + (from + i) * MIN, metric: 'waterLevel', unit: 'm', value })), ...more }));
const rules = (list: ServerRule[], watches: object[] = []) => read(putRules(ask('PUT', { rules: list, watches })));
const seen = async () => ((await read(events(ask('GET')))).body.events as Array<Record<string, unknown>>).toReversed();

describe('upgrading the database', () => {
  const old = (file: string, version = 1) => { const db = new (sqlite()!.DatabaseSync)(file); db.exec(`${UPGRADES[0].sql} PRAGMA user_version = ${version}; INSERT INTO series VALUES (1, 'OWN-1', 'waterLevel', 'm', 'observed', 'old', 1); INSERT INTO reading (series, time, value, received) VALUES (1, ${T0}, 5.2, 1);`); db.close(); };
  it('keeps what a file of the first version holds, and copies the file before changing it', () => {
    const file = path.join(folder(), 'riversight.db'); old(file);
    const s = new Storage(file);
    expect(s.version()).toBe(UPGRADES.length); expect(s.series()[0]).toMatchObject({ count: 1, last: T0 }); expect(s.events(10)).toEqual([]);
    expect(s.copiedTo && existsSync(s.copiedTo)).toBe(true);
    const copy = new (sqlite()!.DatabaseSync)(s.copiedTo!); expect(copy.prepare('PRAGMA user_version').get()!.user_version).toBe(1); expect(copy.prepare('SELECT COUNT(*) AS n FROM reading').get()!.n).toBe(1); copy.close(); s.close();
    const again = new Storage(file); expect(again.copiedTo).toBeNull(); again.close();
  });
  it('a step that fails changes nothing at all', () => {
    const file = path.join(folder(), 'riversight.db'); old(file);
    expect(() => new Storage(file, [...UPGRADES, { what: 'faulty', sql: 'CREATE TABLE extra (x); INSERT INTO nowhere VALUES (1);' }])).toThrow(/nowhere/);
    const db = new (sqlite()!.DatabaseSync)(file); expect(db.prepare('PRAGMA user_version').get()!.user_version).toBe(1); expect(db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name IN ('extra', 'event')").get()!.n).toBe(0); db.close();
  });
  it('refuses a file of a newer version', () => { const file = path.join(folder(), 'riversight.db'); old(file, 99); expect(() => new Storage(file)).toThrow(/newer version/); });
  it('begins a new file without a copy', () => { const s = new Storage(path.join(folder(), 'new.db')); expect([s.version(), s.copiedTo]).toEqual([UPGRADES.length, null]); s.close(); });
});

describe('rules judged on the server', () => {
  it('notice a crossing and its end with no page open, with the rule and its basis', async () => {
    await rules([rule()]);
    await levels(0, [5, 5.5]); await levels(2, [6.1, 6.2]); await levels(4, [5.4]);
    expect(await seen()).toMatchObject([{ kind: 'limit', state: 'warning', previous: 'normal', value: 6.1, limit: 6, rule: 'High level', basis: 'Made up for a test', time: T0 + 2 * MIN, delivery: 'none' }, { state: 'normal', previous: 'warning', value: 5.4, time: T0 + 4 * MIN }]);
  });
  it('wait for the hold, also across two submissions', async () => {
    await rules([rule({ hold: 3 })]);
    await levels(0, [5, 5, 5, 6.1]); await levels(4, [6.2]);
    expect(await seen()).toEqual([]);
    await levels(5, [6.3]);
    expect(await seen()).toMatchObject([{ state: 'warning', value: 6.3 }]);
    await levels(6, [5, 5]); expect(await seen()).toHaveLength(1);
    await levels(8, [5]); expect(await seen()).toHaveLength(2);
  });
  it('compare in the unit of the rule, whatever the sender uses', async () => {
    await rules([rule()]);
    await send(ask('POST', { station: 'OWN-1', source: 'T', nature: 'observed', readings: [{ time: T0, metric: 'waterLevel', unit: 'cm', value: 500 }, { time: T0 + MIN, metric: 'waterLevel', unit: 'cm', value: 610 }] }));
    expect(await seen()).toMatchObject([{ value: expect.closeTo(6.1, 9), unit: 'm' }]);
  });
  it('apply only to their stations, and not while switched off', async () => {
    await rules([rule({ stations: ['OTHER-1'] }), rule({ id: 'r2', enabled: false })]);
    await levels(0, [5, 9]); expect(await seen()).toEqual([]);
  });
  it('do not rewrite the past when a reading arrives late, and begin afresh when the rules change', async () => {
    await rules([rule()]); await levels(10, [5, 5.1]); await levels(3, [9]);
    expect(await seen()).toEqual([]);
    await rules([rule({ value: 5 })]); await levels(12, [5.2]);
    expect(await seen()).toMatchObject([{ limit: 5, value: 5.2 }]);
  });
  it('critical outranks warning', async () => { await rules([rule(), rule({ id: 'r2', name: 'Very high', severity: 'critical', value: 8 })]); await levels(0, [5, 8.5, 7, 5]); expect((await seen()).map((e) => [e.state, e.limit])).toEqual([['critical', 8], ['warning', 8], ['normal', 6]]); });
  it('are refused as a whole when one is faulty', async () => {
    await rules([rule()]);
    const r = await rules([rule({ basis: '' }), rule()], [{ station: 'own', everyMinutes: 5 }, { station: 'OWN-1', everyMinutes: 0.5 }]);
    expect(r.status).toBe(400); expect(r.body.error.problems.map((p: { at: string }) => p.at)).toEqual(['rules[0]', 'watches[0]', 'watches[1]']);
    expect((await read(getRules(ask('GET')))).body.rules).toHaveLength(1);
    expect((await read(putRules(ask('PUT', { rules: 'all' })))).status).toBe(400);
  });
});

describe('stations that fall silent', () => {
  it('are noticed once, and again when they return', async () => {
    await rules([], [{ station: 'OWN-1', everyMinutes: 30 }, { station: 'NEVER-1', everyMinutes: 5 }]);
    const s = openStorage(process.env.RIVERSIGHT_DATA_DIR!), sub = (minute: number) => { const r = readSubmission({ station: 'OWN-1', source: 'T', nature: 'observed', readings: [{ time: T0 + minute * MIN, metric: 'waterLevel', unit: 'm', value: 5 }] }, T0 + 1e9); if (r.ok) s.add(r.submission, T0); };
    sub(0); checkSilence(s, T0 + 30 * MIN); expect(s.events(9)).toEqual([]);
    checkSilence(s, T0 + 31 * MIN); checkSilence(s, T0 + 90 * MIN);
    expect(s.events(9)).toMatchObject([{ kind: 'silence', station: 'OWN-1', time: T0, limit: 30 }]);
    expect((await read(events(ask('GET')))).body.silent).toEqual([{ station: 'OWN-1', since: T0 }]);
    sub(95); checkSilence(s, T0 + 96 * MIN);
    expect(s.events(9)[0]).toMatchObject({ kind: 'back', state: 'reporting' }); expect(s.silences().size).toBe(0);
  });
  it('are forgotten when nobody watches them any more', async () => { await rules([], [{ station: 'OWN-1', everyMinutes: 1 }]); await levels(0, [5]); expect(openStorage(process.env.RIVERSIGHT_DATA_DIR!).silences().size).toBe(1); await rules([], []); expect(openStorage(process.env.RIVERSIGHT_DATA_DIR!).silences().size).toBe(0); });
});

describe('passing events on', () => {
  const observed = async (nature = 'observed') => { await rules([rule()]); await levels(0, [5], { nature, station: `S-${nature.slice(0, 3).toUpperCase()}` }); await levels(1, [7], { nature, station: `S-${nature.slice(0, 3).toUpperCase()}` }); return openStorage(process.env.RIVERSIGHT_DATA_DIR!); };
  it('needs an address, which must be secure or on this computer', () => { expect(notifyAddress({})).toBeNull(); expect(notifyAddress({ RIVERSIGHT_NOTIFY_URL: 'http://example.com/x' })).toBeNull(); expect(notifyAddress({ RIVERSIGHT_NOTIFY_URL: 'file:///etc/passwd' })).toBeNull(); expect(notifyAddress({ RIVERSIGHT_NOTIFY_URL: 'http://localhost:9/x' })).toBe('http://localhost:9/x'); expect(notifyAddress({ RIVERSIGHT_NOTIFY_URL: 'https://example.com/x' })).toBe('https://example.com/x'); });
  it('sends observed events once, in words and in full, without the token', async () => {
    vi.stubEnv('RIVERSIGHT_NOTIFY_URL', 'http://localhost:9/x'); vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })));
    const s = await observed(); vi.unstubAllGlobals();
    const sent: Array<[string, RequestInit]> = [], to = (async (u: string, i: RequestInit) => { sent.push([u, i]); return new Response(null, { status: 204 }); }) as unknown as typeof fetch;
    await deliver(s, T0, to); await deliver(s, T0, to);
    expect(sent).toHaveLength(1); expect(JSON.parse(String(sent[0][1].body))).toMatchObject({ application: 'RIVERSIGHT', text: 'S-OBS: waterLevel is warning, 7 m (limit 6, High level)', notice: expect.stringContaining('Not an official warning'), event: { value: 7 } });
    expect(JSON.stringify(sent)).not.toContain(TOKEN); expect(s.events(1)[0].delivery).toBe('sent');
  });
  it('never sends simulated values, model output or values of unstated origin', async () => { vi.stubEnv('RIVERSIGHT_NOTIFY_URL', 'http://localhost:9/x'); for (const n of ['simulated', 'model', 'unstated']) { const s = await observed(n); expect(s.events(1)[0]).toMatchObject({ nature: n, delivery: 'none' }); } });
  it('tries again, and gives up after five times', async () => {
    vi.stubEnv('RIVERSIGHT_NOTIFY_URL', 'http://localhost:9/x'); const fail = vi.fn(async () => { throw new Error('down'); }); vi.stubGlobal('fetch', fail);
    const s = await observed(); await vi.waitFor(() => expect(s.writes(9).some((w) => w.action === 'Passed an event on')).toBe(true)); vi.unstubAllGlobals();
    for (let i = 0; i < 8; i++) await deliver(s, T0, fail as unknown as typeof fetch);
    expect(fail).toHaveBeenCalledTimes(WATCH_LIMITS.tries); expect(s.events(1)[0].delivery).toBe('failed');
  });
});

describe('the log of writes', () => {
  it('holds who sent what and what became of it, also when it was refused, and never the token', async () => {
    await send(ask('POST', { station: 'OWN-1', source: 'T', nature: 'observed', readings: [{ time: T0, metric: 'waterLevel', unit: 'm', value: 5 }] }, { 'x-riversight-sender': 'Logger 7 <b>' }));
    await send(ask('POST', { station: 'OWN-1', source: 'T', nature: 'observed', readings: [{ time: 'noon', metric: 'waterLevel', unit: 'm', value: 5 }] }));
    await send(ask('POST', { station: 'OWN-1', source: 'T', nature: 'model', readings: [{ time: T0, metric: 'waterLevel', unit: 'm', value: 5 }] }));
    await signIn(ask('POST', { token: 'wrong-guess' }, { authorization: '' }));
    await removeSeries(ask('DELETE'), { params: Promise.resolve({ id: '1' }) });
    const log = (await read(writes(ask('GET')))).body.writes as Array<Record<string, string>>;
    expect(log.toReversed().map((w) => [w.action, w.sender, w.result])).toEqual([
      ['Readings sent', 'Logger 7 b', '1 stored, 0 already there, 0 in conflict'], ['Readings sent', 'a script with the token', 'Refused: 1 faults, the first readings[0]'],
      ['Readings sent', 'a script with the token', expect.stringContaining('Refused: waterLevel of OWN-1 is stored as "observed"')], ['Refused', 'a browser', 'No token, or a wrong one'], ['Series deleted', 'a script with the token', 'waterLevel, 1 readings'],
    ]);
    expect(JSON.stringify(log)).not.toContain(TOKEN); expect(JSON.stringify(log)).not.toContain('wrong-guess');
  });
  it('is closed to strangers', async () => { for (const f of [writes, events, getRules]) expect((await f(ask('GET', undefined, { authorization: 'Bearer no' }))).status).toBe(401); });
});
