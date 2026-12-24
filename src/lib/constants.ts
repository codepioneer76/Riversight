import { SensorMetric } from '@/types/telemetry';

export const TELEMETRY_UPDATE_INTERVAL = 2000; // ms
export const CHART_MAX_POINTS = 30;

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

export const NAVIGATION_ITEMS = [
  { label: 'Dashboard', path: '/', icon: 'LayoutDashboard', section: 'monitoring' },
  { label: 'Telemetry', path: '/telemetry', icon: 'Activity', section: 'monitoring' },
  { label: 'GIS map', path: '/gis', icon: 'Map', section: 'monitoring' },
  { label: 'Bathymetry', path: '/bathymetry', icon: 'Layers', section: 'analysis' },
  { label: 'Sample predictions', path: '/predictions', icon: 'Brain', section: 'analysis' },
  { label: 'Pressure replay', path: '/pressure', icon: 'Gauge', section: 'analysis' },
  { label: 'River training works', path: '/river-training', icon: 'Waypoints', section: 'engineering' },
  { label: 'Analytics', path: '/analytics', icon: 'BarChart3', section: 'analysis' },
  { label: 'Alerts', path: '/alerts', icon: 'Bell', section: 'system' },
];
