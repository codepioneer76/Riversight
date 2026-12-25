/**
 * Open-channel relations from a published design manual, written for the same
 * engine as the river training methodology. They are general hydraulics. They are
 * NOT the professor's methodology and give no design recommendation.
 */
import { bisect, type CalculationStep, type MethodologyDefinition, type ParameterDefinition, type ReferenceCase, type ReferenceDocument, type SourceReference } from '@/lib/river-training';

/** The value the manual uses in its SI examples. */
export const GRAVITY = 9.81;

export const HDS4: ReferenceDocument = {
  id: 'FHWA HDS-4', title: 'Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019)',
  authors: 'US Federal Highway Administration', edition: 'August 2001', year: 2001,
};
const at = (locator: string, note?: string): SourceReference => ({ documentId: HDS4.id, locator, ...(note && { note }) });

const P: Record<'b' | 'z' | 'y' | 'n' | 'S' | 'Q', ParameterDefinition> = {
  b: { id: 'b', symbol: 'B', name: 'Bottom width', unit: 'm', source: at('p. 52'), validRange: { min: 0 } },
  z: { id: 'z', symbol: 'z', name: 'Side slope, horizontal to 1 vertical', unit: '1', source: at('p. 52'), validRange: { min: 0 } },
  y: { id: 'y', symbol: 'y', name: 'Flow depth', unit: 'm', source: at('p. 52'), validRange: { min: 0, minExclusive: true } },
  n: { id: 'n', symbol: 'n', name: 'Manning roughness', unit: 's/m^(1/3)', source: at('p. 48, Eq. 13'), validRange: { min: 0, minExclusive: true } },
  S: { id: 'S', symbol: 'S', name: 'Energy slope (bed slope in uniform flow)', unit: '1', source: at('p. 48, Eq. 13'), validRange: { min: 0, minExclusive: true } },
  Q: { id: 'Q', symbol: 'Q', name: 'Discharge', unit: 'm³/s', source: at('p. 50, Eq. 17'), validRange: { min: 0, minExclusive: true } },
};

const area = (b: number, z: number, y: number) => (b + z * y) * y;
const perimeter = (b: number, z: number, y: number) => b + 2 * y * Math.sqrt(1 + z * z);
const manningQ = (A: number, R: number, n: number, S: number) => (A * R ** (2 / 3) * Math.sqrt(S)) / n;

/** Widens the bracket until it contains the root, then bisects to a tenth of a millimetre. */
function solveDepth(f: (y: number) => number) {
  let high = 1;
  while (f(high) < 0 && high < 1e4) high *= 2;
  return bisect(f, 1e-9, high, { tolerance: 1e-4, maxIterations: 100 });
}

const geometry: CalculationStep[] = [
  { id: 'A', title: 'Flow area', equation: 'A = (B + z·y)·y', source: at('p. 52', 'trapezoid geometry'), uses: ['b', 'z', 'y'], result: { id: 'A', symbol: 'A', name: 'Flow area', unit: 'm²' }, evaluate: (v) => area(v.b, v.z, v.y) },
  { id: 'P', title: 'Wetted perimeter', equation: 'P = B + 2y·√(1 + z²)', source: at('p. 52', 'trapezoid geometry'), uses: ['b', 'z', 'y'], result: { id: 'P', symbol: 'P', name: 'Wetted perimeter', unit: 'm' }, evaluate: (v) => perimeter(v.b, v.z, v.y) },
  { id: 'R', title: 'Hydraulic radius', equation: 'R = A / P', source: at('p. 49, Eq. 15'), uses: ['A', 'P'], result: { id: 'R', symbol: 'R', name: 'Hydraulic radius', unit: 'm' }, evaluate: (v) => v.A / v.P },
];
const froude: CalculationStep = {
  id: 'Fr', title: 'Froude number', equation: 'Fr = √(Q²·T / (g·A³)),  T = B + 2z·y', source: at('p. 75, Eq. 36', 'equals 1 at critical flow'), uses: ['Q', 'A', 'b', 'z', 'y'],
  result: { id: 'Fr', symbol: 'Fr', name: 'Froude number', unit: '1' }, evaluate: (v) => Math.sqrt((v.Q ** 2 * (v.b + 2 * v.z * v.y)) / (GRAVITY * v.A ** 3)),
};
const method = (id: string, title: string, parameters: ParameterDefinition[], steps: CalculationStep[]): MethodologyDefinition =>
  ({ id, title, version: '1.0.0', status: 'under-review', reference: HDS4, parameters, steps });

