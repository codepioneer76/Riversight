import type { ThresholdMetric } from '@/config/demoThresholds';

export interface Station {
  id: string;
  name: string;
  code: string;
  latitude: number;
  longitude: number;
  riverName: string;
  /** Demonstration chainage. Unsourced and inconsistent with the coordinates: do not use for calculation. */
  riverKm: number;
  type: StationType;
  status: StationStatus;
  sensors: ThresholdMetric[];
  installDate: string;
  elevation: number;       // m, unsourced demonstration value
  description: string;
}

export type StationType = 'primary' | 'secondary' | 'reference' | 'temporary';
export type StationStatus = 'active' | 'maintenance' | 'inactive' | 'error';
