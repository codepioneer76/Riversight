import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import FaultWatch from '@/workspace/FaultWatch';
import { MAX_FAULTS, allFaults, browserName, clearFaults, noteFault, readFaults, sendFaults, setSendsFaults } from './errorLogStore';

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

describe('sending faults to the own server', () => {
  const sent: Array<{ browser: string; faults: Array<{ message: string; page: string; times: number }> }> = [];
  const server = (ok: boolean) => vi.stubGlobal('fetch', vi.fn(async (_: string, init: RequestInit) => { if (ok) sent.push(JSON.parse(String(init.body))); return new Response(JSON.stringify(ok ? { kept: 1 } : { error: { message: 'Not now' } }), { status: ok ? 201 : 503 }); }));
  const settled = () => vi.waitFor(() => expect(allFaults().every((f) => f.unsent === 0)).toBe(true));
  afterEach(async () => { await setSendsFaults(false); clearFaults(); sent.length = 0; vi.unstubAllGlobals(); });

  it('sends nothing at all until the user asks for it', async () => { server(true); noteFault(new Error('a'), '/gis'); await Promise.resolve(); expect(await sendFaults()).toBeNull(); expect(fetch).not.toHaveBeenCalled(); });
  it('then sends what there is, and each new fault once, without the typed part of an address', async () => {
    server(true); noteFault(new Error('a'), '/gis?find=private'); noteFault(new Error('a'), '/gis?find=private');
    expect(await setSendsFaults(true)).toBeNull();
    expect(sent[0].faults).toEqual([{ message: 'Error: a', page: '/gis', version: expect.any(String), times: 2 }]);
    noteFault(new Error('a'), '/gis?find=private'); await settled();
    expect(sent[1].faults[0].times).toBe(1); expect(sent).toHaveLength(2);
  });
  it('keeps what did not arrive and sends it with the next', async () => {
    server(false); noteFault(new Error('a'), '/'); expect(await setSendsFaults(true)).toBe('Not now');
    server(true); noteFault(new Error('b'), '/'); await settled();
    expect(sent.flatMap((s) => s.faults.map((f) => f.message)).sort()).toEqual(['Error: a', 'Error: b']);
  });
  it('names the kind of browser and nothing that tells one person from another', () => {
    expect(browserName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36 Edg/150.0.3000.1')).toBe('Edge 150 on Windows');
    expect(browserName('Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0')).toBe('Firefox 153 on Linux');
    expect(browserName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Safari/605.1.15')).toBe('Safari 19 on macOS');
    expect(browserName('curl/8')).toBe('Another browser');
  });
});
