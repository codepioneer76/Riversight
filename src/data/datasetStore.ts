'use client';
import { useSyncExternalStore } from 'react';
import { readDataset, type Dataset, type DatasetKind } from '@/lib/datasets/dataset';
import { createPersistentStore } from '@/lib/persistentStore';

export const MAX_DATASETS = 20;
const NONE: Dataset[] = [];
const store = createPersistentStore<Dataset[]>('riversight.datasets.v1', NONE, (x) =>
  Array.isArray(x) ? x.slice(0, MAX_DATASETS).map(readDataset).filter((d): d is Dataset => d !== null) : NONE);

export const useDatasets = (kind?: DatasetKind) => {
  const all = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return kind ? all.filter((d) => d.kind === kind) : all;
};

/** Returns a message when the dataset could not be kept. */
export function addDataset(d: Dataset): string | null {
  if (store.getSnapshot().length >= MAX_DATASETS) return `You can keep up to ${MAX_DATASETS} datasets. Remove one first.`;
  return store.set((all) => [...all, d]) ? null : 'This browser has no room to save the dataset. It will be lost when you close the page.';
}
export const removeDataset = (id: string) => store.set((all) => all.filter((d) => d.id !== id));
export const allDatasets = () => store.getSnapshot();
