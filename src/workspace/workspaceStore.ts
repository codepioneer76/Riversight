'use client';
import { useSyncExternalStore } from 'react';
import { mockStations } from '@/data/mockStations';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import { createPersistentStore } from '@/lib/persistentStore';

export const COMMAND_PANELS = {
  map: 'Map', readings: 'Station readings', strips: 'Synchronised strips', gauge: 'Depth gauge', network: 'Network comparison', events: 'Event log',
} as const;
export type CommandPanel = keyof typeof COMMAND_PANELS;

export interface WorkspacePreferences {
  /** Open workspaces, in tab order. */
  tabs: string[];
  sidebarCollapsed: boolean;
  inspectorOpen: boolean;
  stationId: string;
  panels: CommandPanel[];
}

const paths = new Set(NAVIGATION_ITEMS.map((n) => n.path));
const allPanels = Object.keys(COMMAND_PANELS) as CommandPanel[];
const INITIAL: WorkspacePreferences = { tabs: ['/'], sidebarCollapsed: false, inspectorOpen: true, stationId: 'STN-001', panels: allPanels };
const strings = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((v): v is string => typeof v === 'string'))] : []);

export function readPreferences(x: unknown): WorkspacePreferences {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  const tabs = strings(r.tabs).filter((t) => paths.has(t));
  return {
    tabs: tabs.length ? tabs : INITIAL.tabs,
    sidebarCollapsed: r.sidebarCollapsed === true,
    inspectorOpen: r.inspectorOpen !== false,
    stationId: mockStations.some((s) => s.id === r.stationId) ? (r.stationId as string) : INITIAL.stationId,
    panels: Array.isArray(r.panels) ? allPanels.filter((p) => strings(r.panels).includes(p)) : allPanels,
  };
}

export const workspaceStore = createPersistentStore<WorkspacePreferences>('riversight.workspace.v1', INITIAL, readPreferences);

export function useWorkspace() {
  const prefs = useSyncExternalStore(workspaceStore.subscribe, workspaceStore.getSnapshot, workspaceStore.getServerSnapshot);
  return { ...prefs, update: (change: Partial<WorkspacePreferences>) => workspaceStore.set((p) => ({ ...p, ...change })) };
}
