import { expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import FaultWatch from '@/workspace/FaultWatch';
import { MAX_FAULTS, allFaults, clearFaults, noteFault, readFaults } from './errorLogStore';

it('counts the same fault once, newest first, and forgets the oldest', () => {
  noteFault(new Error('a'), '/gis'); noteFault(new TypeError('b'), '/gis'); noteFault(new Error('a'), '/gis');
  expect(allFaults().map((f) => [f.message, f.times])).toEqual([['Error: a', 2], ['TypeError: b', 1]]);
  for (let i = 0; i < 60; i++) noteFault(`x${i}`, '/');
  expect(allFaults()).toHaveLength(MAX_FAULTS);
  expect(readFaults(JSON.parse(JSON.stringify(allFaults())))).toEqual(allFaults());
  expect(readFaults([{ at: 1 }, null, 'x'])).toEqual([]);
  clearFaults();
});
it('notices a fault that nothing else caught', () => {
  render(<FaultWatch />);
  act(() => { window.dispatchEvent(new ErrorEvent('error', { error: new Error('Unseen'), message: 'Unseen' })); });
  expect(allFaults()[0]).toMatchObject({ message: 'Error: Unseen', page: '/', times: 1 });
  clearFaults();
});
