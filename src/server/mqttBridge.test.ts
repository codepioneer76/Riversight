// @vitest-environment node
import { createServer, type Server } from 'node:http';
import { createServer as createSocket } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Aedes } from 'aedes';
import mqtt from 'mqtt';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/v1/observations/route';
import { checkSettings, startBridge, toReading } from '../../scripts/mqtt-bridge-core.mjs';
import example from '../../scripts/mqtt-bridge.example.json';
import { openStorage } from './storage';

const TOKEN = 'a-long-made-up-token-for-tests', TOPIC = { topic: 'river/OWN-1/level', station: 'OWN-1', metric: 'waterLevel', unit: 'm', nature: 'observed', source: 'Test broker', value: 'data.level', time: 'ts' };
const buffer = (x: unknown) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x));

describe('settings and messages of the MQTT bridge', () => {
  it('the example is complete, and faults are named', () => {
    expect(checkSettings(example)).toEqual([]);
    expect(checkSettings({ broker: 'mqtt://me:secret@x', site: 'x', topics: [{ topic: 'a/#' }, TOPIC, TOPIC] }).join(' ')).toMatch(/"site".*password.*"station" is missing.*mix stations.*listed twice/);
    expect(checkSettings(null)).toHaveLength(3);
  });
  it('reads a number or a place in JSON, and never makes up a time', () => {
    expect(toReading(TOPIC, buffer({ data: { level: '5.21' }, ts: 1_782_000_000 }), '').reading).toEqual({ metric: 'waterLevel', unit: 'm', value: 5.21, time: 1_782_000_000_000 });
    expect(toReading({ ...TOPIC, value: undefined, time: 'arrival' }, buffer('5.3'), '2026-07-01T00:00:00Z').reading).toMatchObject({ value: 5.3, time: '2026-07-01T00:00:00Z' });
    expect(toReading(TOPIC, buffer({ data: { level: 5 } }), 'now').error).toMatch(/no time/);
    expect(toReading(TOPIC, buffer({ data: { level: null }, ts: 1 }), '').error).toMatch(/no number/);
    expect(toReading(TOPIC, buffer('dry'), '').error).toMatch(/not JSON/);
    expect(toReading({ ...TOPIC, value: 'constructor.name' }, buffer({ ts: 1 }), '').error).toMatch(/no number/);
  });
});

describe('from a broker to the storage', () => {
  let broker: Aedes, port: number, site: Server, address: string, up = true, folder: string;
  const listen = (s: Server | ReturnType<typeof createSocket>) => new Promise<number>((r) => { s.listen(0, '127.0.0.1', () => r((s.address() as AddressInfo).port)); });
  let socket: ReturnType<typeof createSocket>;
  beforeAll(async () => {
    broker = await Aedes.createBroker(); socket = createSocket(broker.handle); port = await listen(socket);
    // The real route, behind a small web server that can be made to fail.
    site = createServer(async (q, a) => {
      if (!up) { a.writeHead(503).end('{}'); return; }
      const parts: Buffer[] = []; for await (const c of q) parts.push(c as Buffer);
      const r = await POST(new Request(`http://${q.headers.host}${q.url}`, { method: 'POST', headers: q.headers as Record<string, string>, body: Buffer.concat(parts) }));
      a.writeHead(r.status, { 'content-type': 'application/json' }).end(await r.text());
    });
    address = `http://127.0.0.1:${await listen(site)}`;
  });
  beforeEach(() => { folder = mkdtempSync(path.join(tmpdir(), 'riversight-mqtt-')); vi.stubEnv('RIVERSIGHT_DATA_DIR', folder); vi.stubEnv('RIVERSIGHT_TOKEN', TOKEN); up = true; });
  afterEach(() => { vi.unstubAllEnvs(); rmSync(folder, { recursive: true, force: true }); });
  afterAll(async () => { site.close(); socket.close(); await new Promise<void>((r) => { broker.close(() => r()); }); });

  const T = Date.parse('2026-07-01T00:30:00Z'), message = (i: number) => JSON.stringify({ data: { level: 5 + i / 100 }, ts: T + i * 60_000 });
  const values = () => { const s = openStorage(folder), x = s.series()[0]; return x ? s.readings(x.id, { from: 0, to: 8e15, limit: 100 }).map((r) => r[1]) : []; };
  const start = (clientId: string) => { const said: string[] = []; return { said, bridge: startBridge({ broker: `mqtt://127.0.0.1:${port}`, site: address, clientId, topics: [TOPIC] }, { token: TOKEN, wait: 30, log: (m: string) => said.push(m) }) }; };
  const publish = async (list: string[]) => { const c = await mqtt.connectAsync(`mqtt://127.0.0.1:${port}`); for (const m of list) await c.publishAsync(TOPIC.topic, m, { qos: 1 }); await c.endAsync(); };

  it('stores each message once, leaves out faulty ones, and names itself in the log', async () => {
    const { bridge, said } = start('b1');
    await vi.waitFor(() => expect(said.join()).toContain('Connected')); await new Promise((r) => { setTimeout(r, 50); });
    await publish([message(0), message(1), message(1), 'dry', message(2)]);
    await vi.waitFor(() => expect(values()).toEqual([5, 5.01, 5.02]));
    expect(bridge.count).toEqual({ stored: 3, repeated: 1, refused: 1 });
    expect(openStorage(folder).writes(1)[0].sender).toBe('MQTT bridge');
    await bridge.stop();
  });
  it('loses nothing while RIVERSIGHT is away, nor while the bridge itself is', async () => {
    const first = start('b2');
    await vi.waitFor(() => expect(first.said.join()).toContain('Connected')); await new Promise((r) => { setTimeout(r, 50); });
    up = false; await publish([message(0), message(1)]);
    await vi.waitFor(() => expect(first.said.join()).toContain('answered with 503')); expect(values()).toEqual([]);
    await first.bridge.stop();
    await publish([message(2)]); up = true;
    const second = start('b2');
    await vi.waitFor(() => expect(values()).toEqual([5, 5.01, 5.02]), { timeout: 5000 });
    await second.bridge.stop();
  });
});
