import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DAY, HOUR } from '@/lib/simulation/record';
import { nextTick, telemetryStore } from './telemetryStore';

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} }); vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('plays at the speed that was chosen, however often it can draw', () => {
  const stop = telemetryStore.subscribe(() => {});
  telemetryStore.setMode('record'); telemetryStore.setRange(10 * DAY, 40 * DAY); telemetryStore.seek(10 * DAY); telemetryStore.setSpeed(24); telemetryStore.setPlaying(true);
  vi.advanceTimersByTime(5050);
  const at = telemetryStore.getSnapshot().cursor;
  expect(Math.abs(at - (10 * DAY + 5 * 24 * HOUR))).toBeLessThanOrEqual(5 * HOUR);
  telemetryStore.setPlaying(false);
  vi.advanceTimersByTime(2000);
  expect(telemetryStore.getSnapshot().cursor).toBe(at);
  // The clock stops by itself at the end of the range.
  telemetryStore.setSpeed(720); telemetryStore.setPlaying(true); vi.advanceTimersByTime(4000);
  expect(telemetryStore.getSnapshot()).toMatchObject({ playing: false, cursor: 40 * DAY });
  stop();
});
it('leaves half of the time free when a step is slow to draw', () => expect([0, 20, 50, 80, 300].map(nextTick)).toEqual([100, 80, 50, 80, 300]));
