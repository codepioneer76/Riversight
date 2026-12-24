import type { MethodologyDefinition } from './types';
import type { ReferenceCase } from './verification';

/**
 * The professor's river training works methodology. The reference has not been
 * supplied, so this holds no parameters, equations or coefficients.
 * docs/river-training-module.md explains how to fill it in.
 */
export const RIVER_TRAINING_METHODOLOGY: MethodologyDefinition = {
  id: 'river-training-works',
  version: '0.0.0',
  title: 'River training works design',
  status: 'awaiting-reference',
  reference: null,
  parameters: [],
  steps: [],
};

/** Solved examples from the reference. Empty until the reference is supplied. */
export const REFERENCE_CASES: ReferenceCase[] = [];
