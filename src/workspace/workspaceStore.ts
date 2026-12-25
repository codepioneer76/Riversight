'use client';
import { useSyncExternalStore } from 'react';
import { mockStations } from '@/data/mockStations';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import { createPersistentStore } from '@/lib/persistentStore';

export const COMMAND_PANELS = {
  map: 'Map', events: 'Event log', network: 'Network comparison', heat: 'Network over time', strips: 'Synchronised strips', incidents: 'Open incidents', readings: 'Station readings', gauge: 'Depth gauge',
} as const;
export type CommandPanel = keyof typeof COMMAND_PANELS;
/** The last two live in the inspector; the others can be moved and resized. */
export const DOCKED_PANELS: CommandPanel[] = ['map', 'events', 'network', 'heat', 'strips', 'incidents'];
/** Twelfths of the window. */
export const PANEL_WIDTHS = [3, 4, 6, 8, 9, 12] as const;
export const DEFAULT_WIDTHS: Record<CommandPanel, number> = { map: 8, events: 4, network: 12, heat: 8, incidents: 4, strips: 12, readings: 12, gauge: 12 };

/** What a saved layout holds. */
export interface Arrangement {
  /** Open workspaces, in tab order. */
  tabs: string[];
  sidebarCollapsed: boolean;
  inspectorOpen: boolean;
  /** Visible Command Center panels, in display order. */
  panels: CommandPanel[];
  widths: Record<CommandPanel, number>;
  /** Pixels of each resizable pane the user has moved, by pane. */
  sizes: Record<string, number>;
}
export interface SavedLayout extends Arrangement { id: string; name: string }
export interface WorkspacePreferences extends Arrangement {
  stationId: string;
  /** Single-key shortcuts. Some assistive software needs them off. */
  shortcuts: boolean;
  /** Workspace opened by the Start command and the logo. */
  home: string;
  layouts: SavedLayout[];
}

const paths = new Set(NAVIGATION_ITEMS.map((n) => n.path));
const allPanels = Object.keys(COMMAND_PANELS) as CommandPanel[];
export const DEFAULT_ARRANGEMENT: Arrangement = { tabs: ['/'], sidebarCollapsed: false, inspectorOpen: true, panels: ['map', 'events', 'network', 'heat', 'incidents', 'strips', 'readings', 'gauge'], widths: DEFAULT_WIDTHS, sizes: {} };
const INITIAL: WorkspacePreferences = { ...DEFAULT_ARRANGEMENT, stationId: 'STN-001', shortcuts: true, home: '/', layouts: [] };
export const MAX_LAYOUTS = 20;

const record = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const strings = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((v): v is string => typeof v === 'string'))] : []);

function readArrangement(r: Record<string, unknown>): Arrangement {
  const tabs = strings(r.tabs).filter((t) => paths.has(t));
  const widths = record(r.widths);
  return {
    tabs: tabs.length ? tabs : ['/'],
    sidebarCollapsed: r.sidebarCollapsed === true,
    inspectorOpen: r.inspectorOpen !== false,
    panels: Array.isArray(r.panels) ? strings(r.panels).filter((p): p is CommandPanel => allPanels.includes(p as CommandPanel)) : DEFAULT_ARRANGEMENT.panels,
    widths: Object.fromEntries(allPanels.map((p) => [p, PANEL_WIDTHS.find((w) => w === widths[p]) ?? DEFAULT_WIDTHS[p]])) as Record<CommandPanel, number>,
    sizes: Object.fromEntries(Object.entries(record(r.sizes)).filter((e): e is [string, number] => typeof e[1] === 'number' && e[1] >= 0 && e[1] < 10_000).slice(0, 60)),
  };
}

export function readPreferences(x: unknown): WorkspacePreferences {
  const r = record(x);
  return {
    ...readArrangement(r),
    stationId: mockStations.some((s) => s.id === r.stationId) ? (r.stationId as string) : INITIAL.stationId,
    shortcuts: r.shortcuts !== false,
    home: typeof r.home === 'string' && paths.has(r.home) ? r.home : '/',
    layouts: (Array.isArray(r.layouts) ? r.layouts : []).slice(0, MAX_LAYOUTS).map(record).filter((l) => typeof l.id === 'string' && typeof l.name === 'string' && l.name.trim() !== '')
      .map((l) => ({ ...readArrangement(l), id: l.id as string, name: (l.name as string).slice(0, 60) })),
  };
}

export const workspaceStore = createPersistentStore<WorkspacePreferences>('riversight.workspace.v2', INITIAL, readPreferences);

const pick = ({ tabs, sidebarCollapsed, inspectorOpen, panels, widths, sizes }: Arrangement): Arrangement => ({ tabs, sidebarCollapsed, inspectorOpen, panels, widths, sizes });
export function saveLayout(name: string): boolean {
  const p = workspaceStore.getSnapshot(), clean = name.trim().slice(0, 60);
  const same = p.layouts.find((l) => l.name.toLowerCase() === clean.toLowerCase());
  if (!clean || (!same && p.layouts.length >= MAX_LAYOUTS)) return false;
  const layout: SavedLayout = { ...pick(p), id: same?.id ?? crypto.randomUUID(), name: clean };
  workspaceStore.set({ ...p, layouts: same ? p.layouts.map((l) => (l.id === same.id ? layout : l)) : [...p.layouts, layout] });
  return true;
}
export const applyLayout = (a: Arrangement) => workspaceStore.set((p) => ({ ...p, ...pick(a) }));
export const removeLayout = (id: string) => workspaceStore.set((p) => ({ ...p, layouts: p.layouts.filter((l) => l.id !== id) }));

export const togglePanel = (id: CommandPanel) => workspaceStore.set((p) => ({ ...p, panels: p.panels.includes(id) ? p.panels.filter((x) => x !== id) : [...p.panels, id] }));

export function useWorkspace() {
  const prefs = useSyncExternalStore(workspaceStore.subscribe, workspaceStore.getSnapshot, workspaceStore.getServerSnapshot);
  return { ...prefs, update: (change: Partial<WorkspacePreferences>) => workspaceStore.set((p) => ({ ...p, ...change })) };
}
