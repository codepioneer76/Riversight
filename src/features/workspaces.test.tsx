import type { ReactElement, ReactNode } from 'react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import Analytics from '@/app/(workspaces)/analytics/page';
import Alerts from '@/app/(workspaces)/alerts/page';
import Bathymetry from '@/app/(workspaces)/bathymetry/page';
import DataStudio from '@/app/(workspaces)/data/page';
import Depth from '@/app/(workspaces)/depth/page';
import Diagnostics from '@/app/(workspaces)/diagnostics/page';
import Gis from '@/app/(workspaces)/gis/page';
import Hydraulics from '@/app/(workspaces)/hydraulics/page';
import Command from '@/app/(workspaces)/page';
import Predictions from '@/app/(workspaces)/predictions/page';
import Pressure from '@/app/(workspaces)/pressure/page';
import Reach from '@/app/(workspaces)/reach/page';
import Reports from '@/app/(workspaces)/reports/page';
import Research from '@/app/(workspaces)/research/page';
import RiverTraining from '@/app/(workspaces)/river-training/page';
import Scenarios from '@/app/(workspaces)/scenarios/page';
import Sediment from '@/app/(workspaces)/sediment/page';
import Settings from '@/app/(workspaces)/settings/page';
import Stations from '@/app/(workspaces)/stations/page';
import Telemetry from '@/app/(workspaces)/telemetry/page';
import Verification from '@/app/(workspaces)/verification/page';
import { addDataset, datasetCollection } from '@/data/datasetStore';
import { mockStations } from '@/data/mockStations';
import { telemetryStore, type FeedMode } from '@/hooks/telemetryStore';
import { newDataset } from '@/lib/datasets/dataset';

vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push() {}, replace() {}, prefetch() {} }), usePathname: () => '/', useSearchParams: () => new URLSearchParams() }));

/** Whether a page shows readings, so that it must say what they are. */
const PAGES: Array<[name: string, page: () => ReactElement, readings: boolean]> = [
  ['Command center', Command, true], ['Telemetry', Telemetry, true], ['GIS studio', Gis, false], ['Stations', Stations, false], ['Alerts', Alerts, true], ['3D reach', Reach, false], ['Bathymetric lab', Bathymetry, false], ['Navigable depth', Depth, false], ['Sediment', Sediment, false],
  ['Historical analytics', Analytics, true], ['Forecast lab', Predictions, true], ['Hydraulic lab', Hydraulics, false], ['Design studio', RiverTraining, false], ['Verification', Verification, false], ['Scenarios', Scenarios, false], ['Data studio', DataStudio, false], ['Research library', Research, false], ['Reports', Reports, false], ['Pressure analysis', Pressure, false], ['Settings', Settings, false], ['Diagnostics', Diagnostics, false],
];
const T = Date.UTC(2026, 5, 1), H = 3_600_000;
/** jsdom has no 3D drawing. The page then shows its own message, and the browser tests cover the rest. */
let faults: string[] = [];
beforeAll(async () => {
  class Watcher { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
  vi.stubGlobal('ResizeObserver', Watcher); vi.stubGlobal('IntersectionObserver', Watcher);
  vi.stubGlobal('matchMedia', (media: string) => ({ media, matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal('fetch', async () => Response.json({ storage: 'off', allowed: false }));
  HTMLCanvasElement.prototype.getContext = () => null;
  await datasetCollection.ready();
  await addDataset(newDataset({ id: 'real', name: 'Gauge at the bridge', kind: 'time-series', source: 'Owner of the gauge', columns: ['time', 'level'], rows: Array.from({ length: 300 }, (_, i) => [T + i * H, 5 + Math.sin(i / 9)]), fields: [{ metric: 'waterLevel', unit: 'm' }], nature: 'observed', stationId: mockStations[0].id }));
});
beforeEach(() => { faults = []; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/WebGL/.test(String(a[0]))) faults.push(a.map(String).join(' ').slice(0, 300)); }); });
afterAll(async () => { await datasetCollection.replace([]); vi.unstubAllGlobals(); });

describe.each(['live', 'record', 'data'] as FeedMode[])('every workspace with the clock on “%s”', (mode) => {
  it.each(PAGES)('%s draws without a fault, has one heading, and says what its readings are', async (_, Page, readings) => {
    const stop = telemetryStore.subscribe(() => {}); act(() => telemetryStore.setMode(mode));
    expect(telemetryStore.getSnapshot().mode).toBe(mode);
    const { container, unmount } = render(<main><Page /></main>);
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    if (readings) expect(container.textContent).toMatch(mode === 'data' ? /stated by you to be observations|your data/i : /simulated|synthetic/i);
    expect(container.textContent).not.toMatch(/\bNaN\b|undefined|\[object Object\]|Infinity/);
    unmount(); stop();
    expect(faults).toEqual([]);
  });
});
