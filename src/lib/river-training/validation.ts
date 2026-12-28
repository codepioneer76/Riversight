import { convert, dimensionOf, isUnit, type Quantity } from './units';
import type { MethodologyDefinition, Range } from './types';

export interface Issue {
  severity: 'error' | 'warning';
  code: 'MISSING' | 'NOT_FINITE' | 'WRONG_UNIT' | 'OUT_OF_RANGE' | 'OUTSIDE_APPLICABILITY' | 'UNKNOWN_INPUT' | 'CONDITION_NOT_MET';
  /** The input, or the condition, that the message is about. */
  parameterId: string;
  message: string;
}

export function inRange(value: number, r: Range): boolean {
  if (r.min !== undefined && (r.minExclusive ? value <= r.min : value < r.min)) return false;
  if (r.max !== undefined && (r.maxExclusive ? value >= r.max : value > r.max)) return false;
  return true;
}

export function describeRange(r: Range, unit: string): string {
  const u = unit === '1' ? '' : ` ${unit}`;
  const parts: string[] = [];
  if (r.min !== undefined) parts.push(`${r.minExclusive ? 'more than' : 'at least'} ${r.min}${u}`);
  if (r.max !== undefined) parts.push(`${r.maxExclusive ? 'less than' : 'at most'} ${r.max}${u}`);
  return parts.join(' and ');
}

/**
 * Checks inputs and converts them to the units the method works in.
 * Missing values are errors. Nothing is defaulted, clamped or corrected.
 */
export function validateInputs(m: MethodologyDefinition, inputs: Readonly<Record<string, Quantity>>) {
  const issues: Issue[] = [];
  const values: Record<string, number> = {};
  const add = (severity: Issue['severity'], code: Issue['code'], parameterId: string, message: string) =>
    issues.push({ severity, code, parameterId, message });

  for (const p of m.parameters) {
    const input = Object.hasOwn(inputs, p.id) ? inputs[p.id] : undefined;
    if (!input) { add('error', 'MISSING', p.id, `${p.name} is required.`); continue; }
    if (typeof input.value !== 'number' || !Number.isFinite(input.value)) { add('error', 'NOT_FINITE', p.id, `${p.name} must be a number.`); continue; }
    if (!isUnit(input.unit) || dimensionOf(input.unit) !== dimensionOf(p.unit)) {
      add('error', 'WRONG_UNIT', p.id, `${p.name} must be a ${dimensionOf(p.unit)} (for example ${p.unit}).`);
      continue;
    }
    const value = convert(input.value, input.unit, p.unit);
    if (p.validRange && !inRange(value, p.validRange)) {
      add('error', 'OUT_OF_RANGE', p.id, `${p.name} must be ${describeRange(p.validRange, p.unit)}.`);
      continue;
    }
    if (p.applicability && !inRange(value, p.applicability)) {
      add('warning', 'OUTSIDE_APPLICABILITY', p.id, `${p.name} is outside the range stated by the source: ${describeRange(p.applicability, p.unit)} (${p.applicability.source.locator}).`);
    }
    values[p.id] = value;
  }
  const known = new Set(m.parameters.map((p) => p.id));
  for (const id of Object.keys(inputs)) if (!known.has(id)) add('error', 'UNKNOWN_INPUT', id, `"${id}" is not an input of this method.`);

  return { values, issues, ok: !issues.some((i) => i.severity === 'error') };
}
