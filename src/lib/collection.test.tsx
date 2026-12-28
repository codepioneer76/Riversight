import { afterEach, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import { createCollection } from './collection';

interface Item { id: string; n: number }
const read = (x: unknown): Item | null => { const r = x as Item | null; return typeof r?.id === 'string' && typeof r.n === 'number' ? { id: r.id, n: r.n } : null; };
let count = 0;
/** Two tabs that look at the same list. */
const tabs = async (o = {}) => { const name = `test-${count++}`, a = createCollection<Item>(name, read, { max: 5, ...o }), b = createCollection<Item>(name, read, { max: 5, ...o }); await Promise.all([a.ready(), b.ready()]); return { name, a, b }; };
const list = (c: { getSnapshot: () => Item[] }) => c.getSnapshot().map((x) => `${x.id}${x.n}`).join(' ');
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

it('keeps a change that is made while the saved items are still being read', async () => {
  const c = createCollection<Item>(`test-${count++}`, read, { max: 5 }), ready = c.ready();
  const first = c.put({ id: 'a', n: 1 }), second = c.put({ id: 'a', n: 2 }), third = c.put({ id: 'b', n: 1 }), gone = c.remove('b');
  await Promise.all([ready, first, second, third, gone]);
  expect([list(c), c.isReady()]).toEqual(['a2', true]);
});
it('tells the other tab, and keeps the order that was chosen', async () => {
  const { a, b } = await tabs(), told = vi.fn(); b.subscribe(told);
  await a.put({ id: 'a', n: 1 }); await a.put({ id: 'b', n: 1 }); await a.put({ id: 'c', n: 1 });
  await a.move('c', -1); await a.move('a', -1); await a.move('none', 1);
  await waitFor(() => expect(list(b)).toBe('a1 c1 b1'));
  expect(told).toHaveBeenCalled();
  await b.remove('a'); await waitFor(() => expect(list(a)).toBe('c1 b1'));
  await b.replace([{ id: 'x', n: 1 }, { id: 'y', n: 1 }]); await waitFor(() => expect(list(a)).toBe('x1 y1'));
  // Both change something at the same moment. Neither loses its own change.
  await Promise.all([a.put({ id: 'x', n: 7 }), b.put({ id: 'y', n: 8 })]);
  await waitFor(() => expect([list(a), list(b)]).toEqual(['x7 y8', 'x7 y8']));
});
it('goes on using an item that the browser had no room for, also after news from another tab', async () => {
  const { a, b } = await tabs();
  const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError'); });
  expect(await a.put({ id: 'big', n: 1 })).toBe(false);
  put.mockRestore();
  await b.put({ id: 'small', n: 1 });
  await waitFor(() => expect(list(a)).toBe('small1 big1'));
  expect(await a.put({ id: 'big', n: 2 })).toBe(true); await waitFor(() => expect(list(b)).toBe('small1 big2'));
});
it('drops damaged items, stops at its limit, and moves an older list out of local storage once', async () => {
  localStorage.setItem('old', JSON.stringify([{ id: 'a', n: 1 }, { id: 5 }, null, ...Array.from({ length: 9 }, (_, i) => ({ id: `x${i}`, n: i }))]));
  const { a } = await tabs({ legacyKey: 'old' });
  expect(list(a)).toBe('a1 x00 x11 x22 x33');
  expect(localStorage.getItem('old')).toBeNull();
  localStorage.setItem('old2', '{ not JSON'); expect(list((await tabs({ legacyKey: 'old2' })).a)).toBe('');
});
it('lasts until the page closes where there is no database', async () => {
  vi.spyOn(indexedDB, 'open').mockImplementation(() => { throw new DOMException('Denied', 'SecurityError'); });
  // The connection that other tests opened is still there, so this looks at a program that starts now.
  vi.resetModules(); const { createCollection: anew } = await import('./collection'), c = anew<Item>('none', read, { max: 5 });
  await c.ready(); expect(await c.put({ id: 'a', n: 1 })).toBe(false); expect(list(c)).toBe('a1');
});
