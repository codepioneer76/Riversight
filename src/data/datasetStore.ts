'use client';
import { useMemo, useSyncExternalStore } from 'react';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { createCollection } from '@/lib/collection';
import { readDataset, type Dataset, type DatasetKind } from '@/lib/datasets/dataset';
import { linkProblem } from '@/lib/series/archive';
import { findStation } from './stationStore';
import { forgetVersions, keepVersion, type DatasetVersion } from './versionStore';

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
export const removeDataset = async (id: string) => { await forgetVersions(id); return datasetCollection.remove(id); };

const CONTENT = ['rows', 'columns', 'fields'] as const;
/** Changes a dataset, writes the change into its history, and keeps the version before it when its contents change. */
export async function changeDataset(id: string, change: Partial<Omit<Dataset, 'id' | 'history' | 'revision'>>, what: string): Promise<string | null> {
  const d = allDatasets().find((x) => x.id === id);
  if (!d) return 'This dataset is no longer here.';
  // What decides the numbers is kept as it was. Its name, source and station are in the history in words.
  const kept = !CONTENT.some((k) => k in change) || (await keepVersion(d, what));
  const saved = (await datasetCollection.put({ ...d, ...change, revision: d.revision + 1, history: [...d.history, { at: new Date().toISOString(), what }].slice(-100) })) ? null : NOT_SAVED;
  return saved ?? (kept ? null : 'Changed. This browser has no room to keep the version before it, so that one is lost when you close the page.');
}

/** Puts an earlier version back as the newest one. The present one is kept too, so this can be taken back as well. */
export function returnTo(v: DatasetVersion): Promise<string | null> {
  const { rows, columns, fields, corrections, nature, datum, timeNote } = v.dataset, station = allDatasets().find((x) => x.id === v.datasetId)?.stationId;
  // A linked dataset must still give its station something that no other one gives.
  if (station) { const problem = linkProblem(v.dataset); if (problem) return Promise.resolve(`${problem} Unlink the dataset first.`); for (const f of fields) if (f.metric && supplierOf(station, f.metric, v.datasetId)) return Promise.resolve('Another dataset supplies one of its measures now. Unlink this one first.'); }
  return changeDataset(v.datasetId, { rows, columns, fields, corrections, nature, datum, timeNote }, `Returned to version ${v.revision}`);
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

/** Gives the station of one dataset to another in a single step, for a what-if copy that stands in for its original. */
export async function swapLink(fromId: string, toId: string): Promise<string | null> {
  const from = allDatasets().find((d) => d.id === fromId), to = allDatasets().find((d) => d.id === toId);
  if (!from?.stationId || !to) return 'The dataset to replace is not linked to a station.';
  const { stationId } = from, name = findStation(stationId)?.name ?? stationId, failed = linkProblem(to);
  if (failed) return failed;
  for (const f of to.fields) { const other = f.metric && supplierOf(stationId, f.metric, toId); if (other && other.id !== fromId) return `${name} already takes this measure from “${other.name}”.`; }
  return (await changeDataset(fromId, { stationId: null }, `“${to.name}” now stands in for it at ${name}`)) ?? changeDataset(toId, { stationId }, `Stands in for “${from.name}” at ${name}`);
}
