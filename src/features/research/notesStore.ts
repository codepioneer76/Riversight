'use client';
import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '@/lib/persistentStore';

export interface ResearchNote { id: string; title: string; source: string; text: string; tag: NoteTag; updatedAt: string }
export const NOTE_TAGS = { reference: 'Reference', question: 'Open question', assumption: 'Assumption', decision: 'Decision', finding: 'Finding' } as const;
export type NoteTag = keyof typeof NOTE_TAGS;
export const NOTE_LIMITS = { notes: 200, title: 200, source: 300, text: 10_000 } as const;

export function readNote(x: unknown): ResearchNote | null {
  if (typeof x !== 'object' || x === null) return null;
  const n = x as Record<string, unknown>;
  const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
  if (!text(n.id, 100) || !text(n.title, NOTE_LIMITS.title) || !n.title.trim() || !text(n.source, NOTE_LIMITS.source) || !text(n.text, NOTE_LIMITS.text) || !text(n.updatedAt, 40)) return null;
  if (typeof n.tag !== 'string' || !Object.hasOwn(NOTE_TAGS, n.tag)) return null;
  return { id: n.id, title: n.title, source: n.source, text: n.text, tag: n.tag as NoteTag, updatedAt: n.updatedAt };
}
const NONE: ResearchNote[] = [];
const store = createPersistentStore<ResearchNote[]>('riversight.notes.v1', NONE, (x) => (Array.isArray(x) ? x.slice(0, NOTE_LIMITS.notes).map(readNote).filter((n): n is ResearchNote => n !== null) : NONE));
export const useNotes = () => useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
export const setNotes = store.set;
export const allNotes = () => store.getSnapshot();