export const UNIFORM_FLOW = method('hds4-uniform-flow', 'Discharge at a given depth', [P.b, P.z, P.y, P.n, P.S], [
  ...geometry,
  { id: 'V', title: 'Mean velocity (Manning)', equation: 'V = (1/n)·R^(2/3)·S^(1/2)', source: at('p. 48, Eq. 13'), uses: ['R', 'n', 'S'], result: { id: 'V', symbol: 'V', name: 'Mean velocity', unit: 'm/s' }, evaluate: (v) => (v.R ** (2 / 3) * Math.sqrt(v.S)) / v.n },
  { id: 'Q', title: 'Discharge', equation: 'Q = V·A', source: at('p. 25, Eq. 3'), uses: ['V', 'A'], result: { id: 'Q', symbol: 'Q', name: 'Discharge', unit: 'm³/s' }, evaluate: (v) => v.V * v.A },
  froude,
]);

export const NORMAL_DEPTH = method('hds4-normal-depth', 'Normal depth for a given discharge', [P.b, P.z, P.n, P.S, P.Q], [
  {
    id: 'y', title: 'Normal depth (Manning), by iteration', equation: 'Q = (1/n)·A·R^(2/3)·S^(1/2), solved for y', source: at('p. 50, Eq. 17'), uses: ['b', 'z', 'n', 'S', 'Q'],
    result: { id: 'y', symbol: 'y', name: 'Normal depth', unit: 'm' },
    evaluate: (v) => solveDepth((y) => { const A = area(v.b, v.z, y); return manningQ(A, A / perimeter(v.b, v.z, y), v.n, v.S) - v.Q; }),
  },
  ...geometry,
  { id: 'V', title: 'Mean velocity', equation: 'V = Q / A', source: at('p. 25, Eq. 3'), uses: ['Q', 'A'], result: { id: 'V', symbol: 'V', name: 'Mean velocity', unit: 'm/s' }, evaluate: (v) => v.Q / v.A },
  froude,
]);

export const CRITICAL_FLOW = method('hds4-critical-flow', 'Critical depth for a given discharge', [P.b, P.z, P.Q], [
  {
    id: 'yc', title: 'Critical depth, by iteration', equation: 'Q²/g = A³/T, solved for y', source: at('p. 75, Eq. 36'), uses: ['b', 'z', 'Q'],
    result: { id: 'yc', symbol: 'yc', name: 'Critical depth', unit: 'm' },
    evaluate: (v) => solveDepth((y) => area(v.b, v.z, y) ** 3 / (v.b + 2 * v.z * y) - v.Q ** 2 / GRAVITY),
  },
  { id: 'Vc', title: 'Critical velocity', equation: 'Vc = Q / A', source: at('p. 25, Eq. 3'), uses: ['b', 'z', 'yc', 'Q'], result: { id: 'Vc', symbol: 'Vc', name: 'Critical velocity', unit: 'm/s' }, evaluate: (v) => v.Q / area(v.b, v.z, v.yc) },
]);

export const HYDRAULIC_METHODS = [UNIFORM_FLOW, NORMAL_DEPTH, CRITICAL_FLOW];

// Read twice, last on 25 December 2026, both times as text. The pictures of the pages could not be opened, so nobody has yet looked at the page itself.
const READING = 'Values were read from the text of the manual held by the US National Transportation Library, not by looking at the page. Check them against the printed page.';
const n = 's/m^(1/3)' as const;

