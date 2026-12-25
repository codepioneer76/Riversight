'use client';
import { useSyncExternalStore } from 'react';
import { createCollection } from '@/lib/collection';
import { fingerprint, readRun, readVersion, type MethodDraft, type MethodVersion, type SavedRun } from '@/lib/river-training';

export const RUN_LIMITS = { runs: 300, versions: 200 } as const;
/** Saved calculations and frozen versions of methods. They are added and removed, and never rewritten except for a name and notes. */
export const runCollection = createCollection<SavedRun>('run', readRun, { max: RUN_LIMITS.runs });
export const versionCollection = createCollection<MethodVersion>('method-version', readVersion, { max: RUN_LIMITS.versions });
export const useRuns = () => useSyncExternalStore(runCollection.subscribe, runCollection.getSnapshot, runCollection.getServerSnapshot);
export const useVersions = () => useSyncExternalStore(versionCollection.subscribe, versionCollection.getSnapshot, versionCollection.getServerSnapshot);

const NO_ROOM = 'This browser has no room to save it. It will be lost when you close the page.';
export async function saveRun(r: SavedRun): Promise<string | null> {
  if (runCollection.getSnapshot().length >= RUN_LIMITS.runs) return `You can keep up to ${RUN_LIMITS.runs} runs. Delete one first.`;
  return (await runCollection.put(r)) ? null : NO_ROOM;
}
/** Keeps a method as it is now. The same version number cannot stand for two different contents. */
export async function freezeVersion(method: MethodDraft, note: string): Promise<string | null> {
  await versionCollection.ready();
  const mine = versionCollection.getSnapshot().filter((v) => v.methodId === method.id), mark = fingerprint(method), same = mine.find((v) => v.version === method.version);
  if (same) return same.fingerprint === mark ? `Version ${method.version} is already kept, and nothing has changed since.` : `Version ${method.version} is already kept with different contents. Raise the version number first.`;
  if (versionCollection.getSnapshot().length >= RUN_LIMITS.versions) return `You can keep up to ${RUN_LIMITS.versions} versions. Delete one first.`;
  return (await versionCollection.put({ id: crypto.randomUUID(), methodId: method.id, version: method.version, note: note.trim().slice(0, 500), at: new Date().toISOString(), fingerprint: mark, method: structuredClone(method) })) ? null : NO_ROOM;
}
