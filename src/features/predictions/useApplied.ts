'use client';
import { useMemo } from 'react';
import { applyModel, gridsFor, testLater, unusable, type TrainedModel } from '@/lib/analysis/models';
import type { Archive } from '@/lib/series/archive';

function useGrids(m: TrainedModel, archive: Archive) {
  const problem = useMemo(() => unusable(m, archive), [m, archive]);
  return { problem, grids: useMemo(() => (problem ? null : gridsFor(archive, m.target, m.inputs, m.step)), [m, archive, problem]) };
}
/** The forecast of a registered model from one moment, on the readings that are loaded now. */
export function useApplied(m: TrainedModel, archive: Archive, cursor: number) {
  const { problem, grids } = useGrids(m, archive);
  return { problem, grids, forecast: useMemo(() => (grids ? applyModel(m, grids, cursor) : null), [m, grids, cursor]) };
}
/** Its errors on readings later than those it was made with. */
export function useLater(m: TrainedModel, archive: Archive) {
  const { problem, grids } = useGrids(m, archive);
  return { problem, later: useMemo(() => (grids ? testLater(m, grids) : null), [m, grids]) };
}
