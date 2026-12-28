/**
 * Centreline of the Ganga past Varanasi, traced by hand from the OpenStreetMap
 * standard map at zoom 13 on 24 December 2026. © OpenStreetMap contributors, ODbL.
 * Points follow the flow. Expect errors of 50 to 100 m: good for display and
 * orientation, not for survey or design. Widths are read from the same map and
 * depend on the river stage it shows.
 */
import { offset, pathLength, pointAlong, type LngLat } from '@/lib/geo/geodesy';

export const RIVER_CENTRELINE: LngLat[] = [
  [82.9109, 25.2026], [82.9238, 25.205], [82.9367, 25.2069], [82.95, 25.208], [82.9644, 25.2079], [82.9791, 25.2075],
  [82.993, 25.2079], [83.0047, 25.2104], [83.014, 25.2155], [83.0212, 25.2223], [83.0263, 25.2295], [83.0291, 25.2363],
  [83.0299, 25.2429], [83.0296, 25.2494], [83.0277, 25.2554], [83.0248, 25.2612], [83.0219, 25.2669], [83.0192, 25.2725],
  [83.0159, 25.2781], [83.0123, 25.2836], [83.0099, 25.2897], [83.0095, 25.2962], [83.011, 25.3026], [83.0139, 25.308],
  [83.018, 25.3126], [83.0232, 25.3166], [83.0292, 25.32], [83.0356, 25.3228], [83.0423, 25.3252], [83.0498, 25.3274],
  [83.0584, 25.3295], [83.0675, 25.3312], [83.0767, 25.3324], [83.086, 25.3327], [83.0952, 25.3328], [83.104, 25.3321],
  [83.1126, 25.3296], [83.1217, 25.3271], [83.1309, 25.3262], [83.1393, 25.3267],
];

export const RIVER_LENGTH = pathLength(RIVER_CENTRELINE);

export const riverRouteGeoJSON: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    properties: { name: 'Ganga centreline, Varanasi', source: 'Traced from OpenStreetMap (ODbL), about 50 to 100 m accuracy' },
    geometry: { type: 'LineString', coordinates: RIVER_CENTRELINE },
  }],
};

export interface SedimentZone {
  id: string;
  name: string;
  /** Distance along the traced centreline, in km from its upstream end. */
  fromKm: number;
  toKm: number;
  halfWidth: number;
  riskScore: number;
  accumulationRate: number;
  severity: 'low' | 'moderate' | 'high' | 'critical';
  ring: LngLat[];
}

function corridor(fromKm: number, toKm: number, halfWidth: number): LngLat[] {
  const steps = 12;
  const side = (sign: number) => Array.from({ length: steps + 1 }, (_, i) => {
    const at = pointAlong(RIVER_CENTRELINE, (fromKm + ((toKm - fromKm) * i) / steps) * 1000);
    return offset(at.point, -at.north * halfWidth * sign, at.east * halfWidth * sign);
  });
  return [...side(1), ...side(-1).reverse()];
}

const zone = (id: string, name: string, fromKm: number, toKm: number, halfWidth: number, riskScore: number, accumulationRate: number, severity: SedimentZone['severity']): SedimentZone =>
  ({ id, name, fromKm, toKm, halfWidth, riskScore, accumulationRate, severity, ring: corridor(fromKm, toKm, halfWidth) });

/** SAMPLE zones placed along the real centreline. Scores and rates are invented and have no survey behind them. */
export const sedimentZones: SedimentZone[] = [
  zone('sed-001', 'Zone A, upstream of Ramnagar', 13.4, 15.2, 200, 78, 12.5, 'high'),
  zone('sed-002', 'Zone B, Ramnagar to Assi', 18.2, 19.6, 180, 55, 8.2, 'moderate'),
  zone('sed-003', 'Zone C, downstream of Rajghat', 25.4, 27.2, 260, 42, 5.1, 'moderate'),
  zone('sed-004', 'Zone D, city bend', 20.6, 22.2, 150, 88, 15.3, 'critical'),
];
