'use client';
import { useMemo, useSyncExternalStore } from 'react';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { createCollection } from '@/lib/collection';
import { readDataset, type Dataset, type DatasetKind } from '@/lib/datasets/dataset';
import { linkProblem } from '@/lib/series/archive';

export const MAX_DATASETS = 50;
export const datasetCollection = createCollection<Dataset>('dataset', readDataset, { max: MAX_DATASETS, legacyKey: 'riversight.datasets.v1' });
export const NOT_SAVED = 'This browser has no room to save the dataset. It will be lost when you close the page.';

export function useDatasets(kind?: DatasetKind): Dataset[] {
  const all = useSyncExternalStore(datasetCollection.subscribe, datasetCollection.getSnapshot, datasetCollection.getServerSnapshot);
  return useMemo(() => (kind ? all.filter((d) => d.kind === kind) : all), [all, kind]);
}
/** False until the saved datasets have been read, so that a page does not say "none" too early. */
export const useDatasetsReady = () => useSyncExternalStore(datasetCollection.subscribe, datasetCollection.isReady, () => false);
export const allDatasets = datasetCollection.getSnapshot;

/** Returns a message when the dataset could not be kept. */
export async function addDataset(d: Dataset): Promise<string | null> {
  if (allDatasets().length >= MAX_DATASETS) return `You can keep up to ${MAX_DATASETS} datasets. Remove one first.`;
  return (await datasetCollection.put(d)) ? null : NOT_SAVED;
}
export const removeDataset = (id: string) => datasetCollection.remove(id);

/** Changes a dataset and writes the change into its history. */
export async function changeDataset(id: string, change: Partial<Omit<Dataset, 'id' | 'history' | 'revision'>>, what: string): Promise<string | null> {
  const d = allDatasets().find((x) => x.id === id);
  if (!d) return 'This dataset is no longer here.';
  return (await datasetCollection.put({ ...d, ...change, revision: d.revision + 1, history: [...d.history, { at: new Date().toISOString(), what }].slice(-100) })) ? null : NOT_SAVED;
}

/** The dataset that already supplies a measure of a station, if another one does. */
export const supplierOf = (stationId: string, metric: ThresholdMetric, except?: string) =>
  allDatasets().find((d) => d.id !== except && d.stationId === stationId && d.fields.some((f) => f.metric === metric));

/** Links a time series to a station, or says why it cannot be. One measure of a station never has two sources. */
export async function linkDataset(id: string, stationId: string | null, stationName = ''): Promise<string | null> {
  const d = allDatasets().find((x) => x.id === id);
  if (!d) return 'This dataset is no longer here.';
  if (stationId) {
    const problem = linkProblem(d);
    if (problem) return problem;
    for (const f of d.fields) { const other = f.metric && supplierOf(stationId, f.metric, id); if (other) return `${stationName || 'This station'} already takes this measure from “${other.name}”. Unlink that dataset first, so that two sources are never mixed.`; }
  }
  return changeDataset(id, { stationId }, stationId ? `Linked to ${stationName || stationId}` : 'Unlinked from its station');
}