export const HYDRAULIC_CASES: ReferenceCase[] = [
  {
    id: 'HDS-4 4.1', title: 'Example Problem 4.1 (SI)', methodologyId: UNIFORM_FLOW.id, source: at('p. 52'),
    inputs: { b: { value: 2, unit: 'm' }, z: { value: 2, unit: '1' }, y: { value: 0.5, unit: 'm' }, n: { value: 0.02, unit: n }, S: { value: 0.003, unit: '1' } },
    expected: [
      { resultId: 'A', value: 1.5, unit: 'm²', tolerance: { absolute: 0.005 }, toleranceReason: 'Printed to two decimals.' },
      { resultId: 'P', value: 4.24, unit: 'm', tolerance: { absolute: 0.005 }, toleranceReason: 'Printed to two decimals.' },
      { resultId: 'R', value: 0.35, unit: 'm', tolerance: { absolute: 0.005 }, toleranceReason: 'Printed to two decimals.' },
      { resultId: 'V', value: 1.36, unit: 'm/s', tolerance: { absolute: 0.02 }, toleranceReason: 'The manual rounds R to 0.35 first, which lowers V by 0.01.' },
      { resultId: 'Q', value: 2.0, unit: 'm³/s', tolerance: { absolute: 0.07 }, toleranceReason: 'Printed to one decimal (0.05), plus 0.02 from the rounded R.' },
    ],
    notes: [READING],
  },
  {
    id: 'HDS-4 4.2', title: 'Example Problem 4.2 (SI)', methodologyId: NORMAL_DEPTH.id, source: at('pp. 54–55'),
    inputs: { b: { value: 1.5, unit: 'm' }, z: { value: 2, unit: '1' }, n: { value: 0.013, unit: n }, S: { value: 0.002, unit: '1' }, Q: { value: 3, unit: 'm³/s' } },
    expected: [
      { resultId: 'y', value: 0.6, unit: 'm', tolerance: { absolute: 0.01 }, toleranceReason: 'Trial and error in 0.1 m steps; the manual accepts 2.96 for 3.0 m³/s.' },
      { resultId: 'V', value: 1.85, unit: 'm/s', tolerance: { absolute: 0.03 }, toleranceReason: 'The manual divides by the area at the trial depth of 0.60 m.' },
    ],
    notes: [READING],
  },
  {
    id: 'HDS-4 4.5', title: 'Example Problem 4.5 (SI)', methodologyId: CRITICAL_FLOW.id, source: at('p. 77'),
    inputs: { b: { value: 6, unit: 'm' }, z: { value: 1, unit: '1' }, Q: { value: 9.2, unit: 'm³/s' } },
    expected: [
      { resultId: 'yc', value: 0.6, unit: 'm', tolerance: { absolute: 0.05 }, toleranceReason: 'Trial depth printed to one decimal.' },
      { resultId: 'Vc', value: 2.3, unit: 'm/s', tolerance: { absolute: 0.05 }, toleranceReason: 'Printed to one decimal.' },
    ],
    notes: [READING, 'The manual also reports 0.55 m as A/T. That is the hydraulic depth, not the flow depth compared here.'],
  },
  {
    id: 'HDS-4 4.8', title: 'Example Problem 4.8 (SI), critical depth', methodologyId: CRITICAL_FLOW.id, source: at('pp. 92–93'),
    inputs: { b: { value: 5, unit: 'm' }, z: { value: 0, unit: '1' }, Q: { value: 24.8, unit: 'm³/s' } },
    expected: [{ resultId: 'yc', value: 1.36, unit: 'm', tolerance: { absolute: 0.005 }, toleranceReason: 'Printed to two decimals.' }],
    notes: [READING, 'Only the critical depth is compared. The rest of the example uses methods not built here.'],
  },
];

/** Discharge of a surveyed section by Manning's equation (HDS-4 Eq. 17), treating it as one channel. */
export function sectionDischarge(A: number, R: number, roughness: number, slope: number): number {
  return A > 0 ? manningQ(A, R, roughness, slope) : 0;
}
