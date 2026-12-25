/** Filtering and sorting of a table of numbers. The original rows are never changed. */
export const OPERATORS = { atLeast: 'is at least', atMost: 'is at most', above: 'is above', below: 'is below', equals: 'equals', not: 'is not' } as const;
export type Operator = keyof typeof OPERATORS;
export interface Filter { column: number; operator: Operator; value: number }
export interface Sort { column: number; descending: boolean }

const TEST: Record<Operator, (a: number, b: number) => boolean> = { atLeast: (a, b) => a >= b, atMost: (a, b) => a <= b, above: (a, b) => a > b, below: (a, b) => a < b, equals: (a, b) => a === b, not: (a, b) => a !== b };

/** Rows that pass every filter, in their original order. */
export const filterRows = (rows: number[][], filters: Filter[]) => (filters.length === 0 ? rows : rows.filter((r) => filters.every((f) => TEST[f.operator](r[f.column], f.value))));
export const sortRows = (rows: number[][], sort: Sort | null) => (sort ? rows.toSorted((a, b) => (sort.descending ? b[sort.column] - a[sort.column] : a[sort.column] - b[sort.column])) : rows);
