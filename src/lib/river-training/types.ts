import type { Unit } from './units';

/** Where a value, equation or example comes from. Every scientific item must carry one. */
export interface SourceReference {
  documentId: string;
  /** Printed locator, such as "p. 42, Eq. 3.7" or "Table 5". */
  locator: string;
  note?: string;
}

export interface ReferenceDocument {
  id: string;
  title: string;
  authors: string;
  edition: string;
  year: number;
}

/**
 * Only 'approved' methodologies may be used for results outside verification work.
 * Approval means the independent readings were compared and reviewed, not that
 * designs made with the method are safe.
 */
export type MethodologyStatus = 'awaiting-reference' | 'under-review' | 'approved';

export interface Range {
  min?: number;
  max?: number;
  /** Bounds are included unless marked exclusive. */
  minExclusive?: boolean;
  maxExclusive?: boolean;
}

export interface ParameterDefinition {
  id: string;
  symbol: string;
  name: string;
  /** Unit used inside the calculation. Inputs in other units of the same dimension are converted to it. */
  unit: Unit;
  source: SourceReference;
  /** Physically or mathematically impossible outside this range: stops the calculation. */
  validRange?: Range;
  /** Limits stated by the source for its own method: gives a warning. */
  applicability?: Range & { source: SourceReference };
}

export type Values = Readonly<Record<string, number>>;

export interface ConvergenceRecord {
  method: string;
  criterion: string;
  tolerance: number;
  iterations: number;
  residual: number;
  converged: boolean;
}

export interface CalculationStep {
  id: string;
  title: string;
  /** Equation as printed in the source. */
  equation: string;
  source: SourceReference;
  /** Ids of parameters or earlier results this step reads. Reading anything else is an error. */
  uses: readonly string[];
  result: { id: string; symbol: string; name: string; unit: Unit };
  evaluate: (v: Values) => number | { value: number; convergence: ConvergenceRecord };
  /** Values read from a printed chart or table carry a reading uncertainty. */
  readFromChart?: { uncertainty: string };
}

export interface MethodologyDefinition {
  id: string;
  /** Version of our implementation. Changes whenever a step, coefficient or limit changes. */
  version: string;
  title: string;
  status: MethodologyStatus;
  reference: ReferenceDocument | null;
  parameters: readonly ParameterDefinition[];
  steps: readonly CalculationStep[];
}
