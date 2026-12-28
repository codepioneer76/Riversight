import { analyse } from './load';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { HOUR, recordFor, type RecordShape } from '@/lib/simulation/record';

export interface Indicator { id: string; label: string; unit: string; decimals: number; value: number; /** Lower is worse for depth. */ worse: 'higher' | 'lower' }

/** Figures that sum up one scenario at one station over the whole record. */
export function indicators(stationId: string, shape: RecordShape): Indicator[] {
  const r = recordFor(stationId, shape), T = DEMO_THRESHOLDS;
  const top = (k: 'waterLevel' | 'discharge' | 'sedimentConcentration') => r.reduce((a, b) => (b[k] > a[k] ? b : a));
  const hours = (test: (x: (typeof r)[number]) => boolean) => r.filter(test).length;
  const peak = top('discharge');
  const I = (id: string, label: string, unit: string, decimals: number, value: number, worse: Indicator['worse'] = 'higher'): Indicator => ({ id, label, unit, decimals, value, worse });
  return [
    I('q', 'Highest discharge', 'm³/s', 0, peak.discharge), I('day', 'Reached on record day', '', 1, peak.timestamp / (24 * HOUR)), I('h', 'Highest water level', 'm', 2, top('waterLevel').waterLevel),
    I('hw', `Hours at or above ${T.waterLevel.warning} m`, 'h', 0, hours((x) => x.waterLevel >= T.waterLevel.warning)), I('qc', `Hours at or above ${T.discharge.critical} m³/s`, 'h', 0, hours((x) => x.discharge >= T.discharge.critical)),
    I('lad', 'Lowest LAD', 'm', 2, Math.min(...r.map((x) => x.lad)), 'lower'), I('lh', `Hours with LAD below ${T.lad.warning} m`, 'h', 0, hours((x) => x.lad < T.lad.warning)),
    I('c', 'Highest concentration', 'mg/L', 0, top('sedimentConcentration').sedimentConcentration), I('load', 'Suspended sediment carried', 'million t', 2, analyse(r) / 1e6),
  ];
}
