import { beforeEach, describe, expect, it } from 'vitest';
import { GET as stations } from '@/app/api/stations/route';
import { RATE, countRequest, rateLimit, resetLimits } from './limit';

const from = (address?: string) => new Request('http://localhost/api/stations', address ? { headers: { 'x-forwarded-for': address } } : {});
const tries = (n: number, r: Request, now = 0, limit?: number) => { let ok = 0; for (let i = 0; i < n; i++) try { countRequest(r, now, limit); ok++; } catch { /* refused */ } return ok; };
beforeEach(resetLimits);

describe('limit on requests', () => {
  it('counts each client apart, and starts again after a minute', () => {
    expect(tries(12, from('10.0.0.1'), 0, 10)).toBe(10);
    expect(tries(3, from('10.0.0.2'), 0, 10)).toBe(3);
    expect(tries(12, from('10.0.0.1'), 60_000, 10)).toBe(10);
  });
  it('goes by the address that the nearest proxy wrote, not by what the client claims', () => expect(tries(6, from('1.1.1.1, 10.0.0.9'), 0, 5) + tries(6, from('2.2.2.2, 10.0.0.9'), 0, 5)).toBe(5));
  it('limits everyone together, so that invented addresses do not help', () => { let ok = 0; for (let i = 0; i < RATE.everyone + 50; i++) ok += tries(1, from(`10.1.${i >> 8}.${i & 255}`), 0, 10); expect(ok).toBe(RATE.everyone); });
  it('can be set or switched off, and ignores nonsense', () => {
    expect([undefined, '', '50', '0', '-3', 'many'].map((v) => rateLimit({ RIVERSIGHT_RATE_LIMIT: v }))).toEqual([300, 300, 50, 0, 300, 300]);
    expect(tries(500, from(), 0, 0)).toBe(500);
  });
  it('answers 429 with the time to wait, in the shape of every other error', async () => {
    tries(RATE.client, from('10.0.0.1'), Date.now());
    const r = await stations(from('10.0.0.1'));
    expect([r.status, r.headers.get('retry-after')]).toEqual([429, '60']);
    expect(await r.json()).toMatchObject({ success: false, error: { code: 'TOO_MANY_REQUESTS' } });
  });
});
