import type { Lookup, LookupTable } from './lookup';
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
  /** The most iterations that were allowed. */
  most: number;
  residual: number;
  converged: boolean;
  /** Where the search began, and every value tried with what the expression gave there. */
  start: string;
  path: Array<{ at: number[]; residual: number }>;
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
  evaluate: (v: Values) => number | { value: number; convergence?: ConvergenceRecord; lookups?: Lookup[] };
  /** Values read from a printed chart or table carry a reading uncertainty. */
  readFromChart?: { uncertainty: string };
}

/** A relation between values that the source requires, or that limits where its method applies. */
export interface ConditionDefinition {
  id: string;
  title: string;
  /** As entered, for the record. */
  text: string;
  source: SourceReference;
  uses: readonly string[];
  /** `stop` ends the calculation when it is not met. `warn` lets it go on and says so. */
  severity: 'stop' | 'warn';
  holds: (v: Values) => boolean;
}

/**
 * A result that is a list and not one number, such as the depth of scour along a wall or the place of each spur.
 * It is worked out after the last step. No step can read it.
 */
export interface CurveDefinition {
  id: string;
  title: string;
  /** Equation as printed in the source. */
  equation: string;
  source: SourceReference;
  uses: readonly string[];
  along: { symbol: string; name: string; unit: Unit };
  unit: Unit;
  points: (v: Values) => Array<{ x: number; y: number }>;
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
  tables?: readonly LookupTable[];
  conditions?: readonly ConditionDefinition[];
  curves?: readonly CurveDefinition[];
  /** What the source takes for granted. Reported, not calculated. */
  assumptions?: readonly { text: string; source: SourceReference }[];
}
