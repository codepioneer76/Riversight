/** SAMPLE alerts for demonstrating the alert centre. They are not derived from readings. */
import type { Alert, AlertSeverity, AlertStats, AlertType } from '@/types/alert';
import { DEMO_THRESHOLDS as T } from '@/config/demoThresholds';
import { findStation } from '@/data/mockStations';

interface AlertSeed {
  type: AlertType;
  severity: AlertSeverity;
  stationId: string;
  title: string;
  message: string;
  value?: number;
  threshold?: number;
  unit?: string;
  hoursAgo: number;
  acknowledged?: boolean;
  resolved?: boolean;
}

const seeds: AlertSeed[] = [
  { type: 'low_lad', severity: 'critical', stationId: 'STN-001', title: 'Depth below critical limit', message: 'Sample LAD reading is below the demonstration critical limit.', value: 1.2, threshold: T.lad.critical, unit: 'm', hoursAgo: 1 },
  { type: 'telemetry_failure', severity: 'critical', stationId: 'STN-006', title: 'Station not reporting', message: 'Sample alert for a station that has stopped sending data.', hoursAgo: 2 },
  { type: 'low_lad', severity: 'warning', stationId: 'STN-002', title: 'Depth below warning limit', message: 'Sample LAD reading is below the demonstration warning limit.', value: 1.9, threshold: T.lad.warning, unit: 'm', hoursAgo: 3 },
  { type: 'high_sediment', severity: 'warning', stationId: 'STN-003', title: 'High sediment concentration', message: 'Sample concentration is above the demonstration warning limit.', value: 640, threshold: T.sedimentConcentration.warning, unit: 'mg/L', hoursAgo: 5 },
  { type: 'abnormal_discharge', severity: 'warning', stationId: 'STN-004', title: 'High discharge', message: 'Sample discharge is above the demonstration warning limit.', value: 3620, threshold: T.discharge.warning, unit: 'm³/s', hoursAgo: 8, acknowledged: true },
  { type: 'flood_warning', severity: 'critical', stationId: 'STN-005', title: 'Water level above critical limit', message: 'Sample water level is above the demonstration critical limit.', value: 12.3, threshold: T.waterLevel.critical, unit: 'm', hoursAgo: 12, acknowledged: true },
  { type: 'water_quality', severity: 'warning', stationId: 'STN-001', title: 'Low dissolved oxygen', message: 'Sample alert. No dissolved-oxygen limit is configured.', value: 4.1, unit: 'mg/L', hoursAgo: 16, acknowledged: true, resolved: true },
  { type: 'anomaly_detected', severity: 'info', stationId: 'STN-002', title: 'Unusual reading pattern', message: 'Sample alert. No anomaly detector is running.', hoursAgo: 21, acknowledged: true, resolved: true },
];

export function getSampleAlerts(now: number): Alert[] {
  return seeds.map((s, i) => ({
    id: `alert-${String(i + 1).padStart(3, '0')}`,
    stationId: s.stationId,
    stationName: findStation(s.stationId)?.name ?? s.stationId,
    type: s.type,
    severity: s.severity,
    title: s.title,
    message: s.message,
    value: s.value ?? null,
    threshold: s.threshold ?? null,
    unit: s.unit ?? '',
    timestamp: now - s.hoursAgo * 3_600_000,
    acknowledged: s.acknowledged ?? false,
    resolved: s.resolved ?? false,
  }));
}

export function summariseAlerts(alerts: Alert[]): AlertStats {
  const count = (f: (a: Alert) => boolean) => alerts.filter(f).length;
  return {
    total: alerts.length,
    critical: count((a) => a.severity === 'critical'),
    warning: count((a) => a.severity === 'warning'),
    info: count((a) => a.severity === 'info'),
    unacknowledged: count((a) => !a.acknowledged),
    resolved: count((a) => a.resolved),
  };
}
