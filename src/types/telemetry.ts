import type { ThresholdMetric } from '@/config/demoThresholds';

export interface TelemetryReading {
  id: string;
  stationId: string;
  timestamp: number;
  waterLevel: number;       // meters
  lad: number;              // meters (Least Available Depth)
  discharge: number;        // m³/s
  turbidity: number;        // NTU
  sedimentConcentration: number;     // mg/L (concentration)
  rainfall: number;         // mm/hr
  flowVelocity: number;     // m/s
  temperature: number;      // °C
  dissolvedOxygen: number;  // mg/L
  ph: number;               // pH
}

export interface SensorMetric {
  key: ThresholdMetric;
  label: string;
  unit: string;
  icon: string;
  color: string;
  min: number;
  max: number;
  decimals: number;
}

export interface TimeSeriesPoint {
  [key: string]: number;
  timestamp: number;
  value: number;
}
