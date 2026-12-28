import { afterEach, describe, expect, it } from 'vitest';
import { DAY, HOUR } from './simulation/record';
import { axisLabel, axisTicks, formatMoment, formatPeriod, formatSpan, periodEnd, periodStart, zoneName } from './timeAxis';

const zone = process.env.TZ;
const inZone = (z: string) => { process.env.TZ = z; };
afterEach(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });
const at = (s: string) => new Date(s).getTime();

describe('periods of the calendar', () => {
  it('begin and end on this computer’s clock, with the week on a Monday', () => {
    inZone('Asia/Kolkata');
    expect(zoneName()).toMatch(/Kolkata|Calcutta/);
    const t = at('2026-07-15T18:45:00Z'); // 16 July, 00:15 in India: a Thursday
    expect(new Date(periodStart(t, 'hour')).toISOString()).toBe('2026-07-15T18:30:00.000Z');
    expect(new Date(periodStart(t, 'day')).toISOString()).toBe('2026-07-15T18:30:00.000Z');
    expect(new Date(periodStart(t, 'week')).toISOString()).toBe('2026-07-12T18:30:00.000Z');
    expect(new Date(periodStart(t, 'month')).toISOString()).toBe('2026-06-30T18:30:00.000Z');
    // A Sunday belongs to the week that began six days before.
    expect(periodStart(at('2026-07-19T06:00:00Z'), 'week')).toBe(at('2026-07-12T18:30:00Z'));
    for (const p of ['hour', 'day', 'week', 'month'] as const) { const s = periodStart(t, p), e = periodEnd(s, p); expect(s <= t && t < e).toBe(true); expect(periodStart(e, p)).toBe(e); }
  });
  it('last 23 and 25 hours on the days when the clocks change', () => {
    inZone('America/New_York');
    const day = (s: string) => { const a = periodStart(at(s), 'day'); return (periodEnd(a, 'day') - a) / HOUR; };
    expect([day('2026-03-08T17:00:00Z'), day('2026-11-01T17:00:00Z'), day('2026-06-01T17:00:00Z')]).toEqual([23, 25, 24]);
  });
  it('are named by their length', () => {
    inZone('Asia/Kolkata');
    const t = at('2026-07-12T18:30:00Z');
    expect(formatPeriod(t, 'hour')).toBe(formatMoment(t));
    expect(formatPeriod(t, 'day')).toBe('13 Jul 2026');
    expect(formatPeriod(t, 'week')).toBe('Week of 13 Jul 2026');
    expect(formatPeriod(at('2026-06-30T18:30:00Z'), 'month')).toBe('July 2026');
  });
});

describe('periods of the synthetic record, which has day numbers and no calendar', () => {
  it('count from its first day', () => {
    const t = 37 * DAY + 6.5 * HOUR;
    expect([periodStart(t, 'hour'), periodStart(t, 'day'), periodStart(t, 'week'), periodStart(t, 'month')]).toEqual([37 * DAY + 6 * HOUR, 37 * DAY, 35 * DAY, 30 * DAY]);
    expect((['hour', 'day', 'week', 'month'] as const).map((p) => (periodEnd(30 * DAY, p) - 30 * DAY) / HOUR)).toEqual([1, 24, 168, 720]);
    expect(formatPeriod(37 * DAY, 'hour')).toBe('Day 37, 00:00');
    expect(formatPeriod(37 * DAY, 'day')).toBe('Day 37');
    expect(formatPeriod(35 * DAY, 'week')).toBe('From day 35');
    expect(formatSpan(30 * DAY, 31 * DAY)).toBe('Day 30, 00:00 to Day 31, 00:00');
  });
});

describe('marks on a time axis', () => {
  const FROM = at('2026-01-05T03:20:00Z');
  it.each([6 * HOUR, 2 * DAY, 9 * DAY, 60 * DAY, 200 * DAY, 3 * 365 * DAY, 30 * 365 * DAY, 150 * 365 * DAY])('are few, in order, and inside a range of %i ms', (length) => {
    for (const z of ['Asia/Kolkata', 'America/New_York', 'UTC']) {
      inZone(z);
      const ticks = axisTicks(FROM, FROM + length);
      expect(ticks.length).toBeGreaterThanOrEqual(2); expect(ticks.length).toBeLessThanOrEqual(9);
      expect(ticks.every((t, i) => t >= FROM && t <= FROM + length && (i === 0 || t > ticks[i - 1]))).toBe(true);
      const names = ticks.map((t) => axisLabel(t, FROM, FROM + length));
      // Hours can come back on the next day, with the date of that day between them.
      if (length > 2 * DAY || length < DAY) expect(new Set(names).size).toBe(names.length); else expect(names.filter((n) => /[A-Z]/.test(n)).length).toBeGreaterThanOrEqual(1);
      expect(names.every((n, i) => n !== names[i - 1])).toBe(true);
    }
  });
  it('fit the synthetic record too', () => {
    expect(axisTicks(30 * DAY, 30 * DAY + 6 * HOUR)).toEqual([0, 1, 2, 3, 4, 5, 6].map((h) => 30 * DAY + h * HOUR));
    expect(axisTicks(30 * DAY, 50 * DAY).every((t) => t % DAY === 0)).toBe(true);
    expect([axisLabel(31 * DAY, 30 * DAY, 31.5 * DAY), axisLabel(31 * DAY, 30 * DAY, 50 * DAY)]).toEqual(['Day 31, 00:00', 'Day 31']);
  });
});
