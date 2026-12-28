import type { Scenario, SiteDatum } from './scenario';
import { convert, dimensionOf } from './units';

export interface ComparisonRow {
  name: string;
  a: SiteDatum | null;
  b: SiteDatum | null;
  /** b − a, in the unit of a. Null when one is missing or the dimensions differ. */
  difference: number | null;
}

/** Pairs site data by name, ignoring case. Repeated names are paired in the order they were entered. */
export function compareScenarios(a: Scenario, b: Scenario): ComparisonRow[] {
  const key = (d: SiteDatum) => d.name.trim().toLowerCase();
  const left = [...b.data];
  const rows = a.data.map((d): ComparisonRow => {
    const i = left.findIndex((x) => key(x) === key(d));
    const m = i < 0 ? null : left.splice(i, 1)[0];
    const same = m !== null && dimensionOf(m.unit) === dimensionOf(d.unit);
    return { name: d.name, a: d, b: m, difference: same ? convert(m.value, m.unit, d.unit) - d.value : null };
  });
  return [...rows, ...left.map((d): ComparisonRow => ({ name: d.name, a: null, b: d, difference: null }))];
}
