import { DEFAULT_ARRANGEMENT, DEFAULT_WIDTHS, type Arrangement } from './workspaceStore';

export const LAYOUT_PRESETS: Array<{ id: string; name: string; detail: string; arrangement: Arrangement }> = [
  { id: 'monitoring', name: 'Monitoring', detail: 'Map, events, network and strips', arrangement: DEFAULT_ARRANGEMENT },
  { id: 'map', name: 'Map first', detail: 'Full-width map, narrow sidebar', arrangement: { ...DEFAULT_ARRANGEMENT, sidebarCollapsed: true, tabs: ['/', '/gis', '/reach'], panels: ['map', 'heat', 'events', 'readings'], widths: { ...DEFAULT_WIDTHS, map: 12 } } },
  { id: 'engineering', name: 'Engineering', detail: 'Design studio, hydraulics and verification', arrangement: { ...DEFAULT_ARRANGEMENT, sidebarCollapsed: true, tabs: ['/river-training', '/hydraulics', '/bathymetry', '/reach', '/verification'] } },
  { id: 'analysis', name: 'Analysis', detail: 'History, forecasts and scenarios', arrangement: { ...DEFAULT_ARRANGEMENT, tabs: ['/', '/telemetry', '/analytics', '/predictions', '/scenarios'], panels: ['heat', 'strips', 'network', 'readings'], widths: { ...DEFAULT_WIDTHS, heat: 12 } } },
];
