/**
 * Arithmetic self-test. It proves that units, tracing, iteration and comparison
 * work, using rectangle geometry. It is NOT river engineering and must never be
 * presented as verification of the methodology.
 */
import { bisect } from './iteration';
import type { MethodologyDefinition, SourceReference } from './types';
import type { ReferenceCase } from './verification';

const src = (locator: string): SourceReference => ({ documentId: 'self-test', locator });

export const SELF_TEST_METHOD: MethodologyDefinition = {
  id: 'self-test',
  version: '1.0.0',
  title: 'Rectangle arithmetic',
  status: 'under-review',
  reference: { id: 'self-test', title: 'Built-in arithmetic self-test', authors: 'RIVERSIGHT', edition: '1', year: 2026 },
  parameters: [
    { id: 'a', symbol: 'a', name: 'Side a', unit: 'm', source: src('Definition 1'), validRange: { min: 0, minExclusive: true } },
    { id: 'b', symbol: 'b', name: 'Side b', unit: 'm', source: src('Definition 2'), validRange: { min: 0, minExclusive: true }, applicability: { max: 100, source: src('Test limit') } },
  ],
  steps: [
    { id: 'area', title: 'Area', equation: 'A = a × b', source: src('Step 1'), uses: ['a', 'b'], result: { id: 'A', symbol: 'A', name: 'Area', unit: 'm²' }, evaluate: (v) => v.a * v.b },
    {
      id: 'square', title: 'Side of the equal-area square, by iteration', equation: 's² − A = 0', source: src('Step 2'), uses: ['A'],
      result: { id: 's', symbol: 's', name: 'Side of square', unit: 'm' },
      evaluate: (v) => bisect((x) => x * x - v.A, 0, Math.max(1, v.A), { tolerance: 1e-9, maxIterations: 200 }),
    },
  ],
};

export const SELF_TEST_CASES: ReferenceCase[] = [
  {
    id: 'self-1', title: '2 m by 8 m', methodologyId: 'self-test', source: src('Case 1'),
    inputs: { a: { value: 200, unit: 'cm' }, b: { value: 8, unit: 'm' } },
    expected: [
      { resultId: 'A', value: 16, unit: 'm²', tolerance: { relative: 1e-12 }, toleranceReason: 'Exact result; allows floating-point rounding only.' },
      { resultId: 's', value: 4, unit: 'm', tolerance: { absolute: 1e-8 }, toleranceReason: 'Ten times the iteration tolerance.' },
    ],
  },
];
