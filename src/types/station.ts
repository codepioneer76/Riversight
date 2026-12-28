import type { ThresholdMetric } from '@/config/demoThresholds';

export interface Station {
  id: string;
  name: string;
  code: string;
  latitude: number;
  longitude: number;
  riverName: string;
  type: StationType;
  status: StationStatus;
  sensors: ThresholdMetric[];
  installDate: string;
  elevation: number | null; // m. Unsourced for demonstration stations
  description: string;
  /** Set for a station the user created. It never has simulated readings. */
  own?: true;
  /** Where the position and elevation come from, for the user's stations. */
  basis?: string;
}

export type StationType = 'primary' | 'secondary' | 'reference' | 'temporary';
export type StationStatus = 'active' | 'maintenance' | 'inactive' | 'error';
