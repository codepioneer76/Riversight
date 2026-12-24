export interface SedimentZone {
  id: string;
  name: string;
  coordinates: [number, number][];
  riskScore: number;         // 0-100
  accumulationRate: number;  // mm/year
  lastSurvey: string;
  severity: 'low' | 'moderate' | 'high' | 'critical';
}
