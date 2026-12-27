/**
 * Unit definitions and conversions. Factors are exact definitions (for example
 * 1 ft = 0.3048 m) or products of them. This file contains no river engineering.
 */
export type Dimension =
  | 'dimensionless' | 'length' | 'area' | 'volume' | 'velocity' | 'discharge'
  | 'unitDischarge' | 'density' | 'time' | 'angle' | 'roughness'
  | 'mass' | 'acceleration' | 'force' | 'lineForce' | 'stress' | 'unitWeight' | 'viscosity' | 'chezy';

interface UnitDefinition {
  dimension: Dimension;
  /** Multiply a value in this unit by `toSI` to get the SI value. */
  toSI: number;
}

const FT = 0.3048;
const LB = 0.45359237;

export const UNITS = {
  '1': { dimension: 'dimensionless', toSI: 1 },
  '%': { dimension: 'dimensionless', toSI: 0.01 },
  m: { dimension: 'length', toSI: 1 },
  km: { dimension: 'length', toSI: 1000 },
  cm: { dimension: 'length', toSI: 0.01 },
  mm: { dimension: 'length', toSI: 0.001 },
  ft: { dimension: 'length', toSI: FT },
  'm²': { dimension: 'area', toSI: 1 },
  'ft²': { dimension: 'area', toSI: FT ** 2 },
  'm³': { dimension: 'volume', toSI: 1 },
  'ft³': { dimension: 'volume', toSI: FT ** 3 },
  'm/s': { dimension: 'velocity', toSI: 1 },
  'ft/s': { dimension: 'velocity', toSI: FT },
  'm³/s': { dimension: 'discharge', toSI: 1 },
  'ft³/s': { dimension: 'discharge', toSI: FT ** 3 },
  'm³/s/m': { dimension: 'unitDischarge', toSI: 1 },
  'ft³/s/ft': { dimension: 'unitDischarge', toSI: FT ** 2 },
  'kg/m³': { dimension: 'density', toSI: 1 },
  't/m³': { dimension: 'density', toSI: 1000 },
  'lb/ft³': { dimension: 'density', toSI: LB / FT ** 3 },
  s: { dimension: 'time', toSI: 1 },
  h: { dimension: 'time', toSI: 3600 },
  day: { dimension: 'time', toSI: 86400 },
  's/m^(1/3)': { dimension: 'roughness', toSI: 1 },
  'm^(1/2)/s': { dimension: 'chezy', toSI: 1 },
  kg: { dimension: 'mass', toSI: 1 },
  t: { dimension: 'mass', toSI: 1000 },
  lb: { dimension: 'mass', toSI: LB },
  'm/s²': { dimension: 'acceleration', toSI: 1 },
  'ft/s²': { dimension: 'acceleration', toSI: FT },
  N: { dimension: 'force', toSI: 1 },
  kN: { dimension: 'force', toSI: 1000 },
  'kN/m': { dimension: 'lineForce', toSI: 1000 },
  'N/m²': { dimension: 'stress', toSI: 1 },
  'kN/m²': { dimension: 'stress', toSI: 1000 },
  'N/m³': { dimension: 'unitWeight', toSI: 1 },
  'kN/m³': { dimension: 'unitWeight', toSI: 1000 },
  'm²/s': { dimension: 'viscosity', toSI: 1 },
  rad: { dimension: 'angle', toSI: 1 },
  '°': { dimension: 'angle', toSI: Math.PI / 180 },
} as const satisfies Record<string, UnitDefinition>;

export type Unit = keyof typeof UNITS;

export interface Quantity {
  value: number;
  unit: Unit;
}

export function isUnit(x: unknown): x is Unit {
  return typeof x === 'string' && Object.hasOwn(UNITS, x);
}

export function dimensionOf(unit: Unit): Dimension {
  return UNITS[unit].dimension;
}

export function unitsFor(dimension: Dimension): Unit[] {
  return (Object.keys(UNITS) as Unit[]).filter((u) => UNITS[u].dimension === dimension);
}

export class UnitError extends Error {}

export function convert(value: number, from: Unit, to: Unit): number {
  if (dimensionOf(from) !== dimensionOf(to)) {
    throw new UnitError(`Cannot convert ${from} (${dimensionOf(from)}) to ${to} (${dimensionOf(to)}).`);
  }
  return from === to ? value : (value * UNITS[from].toSI) / UNITS[to].toSI;
}
