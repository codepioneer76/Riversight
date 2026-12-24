export interface BathymetryProfile {
  id: string;
  stationId: string;
  surveyDate: string;
  crossSection: CrossSectionPoint[];
  minDepth: number;
  maxDepth: number;
  avgDepth: number;
  channelWidth: number;
  flowArea: number;     // m²
  remarks: string;
}

export interface CrossSectionPoint {
  distance: number;   // horizontal distance from left bank (m)
  depth: number;      // depth below water surface (m)
  elevation: number;  // bed elevation (m, datum undefined in sample data)
}

export interface DepthBand {
  from: number;       // m
  to: number;         // m
  percentage: number; // share of channel width
}
