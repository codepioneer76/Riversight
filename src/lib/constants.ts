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

export interface NavigationItem {
  label: string; path: string; icon: string; section: SectionId; keywords: string;
  /** The readings shown here follow the record clock, so the timeline is shown. */
  timeline?: boolean;
}
export type SectionId = 'operations' | 'analysis' | 'engineering' | 'library' | 'system';

export const NAVIGATION_SECTIONS: Array<{ key: SectionId; label: string }> = [
  { key: 'operations', label: 'Operations' },
  { key: 'analysis', label: 'River analysis' },
  { key: 'engineering', label: 'Engineering' },
  { key: 'library', label: 'Data and research' },
  { key: 'system', label: 'System' },
];

export const NAVIGATION_ITEMS: NavigationItem[] = [
  { label: 'Command center', path: '/', timeline: true, icon: 'LayoutDashboard', section: 'operations', keywords: 'dashboard overview home' },
  { label: 'Telemetry', path: '/telemetry', timeline: true, icon: 'Activity', section: 'operations', keywords: 'operations explorer sensors charts statistics export correlation' },
  { label: 'GIS studio', path: '/gis', timeline: true, icon: 'Map', section: 'operations', keywords: 'geospatial intelligence workstation measure layers geojson basemap' },
  { label: 'Stations and sensors', path: '/stations', timeline: true, icon: 'RadioTower', section: 'operations', keywords: 'management maintenance quality checks log calibration' },
  { label: 'Alerts and incidents', path: '/alerts', timeline: true, icon: 'Bell', section: 'operations', keywords: 'events alarms limits acknowledge' },
  { label: '3D reach', path: '/reach', icon: 'Box', section: 'analysis', keywords: 'digital twin terrain webgl bed water surface' },
  { label: 'Bathymetric lab', path: '/bathymetry', icon: 'Layers', section: 'analysis', keywords: 'section cross-section survey area' },
  { label: 'Navigable depth', path: '/depth', icon: 'Ship', section: 'analysis', keywords: 'lad least available depth channel draught' },
  { label: 'Sediment', path: '/sediment', timeline: true, icon: 'Mountain', section: 'analysis', keywords: 'load concentration grain size gradation d50' },
  { label: 'Historical analytics', path: '/analytics', timeline: true, icon: 'BarChart3', section: 'analysis', keywords: 'history duration exceedance histogram lag travel time seasonal' },
  { label: 'Forecast lab', path: '/predictions', timeline: true, icon: 'TrendingUp', section: 'analysis', keywords: 'predictive intelligence prediction backtest skill error' },
  { label: 'Hydraulic lab', path: '/hydraulics', icon: 'Waves', section: 'engineering', keywords: 'manning normal critical depth froude rating curve' },
  { label: 'Design studio', path: '/river-training', icon: 'Waypoints', section: 'engineering', keywords: 'river training works methodology case laboratory spur' },
  { label: 'Verification', path: '/verification', icon: 'BadgeCheck', section: 'engineering', keywords: 'examples tests published hds-4 errors' },
  { label: 'Scenarios', path: '/scenarios', timeline: true, icon: 'FlaskConical', section: 'engineering', keywords: 'what if flood size compare decision criteria risk' },
  { label: 'Data studio', path: '/data', timeline: true, icon: 'Database', section: 'library', keywords: 'manager import csv export datasets filter' },
  { label: 'Research library', path: '/research', icon: 'BookOpen', section: 'library', keywords: 'equations sources references notes' },
  { label: 'Reports', path: '/reports', timeline: true, icon: 'FileText', section: 'library', keywords: 'reporting center print html markdown' },
  { label: 'Pressure analysis', path: '/pressure', icon: 'Gauge', section: 'library', keywords: 'pipeline head pulse replay' },
  { label: 'Settings', path: '/settings', icon: 'Settings', section: 'system', keywords: 'configuration theme shortcuts backup reset layouts' },
  { label: 'Diagnostics', path: '/diagnostics', icon: 'Stethoscope', section: 'system', keywords: 'integration health checks connections storage webgl api' },
];
