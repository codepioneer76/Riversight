import { SensorMetric } from '@/types/telemetry';

export const TELEMETRY_UPDATE_INTERVAL = 2000; // ms
export const CHART_MAX_POINTS = 30;

export const SENSOR_METRICS: SensorMetric[] = [
  {
    key: 'waterLevel',
    label: 'Water Level',
    unit: 'm',
    icon: 'Waves',
    color: '#3b82f6',
    min: 0,
    max: 15,
    decimals: 2,
  },
  {
    key: 'lad',
    label: 'LAD (Least Available Depth)',
    unit: 'm',
    icon: 'ArrowDownToLine',
    color: '#06b6d4',
    min: 0,
    max: 8,
    decimals: 2,
  },
  {
    key: 'discharge',
    label: 'Discharge',
    unit: 'm³/s',
    icon: 'Gauge',
    color: '#10b981',
    min: 0,
    max: 5000,
    decimals: 0,
  },
  {
    key: 'turbidity',
    label: 'Turbidity',
    unit: 'NTU',
    icon: 'CloudFog',
    color: '#f59e0b',
    min: 0,
    max: 500,
    decimals: 1,
  },
  {
    key: 'sedimentConcentration',
    label: 'Sediment Concentration',
    unit: 'mg/L',
    icon: 'Layers',
    color: '#ef4444',
    min: 0,
    max: 1000,
    decimals: 0,
  },
  {
    key: 'rainfall',
    label: 'Rainfall',
    unit: 'mm/hr',
    icon: 'CloudRain',
    color: '#8b5cf6',
    min: 0,
    max: 100,
    decimals: 1,
  },
  {
    key: 'flowVelocity',
    label: 'Flow Velocity',
    unit: 'm/s',
    icon: 'Zap',
    color: '#06b6d4',
    min: 0,
    max: 5,
    decimals: 2,
  },
];

export const NAVIGATION_ITEMS = [
  { label: 'Dashboard', path: '/', icon: 'LayoutDashboard', section: 'monitoring' },
  { label: 'Telemetry', path: '/telemetry', icon: 'Activity', section: 'monitoring' },
  { label: 'GIS Map', path: '/gis', icon: 'Map', section: 'monitoring' },
  { label: 'Bathymetry', path: '/bathymetry', icon: 'Layers', section: 'analysis' },
  { label: 'Sample Predictions', path: '/predictions', icon: 'Brain', section: 'analysis' },
  { label: 'Pressure Replay', path: '/pressure', icon: 'Gauge', section: 'analysis' },
  { label: 'River Training', path: '/river-training', icon: 'Waypoints', section: 'engineering' },
  { label: 'Analytics', path: '/analytics', icon: 'BarChart3', section: 'analysis' },
  { label: 'Alerts', path: '/alerts', icon: 'Bell', section: 'system' },
];
