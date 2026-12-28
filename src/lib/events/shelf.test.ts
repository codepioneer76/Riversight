import { describe, expect, it } from 'vitest';
import type { LimitEvent } from './detect';
import { EMPTY_LOG, isOpen, isShelved, readAlertLog, type Shelf } from './shelf';

const shelf: Shelf = { id: 's', scope: 'data', stationId: 'A', metric: 'lad', from: 100, until: 200, reason: 'Sensor under repair', by: '', createdAt: '2026-01-01' };
const event = (timestamp: number, over: Partial<LimitEvent> = {}): LimitEvent => ({ id: 'e', stationId: 'A', metric: 'lad', state: 'warning', previous: 'normal', value: 1, limit: 2, ruleId: 'r', timestamp, acknowledged: false, ...over });

describe('shelving', () => {
  it('covers one measure of one station, from its start up to but not including its end', () => {
    expect([99, 100, 199, 200].map((t) => isShelved([shelf], 'data', event(t)))).toEqual([false, true, true, false]);
    expect(isShelved([shelf], 'data', event(150, { metric: 'turbidity' }))).toBe(false);
    expect(isShelved([shelf], 'data', event(150, { stationId: 'B' }))).toBe(false);
  });
  it('never crosses from imported to simulated readings', () => expect(isShelved([shelf], 'live', event(150))).toBe(false));
  it('takes a shelved event out of the open ones without acknowledging it', () => expect([event(1), event(1, { shelved: true }), event(1, { acknowledged: true })].map(isOpen)).toEqual([true, false, false]));
  it('drops damaged entries and keeps the rest', () => {
    const entry = { id: 'l', at: '2026-01-01', action: 'shelved', what: 'x', by: '', reason: '' };
    expect(readAlertLog({ shelves: [shelf, { ...shelf, until: 50 }, { ...shelf, metric: 'salt' }], log: [entry, { ...entry, action: 'deleted' }], actor: 'Shyam', notify: 'loud' })).toEqual({ shelves: [shelf], log: [entry], actor: 'Shyam', notify: 'off' });
    expect(readAlertLog(7)).toEqual(EMPTY_LOG);
  });
});
