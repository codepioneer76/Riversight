/** Units accepted for each measure, with exact factors to the unit the application uses. */
import type { ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';

const FT = 0.3048, IN = 0.0254;
const LENGTH = { m: 1, cm: 0.01, mm: 0.001, ft: FT, in: IN };
export const METRIC_UNITS: Record<ThresholdMetric, Record<string, number>> = {
  waterLevel: LENGTH,
  lad: LENGTH,
  discharge: { 'm³/s': 1, 'L/s': 0.001, 'ft³/s': FT ** 3, 'ML/day': 1000 / 86_400 },
  // Turbidity units depend on the instrument, so no other unit can be converted exactly.
  turbidity: { NTU: 1 },
  sedimentConcentration: { 'mg/L': 1, 'g/L': 1000, 'kg/m³': 1000 },
  rainfall: { 'mm/hr': 1, 'in/hr': IN * 1000 },
  flowVelocity: { 'm/s': 1, 'cm/s': 0.01, 'ft/s': FT, 'km/h': 1 / 3.6 },
};
export const toMetric = (metric: ThresholdMetric, unit: string) => (Object.hasOwn(METRIC_UNITS[metric], unit) ? METRIC_UNITS[metric][unit] : null);

const NAMES: Array<[RegExp, ThresholdMetric]> = [
  [/\blad\b|available[ _]?depth/, 'lad'], [/stage|level|gauge|\bwl\b/, 'waterLevel'], [/discharge|\bflow\b(?!.*vel)|\bq\b/, 'discharge'], [/turbid/, 'turbidity'],
  [/sediment|\bssc\b|\btss\b|suspended/, 'sedimentConcentration'], [/rain|precip/, 'rainfall'], [/veloc|speed/, 'flowVelocity'],
];
const UNIT_WORDS: Array<[RegExp, string]> = [
  [/m3[ _/]?s|m³\/s|cumec/, 'm³/s'], [/ft3[ _/]?s|ft³\/s|cusec|\bcfs\b/, 'ft³/s'], [/ml[ _/]d/, 'ML/day'], [/\bl[ _/]s\b/, 'L/s'], [/ntu/, 'NTU'], [/mg[ _/]?l/, 'mg/L'], [/kg[ _/]?m3|kg\/m³/, 'kg/m³'], [/\bg[ _/]l\b/, 'g/L'],
  [/mm[ _/]?h/, 'mm/hr'], [/\bin[ _/]h/, 'in/hr'], [/cm[ _/]s/, 'cm/s'], [/ft[ _/]s/, 'ft/s'], [/km[ _/]?h/, 'km/h'], [/\bm[ _/]s\b/, 'm/s'], [/\bcm\b/, 'cm'], [/\bmm\b/, 'mm'], [/\bft\b|feet/, 'ft'], [/\binch(es)?\b/, 'in'], [/\bm\b|met(re|er)s?/, 'm'],
];
/** A suggestion from the column name. The user confirms or changes it; the unit stays empty unless the name states one. */
export function guessField(column: string): { metric: ThresholdMetric | null; unit: string } {
  const c = column.toLowerCase().replace(/[_().[\]]/g, ' ');
  const metric = NAMES.find(([re]) => re.test(c))?.[1] ?? null;
  if (!metric) return { metric: null, unit: '' };
  const unit = UNIT_WORDS.find(([re, u]) => re.test(c) && Object.hasOwn(METRIC_UNITS[metric], u))?.[1] ?? '';
  return { metric, unit };
}
export const metricOf = (key: ThresholdMetric) => SENSOR_METRICS.find((m) => m.key === key)!;
