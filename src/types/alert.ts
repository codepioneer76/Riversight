export type AlertType =
  | 'low_lad' | 'high_sediment' | 'abnormal_discharge' | 'telemetry_failure'
  | 'flood_warning' | 'water_quality' | 'anomaly_detected';

export type AlertSeverity = 'critical' | 'warning' | 'info';

export interface Alert {
  id: string;
  stationId: string;
  stationName: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  /** Sample reading and the demonstration limit it is compared with, when the alert has one. */
  value: number | null;
  threshold: number | null;
  unit: string;
  timestamp: number;
  acknowledged: boolean;
  resolved: boolean;
}

export interface AlertStats {
  total: number;
  critical: number;
  warning: number;
  info: number;
  unacknowledged: number;
  resolved: number;
}
