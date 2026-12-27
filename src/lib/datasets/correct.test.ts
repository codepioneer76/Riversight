import { describe, expect, it } from 'vitest';
import { CORRECTION_LIMITS, correct, flagsOf, pickRows, readCorrections } from './correct';

const H = 3_600_000;
const d = { columns: ['Time', 'Level (m)', 'Flow (m³/s)'], fields: [{ key: 'level', label: 'Level', unit: 'm', metric: 'waterLevel' as const }, { key: 'flow', label: 'Flow', unit: 'm³/s', metric: null }], rows: [[0, 5, 100], [H, 5.1, 101], [2 * H, 50, 102], [3 * H, NaN, 103], [4 * H, 5.2, 104]] };
type D = Parameters<typeof correct>[0] & Parameters<typeof flagsOf>[0];
const data = d as unknown as D;

describe('choosing readings', () => {
  it('takes a period and limits, and never a missing reading', () => {
    expect(pickRows(data, 1, { from: 0, to: 4 * H, above: null, below: null })).toEqual([0, 1, 2, 4]);
    expect(pickRows(data, 1, { from: H, to: 3 * H, above: null, below: null })).toEqual([1, 2]);
    expect(pickRows(data, 1, { from: 0, to: 9 * H, above: 10, below: null })).toEqual([2]);
    expect(pickRows(data, 1, { from: 0, to: 9 * H, above: null, below: 5.1 })).toEqual([0]);
  });
  it('points at a jump that comes back, and at nothing in two readings', () => {
    const rows = Array.from({ length: 30 }, (_, i) => [i * H, i === 12 ? 50 : 5 + 0.01 * (i % 3), 1]);
    expect(flagsOf({ ...data, rows }, 1).filter((f) => f.kind === 'spike').map((f) => f.from)).toEqual([12 * H]);
    expect(flagsOf({ ...data, rows: rows.slice(0, 2) }, 1)).toEqual([]);
  });
});

describe('correcting readings', () => {
  it('leaves one out, keeps what stood there, and leaves the dataset itself alone', () => {
    const r = correct(data, 1, [2], null, 'sensor out of the water', '2026-07-03T00:00:00Z');
    expect(r.rows[2]).toEqual([2 * H, NaN, 102]);
    expect(r.corrections).toEqual([{ at: '2026-07-03T00:00:00Z', time: 2 * H, column: 'Level (m)', was: 50, now: null, reason: 'sensor out of the water' }]);
    expect(r.what).toBe('1 reading of “Level (m)” left out: sensor out of the water');
    expect(data.rows[2][1]).toBe(50);
  });
  it('replaces a reading, also a missing one, and passes over those that already have the value', () => {
    const r = correct(data, 1, [2, 3, 0], 5, 'staff gauge', 'now');
    expect(r.rows.map((x) => x[1])).toEqual([5, 5.1, 5, 5, 5.2]);
    expect(r.corrections!.map((c) => c.was)).toEqual([50, null]);
    expect(correct(data, 1, [3], null, 'x', 'now').count).toBe(0);
  });
  it('adds to earlier corrections, and drops what is damaged when they are read back', () => {
    const one = correct(data, 1, [2], null, 'a', 'now'), two = correct({ ...data, ...one }, 2, [0], 99, 'b', 'later');
    expect(two.corrections).toHaveLength(2);
    expect(readCorrections(JSON.parse(JSON.stringify(two.corrections)))).toEqual(two.corrections);
    expect(readCorrections([{ ...two.corrections![0], was: 'x' }, { ...two.corrections![1], reason: 'r'.repeat(CORRECTION_LIMITS.reason + 1) }, null])).toEqual([]);
    expect(readCorrections('no')).toEqual([]);
  });
});
