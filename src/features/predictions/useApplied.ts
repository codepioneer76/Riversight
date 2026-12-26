'use client';
import { useMemo } from 'react';
import { applyModel, gridsFor, testLater, unusable, type TrainedModel } from '@/lib/analysis/models';
import type { Archive } from '@/lib/series/archive';

/** A registered model on the readings that are loaded now. */
export function useApplied(m: TrainedModel, archive: Archive, cursor: number) {
  const problem = useMemo(() => unusable(m, archive), [m, archive]);
  const grids = useMemo(() => (problem ? null : gridsFor(archive, m.target, m.inputs, m.step)), [m, archive, problem]);
  const later = useMemo(() => (grids ? testLater(m, grids) : null), [m, grids]);
  return { problem, grids, later, forecast: useMemo(() => (grids ? applyModel(m, grids, cursor) : null), [m, grids, cursor]) };
}
