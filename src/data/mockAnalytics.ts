/** SIMULATED monthly pattern and station figures. Reproducible, not measured. */
import { seededInRange } from '@/lib/simulation/seededRandom';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
type Season = 'monsoon' | 'winter' | 'other';
const seasonOf = (m: string): Season =>
  ['Jun', 'Jul', 'Aug', 'Sep'].includes(m) ? 'monsoon' : ['Dec', 'Jan', 'Feb'].includes(m) ? 'winter' : 'other';

export const MONTHLY_PARAMETERS = {
  waterLevel: { label: 'Water level', unit: 'm', color: '#3b82f6', decimals: 1, monsoon: [7, 11], winter: [3, 5], other: [4, 7] },
  lad: { label: 'LAD', unit: 'm', color: '#06b6d4', decimals: 1, monsoon: [4, 6], winter: [2, 3.5], other: [3, 4.5] },
  discharge: { label: 'Discharge', unit: 'm³/s', color: '#10b981', decimals: 0, monsoon: [3000, 5000], winter: [500, 1000], other: [1000, 2000] },
  sediment: { label: 'Sediment concentration', unit: 'mg/L', color: '#f59e0b', decimals: 0, monsoon: [500, 900], winter: [100, 200], other: [200, 400] },
} as const;

export type MonthlyParameter = keyof typeof MONTHLY_PARAMETERS;

export function monthlySeries(parameter: MonthlyParameter): Array<{ month: string; value: number }> {
  return MONTHS.map((month) => {
    const [min, max] = MONTHLY_PARAMETERS[parameter][seasonOf(month)];
    return { month, value: seededInRange(`monthly:${parameter}:${month}`, min, max) };
  });
}
