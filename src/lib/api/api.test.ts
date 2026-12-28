import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET as alerts } from '@/app/api/alerts/route';
import { GET as bathymetry } from '@/app/api/bathymetry/route';
import { GET as predictions } from '@/app/api/predictions/route';
import { GET as stations } from '@/app/api/stations/route';
import { GET as telemetry } from '@/app/api/telemetry/route';
import { handle } from './http';
import { MAX_HISTORY_POINTS } from './params';

const call = async (h: (r: Request) => Promise<Response>, query = '') => {
  const res = await h(new Request(`http://test/api${query}`));
  return { status: res.status, body: await res.json() };
};
afterEach(() => vi.restoreAllMocks());

describe('telemetry API', () => {
  it('returns one reading by default, marked as simulated', async () => {
    const r = await call(telemetry);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, meta: { simulated: true }, stationId: 'STN-001', data: { stationId: 'STN-001' } });
  });
  it.each([1, MAX_HISTORY_POINTS])('accepts the boundary points=%i', async (n) => {
    const r = await call(telemetry, `?mode=historical&points=${n}`);
    expect(r.body.data).toHaveLength(n);
  });
  it.each(['0', String(MAX_HISTORY_POINTS + 1), '200000', '-5', 'abc', '1.5', '1e3', '', '99999999999999999999'])('rejects points=%j', async (p) => {
    const r = await call(telemetry, `?mode=historical&points=${p}`);
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ success: false, error: { code: 'INVALID_PARAMETER', parameter: 'points' } });
  });
  it('separates malformed stations from unknown ones and never echoes the input', async () => {
    const bad = await call(telemetry, '?stationId=<script>');
    expect(bad.status).toBe(400);
    expect(JSON.stringify(bad.body)).not.toContain('script');
    expect((await call(telemetry, '?stationId=STN-999')).status).toBe(404);
  });
  it('rejects an unknown mode', async () => expect((await call(telemetry, '?mode=stream')).status).toBe(400));
});

describe('other APIs', () => {
  it('return 200 and say the data is simulated', async () => {
    for (const h of [stations, bathymetry, predictions, alerts]) {
      const r = await call(h);
      expect(r.status).toBe(200);
      expect(r.body.meta.simulated).toBe(true);
    }
  });
  it('alert totals match the alerts returned', async () => {
    const { body } = await call(alerts);
    expect(body.stats.total).toBe(body.data.length);
    expect(body.stats.critical + body.stats.warning + body.stats.info).toBe(body.stats.total);
  });
  it('predictions claim no model, confidence or accuracy', async () => {
    const { body } = await call(predictions);
    expect(body.modelsConnected).toBe(0);
    expect(JSON.stringify(body)).not.toMatch(/confidence"|accuracy/);
  });
  it('hides internal error details', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await handle(() => { throw new Error('secret path'); });
    expect(r.status).toBe(500);
    expect(await r.text()).not.toContain('secret');
  });
});
