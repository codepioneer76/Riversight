'use client';
/** Datasets as they were before their contents changed, so that any change can be taken back. */
import { useMemo, useSyncExternalStore } from 'react';
import { createCollection } from '@/lib/collection';
import { readDataset, type Dataset } from '@/lib/datasets/dataset';

export interface DatasetVersion { id: string; datasetId: string; revision: number; /** When it was replaced, and by what. */ replacedAt: string; replacedBy: string; dataset: Dataset }
/** For each dataset, and for all together. The oldest go first. */
export const VERSION_LIMITS = { each: 10, all: 100 } as const;

function readVersion(x: unknown): DatasetVersion | null {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>, dataset = readDataset(r.dataset);
  return typeof r.id === 'string' && dataset && typeof r.replacedAt === 'string' && typeof r.replacedBy === 'string' ? { id: r.id, datasetId: dataset.id, revision: dataset.revision, replacedAt: r.replacedAt.slice(0, 40), replacedBy: r.replacedBy.slice(0, 500), dataset } : null;
}
export const versionCollection = createCollection<DatasetVersion>('dataset-version', readVersion, { max: VERSION_LIMITS.all, sort: (a, b) => a.replacedAt.localeCompare(b.replacedAt) });

/** Keeps a dataset as it is now. False when the browser has no room for it; it is then there until the page closes. */
export async function keepVersion(d: Dataset, replacedBy: string): Promise<boolean> {
  await versionCollection.ready();
  const all = versionCollection.getSnapshot(), own = all.filter((v) => v.datasetId === d.id).sort((a, b) => a.revision - b.revision);
  for (const v of own.slice(0, Math.max(0, own.length - VERSION_LIMITS.each + 1))) await versionCollection.remove(v.id);
  const left = versionCollection.getSnapshot();
  if (left.length >= VERSION_LIMITS.all) await versionCollection.remove(left.toSorted((a, b) => a.replacedAt.localeCompare(b.replacedAt))[0].id);
  return versionCollection.put({ id: `${d.id}@${d.revision}`, datasetId: d.id, revision: d.revision, replacedAt: new Date().toISOString(), replacedBy: replacedBy.slice(0, 500), dataset: d });
}
export async function forgetVersions(datasetId: string) { await versionCollection.ready(); for (const v of versionCollection.getSnapshot().filter((x) => x.datasetId === datasetId)) await versionCollection.remove(v.id); }
export function useVersions(datasetId: string): DatasetVersion[] {
  const all = useSyncExternalStore(versionCollection.subscribe, versionCollection.getSnapshot, versionCollection.getServerSnapshot);
  return useMemo(() => all.filter((v) => v.datasetId === datasetId).sort((a, b) => b.revision - a.revision), [all, datasetId]);
}
