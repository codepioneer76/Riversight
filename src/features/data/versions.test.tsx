import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDataset, allDatasets, changeDataset, datasetCollection, removeDataset, returnTo } from '@/data/datasetStore';
import { VERSION_LIMITS, versionCollection } from '@/data/versionStore';
import { newDataset } from '@/lib/datasets/dataset';
import Correct from './Correct';
import DatasetDetails from './DatasetDetails';

vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));
const H = 3_600_000, T0 = Date.parse('2026-07-01T00:00:00Z');
const level = () => newDataset({ id: 'd1', name: 'Gauge', kind: 'time-series', source: 'Test', columns: ['Time', 'Level'], rows: Array.from({ length: 24 }, (_, i) => [T0 + i * H, i === 10 ? 60 : 5 + 0.01 * (i % 3)]), fields: [{ metric: null, unit: 'm' }] });
const now = () => allDatasets().find((d) => d.id === 'd1')!;
const nulls = (rows: number[][]) => rows.filter((r) => Number.isNaN(r[1])).length;

beforeEach(async () => { await datasetCollection.replace([]); await versionCollection.replace([]); await addDataset(level()); });

describe('versions of a dataset', () => {
  it('keeps what was there when the contents change, and nothing when only words change', async () => {
    await changeDataset('d1', { name: 'Gauge at the bridge' }, 'Renamed');
    expect(versionCollection.getSnapshot()).toHaveLength(0);
    await changeDataset('d1', { rows: now().rows.slice(0, 5) }, 'Cut short');
    expect(versionCollection.getSnapshot().map((v) => [v.revision, v.replacedBy, v.dataset.rows.length])).toEqual([[2, 'Cut short', 24]]);
    expect(now().revision).toBe(3);
  });
  it('goes back to an earlier version as a new one, which can be taken back too', async () => {
    await changeDataset('d1', { rows: now().rows.slice(0, 5) }, 'Cut short');
    expect(await returnTo(versionCollection.getSnapshot()[0])).toBeNull();
    expect(now().rows).toHaveLength(24);
    expect(now().history.at(-1)!.what).toBe('Returned to version 1');
    expect(versionCollection.getSnapshot().map((v) => v.dataset.rows.length).sort((a, b) => a - b)).toEqual([5, 24]);
  });
  it('keeps a limited number, the newest, and forgets them with the dataset', async () => {
    for (let i = 0; i < VERSION_LIMITS.each + 3; i++) await changeDataset('d1', { rows: now().rows.map((r) => [...r]) }, `Change ${i}`);
    const kept = versionCollection.getSnapshot();
    expect(kept).toHaveLength(VERSION_LIMITS.each);
    expect(Math.min(...kept.map((v) => v.revision))).toBe(4);
    await removeDataset('d1');
    expect(versionCollection.getSnapshot()).toHaveLength(0);
  });
});

describe('correcting on screen', () => {
  it('needs a choice and a reason, leaves the jump out and says what it did', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Correct d={now()} />);
    expect(screen.getByText('Choose readings above.')).toBeTruthy();
    await user.type(screen.getByLabelText('Only values above'), '50');
    expect(within(screen.getByRole('table', { name: 'Chosen readings' })).getByText('60')).toBeTruthy();
    const leave = screen.getByRole('button', { name: 'Leave out' });
    expect(leave).toHaveProperty('disabled', true);
    await user.type(screen.getByLabelText(/^Reason/), 'Sensor out of the water');
    await user.click(leave);
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('1 reading of “Level” left out: Sensor out of the water'));
    expect(nulls(now().rows)).toBe(1);
    rerender(<Correct d={now()} />);
    expect(within(screen.getByRole('table', { name: 'Corrections so far' })).getByText('missing')).toBeTruthy();
  });
  it('offers the version before the correction under Details', async () => {
    const user = userEvent.setup();
    await changeDataset('d1', { rows: now().rows.slice(0, 5) }, 'Cut short');
    render(<DatasetDetails d={now()} />);
    await user.click(screen.getByRole('button', { name: /Return to it, version 1/ }));
    await user.click(screen.getByRole('button', { name: 'Return to version 1' }));
    await waitFor(() => expect(now().rows).toHaveLength(24));
  });
});
