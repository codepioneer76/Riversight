import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { datasetCollection } from '@/data/datasetStore';
import { mockStations } from '@/data/mockStations';
import { telemetryStore } from '@/hooks/telemetryStore';
import { newDataset } from '@/lib/datasets/dataset';
import { exportTime, fixed, formatDayTime, formatDuration, formatRelativeTime, formatTimestamp } from '@/lib/formatters';
import { DAY } from '@/lib/simulation/record';
import { workspaceStore } from '@/workspace/workspaceStore';
import RangeControls from './RangeControls';
import Split from './Split';

afterEach(() => vi.useRealTimers());

describe('a movable border between two panes', () => {
  it('moves by arrow keys and by dragging, stays inside its limits, and is remembered', () => {
    HTMLElement.prototype.setPointerCapture = () => {};
    render(<Split id="test-split" label="List width" axis="x" sized="after" initial={300} min={200} max={400} before="a" after="b" />);
    const bar = screen.getByRole('separator', { name: 'List width' }), size = () => bar.getAttribute('aria-valuenow');
    expect(size()).toBe('300');
    // The sized pane is on the right, so moving the border left makes it wider.
    fireEvent.keyDown(bar, { key: 'ArrowLeft' }); expect(size()).toBe('316');
    fireEvent.keyDown(bar, { key: 'ArrowRight' }); fireEvent.keyDown(bar, { key: 'a' }); expect(size()).toBe('300');
    fireEvent.pointerMove(bar, { clientX: 10 }); expect(size()).toBe('300'); // not pressed
    fireEvent.pointerDown(bar, { clientX: 500, pointerId: 1 }); fireEvent.pointerMove(bar, { clientX: 450 }); expect(size()).toBe('350');
    expect(workspaceStore.getSnapshot().sizes['test-split']).toBe(300); // saved only when the drag ends
    fireEvent.pointerMove(bar, { clientX: 0 }); fireEvent.pointerUp(bar, { clientX: 0 }); expect(size()).toBe('400');
    expect(workspaceStore.getSnapshot().sizes['test-split']).toBe(400);
    fireEvent.doubleClick(bar); expect(size()).toBe('300');
    fireEvent.keyDown(bar, { key: 'ArrowLeft' }); fireEvent.keyDown(bar, { key: 'Home' }); expect(size()).toBe('300');
  });
  it('works across the page as well', () => {
    render(<Split id="test-split-y" label="Chart height" axis="y" sized="before" initial={300} min={200} max={400} before="a" after="b" />);
    const bar = screen.getByRole('separator'); expect(bar.getAttribute('aria-orientation')).toBe('horizontal');
    fireEvent.keyDown(bar, { key: 'ArrowDown' }); expect(bar.getAttribute('aria-valuenow')).toBe('316');
    fireEvent.keyDown(bar, { key: 'ArrowUp' }); fireEvent.keyDown(bar, { key: 'ArrowUp' }); expect(bar.getAttribute('aria-valuenow')).toBe('284');
  });
});

describe('exact start and end of the range', () => {
  it('takes days for the synthetic record, on Enter or on leaving the field, and nothing half typed', async () => {
    const u = userEvent.setup(), { rerender } = render(<RangeControls />);
    expect(screen.queryByRole('button')).toBeNull(); // the live feed has no range
    act(() => { telemetryStore.setMode('record'); telemetryStore.setRange(30 * DAY, 50 * DAY); }); rerender(<RangeControls />);
    const span = () => { const s = telemetryStore.getSnapshot(); return [s.from / DAY, s.to / DAY]; };
    await u.clear(screen.getByLabelText('From day')); await u.type(screen.getByLabelText('From day'), '35{Enter}'); expect(span()).toEqual([35, 50]);
    await u.clear(screen.getByLabelText('to day')); expect(screen.getByLabelText('to day').getAttribute('aria-invalid')).toBe('true'); await u.tab(); expect(span()).toEqual([35, 50]);
    await u.click(screen.getByRole('button', { name: 'Wider' })); expect(span()[0]).toBeLessThan(35);
    await u.click(screen.getByRole('button', { name: 'Whole series' })); expect(span()).toEqual([0, 90]);
    expect((screen.getByRole('button', { name: 'Wider' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('takes dates on this computer’s clock for imported data', async () => {
    const T = Date.UTC(2026, 5, 1), H = 3_600_000;
    await act(async () => { await datasetCollection.ready(); await datasetCollection.put(newDataset({ id: 'r', name: 'r', kind: 'time-series', source: 's', columns: ['time', 'level'], rows: Array.from({ length: 240 }, (_, i) => [T + i * H, 1]), fields: [{ metric: 'waterLevel', unit: 'm' }], stationId: mockStations[0].id })); });
    act(() => telemetryStore.setMode('data')); render(<RangeControls />);
    const from = screen.getByLabelText('From') as HTMLInputElement; expect(new Date(from.value).getTime()).toBe(telemetryStore.getSnapshot().from);
    const want = new Date(T + 48 * H), local = new Date(want.getTime() - want.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    fireEvent.change(from, { target: { value: local } }); fireEvent.blur(from);
    expect(telemetryStore.getSnapshot().from).toBe(T + 48 * H);
    await act(async () => { await datasetCollection.replace([]); });
  });
});

it('numbers and times are written so that they cannot be misread', () => {
  expect([fixed(-0.001, 2), fixed(-0.4, 0), fixed(-1.25, 1), fixed(NaN, 2), fixed(Infinity, 1)]).toEqual(['0.00', '0', '-1.3', '–', '–']);
  expect([formatDuration(90_000), formatDuration(3_600_000), formatDuration(48 * 3_600_000), formatDuration(10 * DAY)]).toEqual(['90 seconds', '60 minutes', '48 hours', '10 days']);
  const now = Date.UTC(2026, 11, 27); vi.useFakeTimers({ now });
  expect([5_000, 300_000, 5 * 3_600_000, 3 * DAY, 4000 * DAY].map((ago) => formatRelativeTime(now - ago))).toEqual(['5s ago', '5m ago', '5h ago', '3d ago', '10 years ago']);
  expect([formatTimestamp(37 * DAY), formatDayTime(37 * DAY), exportTime(37 * DAY)]).toEqual(Array(3).fill('Day 37, 00:00')); expect(exportTime(now)).toBe('2026-12-27T00:00:00.000Z');
  expect(formatDayTime(now)).toMatch(/2[67] Dec/); expect(formatTimestamp(now)).toMatch(/^\d\d:\d\d:\d\d$/);
});
