'use client';
import { useMemo, useSyncExternalStore } from 'react';
import { createPersistentStore } from '@/lib/persistentStore';
import { DRAFT_LIMITS, REFERENCE_CASES, RIVER_TRAINING_METHODOLOGY, compileDraft, isUnit, readDraft, type DraftProblem, type MethodDraft, type MethodologyDefinition, type ReferenceCase, type Unit } from '@/lib/river-training';

/** Id of the professor's methodology, which is part of the program and still empty. */
export const OFFICIAL = RIVER_TRAINING_METHODOLOGY.id;
export interface MethodBook { drafts: MethodDraft[]; activeId: string }
const EMPTY: MethodBook = { drafts: [], activeId: OFFICIAL };
const store = createPersistentStore<MethodBook>('riversight.methods.v1', EMPTY, (x) => {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  const drafts = (Array.isArray(r.drafts) ? r.drafts : []).slice(0, DRAFT_LIMITS.drafts).map(readDraft).filter((d): d is MethodDraft => d !== null);
  return { drafts, activeId: drafts.find((d) => d.id === r.activeId)?.id ?? OFFICIAL };
});
export const allDrafts = () => store.getSnapshot().drafts;
export const selectMethod = (activeId: string) => store.set((b) => ({ ...b, activeId }));
export function addDraft(d: MethodDraft): boolean {
  if (store.getSnapshot().drafts.length >= DRAFT_LIMITS.drafts) return false;
  store.set((b) => ({ drafts: [...b.drafts, d], activeId: d.id }));
  return true;
}
export const changeDraft = (id: string, change: Partial<MethodDraft>) => store.set((b) => ({ ...b, drafts: b.drafts.map((d) => (d.id === id ? { ...d, ...change, updatedAt: new Date().toISOString() } : d)) }));
export const removeDraft = (id: string) => store.set((b) => ({ drafts: b.drafts.filter((d) => d.id !== id), activeId: b.activeId === id ? OFFICIAL : b.activeId }));

export interface ActiveMethod { draft: MethodDraft | null; method: MethodologyDefinition | null; cases: ReferenceCase[]; problems: DraftProblem[] }
export function useMethods() {
  const book = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const draft = book.drafts.find((d) => d.id === book.activeId) ?? null;
  const active = useMemo((): ActiveMethod => (draft ? { draft, ...compileDraft(draft) } : { draft: null, method: RIVER_TRAINING_METHODOLOGY, cases: REFERENCE_CASES, problems: [] }), [draft]);
  return { ...book, active };
}

/* ---------- inputs typed for one case and one method ---------- */

export interface InputEntry { value: string; unit: Unit }
type InputBook = Record<string, Record<string, InputEntry>>;
const inputs = createPersistentStore<InputBook>('riversight.method-inputs.v1', {}, (x) => {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(r).slice(0, 500).map(([k, v]) => [k, Object.fromEntries(Object.entries((typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>).slice(0, 100).flatMap(([id, e]) => {
    const q = (typeof e === 'object' && e !== null ? e : {}) as Record<string, unknown>;
    return typeof q.value === 'string' && q.value.length <= 40 && isUnit(q.unit) ? [[id, { value: q.value, unit: q.unit }]] : [];
  }))]));
});
const NONE: Record<string, InputEntry> = {};
export function useMethodInputs(caseId: string, methodId: string) {
  const key = `${caseId}|${methodId}`;
  const values = useSyncExternalStore(inputs.subscribe, inputs.getSnapshot, inputs.getServerSnapshot)[key] ?? NONE;
  return [values, (next: Record<string, InputEntry>) => inputs.set((b) => ({ ...b, [key]: next }))] as const;
}
