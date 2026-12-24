import { SensorMetric } from '@/types/telemetry';

export const TELEMETRY_UPDATE_INTERVAL = 2000; // ms
export const CHART_MAX_POINTS = 90; // three minutes at the update interval

export const SENSOR_METRICS: SensorMetric[] = [
  {
    key: 'waterLevel',
    label: 'Water level',
    shortLabel: 'Water level',
    unit: 'm',
    decimals: 2,
  },
  {
    key: 'lad',
    label: 'Least Available Depth (LAD)',
    shortLabel: 'LAD',
    unit: 'm',
    decimals: 2,
  },
  {
    key: 'discharge',
    label: 'Discharge',
    shortLabel: 'Discharge',
    unit: 'm³/s',
    decimals: 0,
  },
  {
    key: 'turbidity',
    label: 'Turbidity',
    shortLabel: 'Turbidity',
    unit: 'NTU',
    decimals: 1,
  },
  {
    key: 'sedimentConcentration',
    label: 'Sediment concentration',
    shortLabel: 'Sediment conc.',
    unit: 'mg/L',
    decimals: 0,
  },
  {
    key: 'rainfall',
    label: 'Rainfall',
    shortLabel: 'Rainfall',
    unit: 'mm/hr',
    decimals: 1,
  },
  {
    key: 'flowVelocity',
    label: 'Flow velocity',
    shortLabel: 'Flow velocity',
    unit: 'm/s',
    decimals: 2,
  },
];

export interface NavigationItem { label: string; path: string; icon: string; section: SectionId; keywords: string }
export type SectionId = 'operations' | 'analysis' | 'engineering' | 'library' | 'samples';

export const NAVIGATION_SECTIONS: Array<{ key: SectionId; label: string }> = [
  { key: 'operations', label: 'Operations' },
  { key: 'analysis', label: 'River analysis' },
  { key: 'engineering', label: 'Engineering' },
  { key: 'library', label: 'Library' },
  { key: 'samples', label: 'Samples' },
];

export const NAVIGATION_ITEMS: NavigationItem[] = [
  { label: 'Command center', path: '/', icon: 'LayoutDashboard', section: 'operations', keywords: 'dashboard overview home' },
  { label: 'Telemetry explorer', path: '/telemetry', icon: 'Activity', section: 'operations', keywords: 'sensors charts statistics export correlation' },
  { label: 'GIS workstation', path: '/gis', icon: 'Map', section: 'operations', keywords: 'map measure layers geojson basemap' },
  { label: 'Events', path: '/alerts', icon: 'Bell', section: 'operations', keywords: 'alerts alarms limits acknowledge' },
  { label: '3D reach', path: '/reach', icon: 'Box', section: 'analysis', keywords: 'terrain webgl bed water surface' },
  { label: 'Section lab', path: '/bathymetry', icon: 'Layers', section: 'analysis', keywords: 'bathymetry cross-section survey area' },
  { label: 'Navigable depth', path: '/depth', icon: 'Ship', section: 'analysis', keywords: 'lad least available depth channel draught' },
  { label: 'Sediment', path: '/sediment', icon: 'Mountain', section: 'analysis', keywords: 'load concentration grain size gradation d50' },
  { label: 'Hydraulics', path: '/hydraulics', icon: 'Waves', section: 'engineering', keywords: 'manning normal critical depth froude rating curve' },
  { label: 'River training works', path: '/river-training', icon: 'Waypoints', section: 'engineering', keywords: 'design methodology scenario laboratory' },
  { label: 'Verification', path: '/verification', icon: 'BadgeCheck', section: 'engineering', keywords: 'examples tests published hds-4 errors' },
  { label: 'Research library', path: '/research', icon: 'BookOpen', section: 'library', keywords: 'equations sources references notes' },
  { label: 'Data manager', path: '/data', icon: 'Database', section: 'library', keywords: 'import csv export datasets' },
  { label: 'Pressure replay', path: '/pressure', icon: 'Gauge', section: 'samples', keywords: 'pipeline' },
  { label: 'Seasonal patterns', path: '/analytics', icon: 'BarChart3', section: 'samples', keywords: 'analytics monthly' },
  { label: 'Model output layouts', path: '/predictions', icon: 'Brain', section: 'samples', keywords: 'predictions machine learning' },
];
