'use client';
/**
 * The reference document itself, kept in this browser so that its pages can be shown beside the entry form.
 * It has a database of its own: a scanned book would not fit in the backup file, and it may not be free to share.
 */
import { useSyncExternalStore } from 'react';

export interface ReferenceFile { id: string; name: string; kind: 'pdf' | 'images'; size: number; /** Marks the exact file, so that two readers can tell whether they used the same one. */ sha256: string; addedAt: string; /** Page 1 of the print is page 1 + offset of the file. */ offset: number; pages: Blob[] }
export const REFERENCE_LIMITS = { files: 5, bytes: 80_000_000, images: 200 } as const;

const DB = 'riversight-reference', STORE = 'files';
let list: ReferenceFile[] = [], begun = false;
const listeners = new Set<() => void>(), tell = () => listeners.forEach((l) => l()), NONE: ReferenceFile[] = [];
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function work<R>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
  const db = await open();
  try { return await new Promise<R>((resolve, reject) => { const t = db.transaction(STORE, mode), r = f(t.objectStore(STORE)); t.oncomplete = () => resolve(r.result); t.onerror = t.onabort = () => reject(t.error); }); } finally { db.close(); }
}
const good = (x: unknown): x is ReferenceFile => { const f = x as ReferenceFile; return typeof f?.id === 'string' && typeof f.name === 'string' && (f.kind === 'pdf' || f.kind === 'images') && Array.isArray(f.pages) && f.pages.length > 0 && f.pages.every((p) => p instanceof Blob); };
/** Keeps a document that was added while the saved ones were being read. */
async function load() { try { const old = ((await work('readonly', (s) => s.getAll())) as unknown[]).filter(good); list = [...old, ...list.filter((f) => !old.some((o) => o.id === f.id))]; tell(); } catch { /* No database, as in some private windows. A file then lasts until the page closes. */ } }

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
/** Accepts one PDF, or pictures of pages. Returns a message when the files cannot be used. */
export async function addReference(files: readonly File[]): Promise<string | null> {
  const pdf = files.find((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)), images = files.filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type));
  if (!files.length) return null;
  if (pdf ? files.length > 1 : images.length !== files.length) return 'Choose one PDF, or pictures of pages as PNG, JPEG or WebP.';
  const bytes = files.reduce((s, f) => s + f.size, 0);
  if (bytes > REFERENCE_LIMITS.bytes) return `This is larger than ${REFERENCE_LIMITS.bytes / 1e6} MB. Use a part of the document.`;
  if (images.length > REFERENCE_LIMITS.images) return `Use ${REFERENCE_LIMITS.images} pictures or fewer.`;
  if (list.length >= REFERENCE_LIMITS.files) return `You can keep ${REFERENCE_LIMITS.files} documents. Remove one first.`;
  if (pdf && !/^%PDF-/.test(await pdf.slice(0, 5).text())) return 'This file is not a PDF, although its name says so.';
  const pages = pdf ? [pdf.slice(0, pdf.size, 'application/pdf')] : images.toSorted((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).map((f) => f.slice(0, f.size, f.type));
  // Browsers offer this only on a secure address or on this computer.
  const sha256 = crypto.subtle ? hex(await crypto.subtle.digest('SHA-256', await new Blob(pages).arrayBuffer())) : '';
  const file: ReferenceFile = { id: crypto.randomUUID(), name: pdf ? pdf.name : `${images.length} pictures, from ${images.map((f) => f.name).sort()[0]}`, kind: pdf ? 'pdf' : 'images', size: bytes, sha256, addedAt: new Date().toISOString(), offset: 0, pages };
  list = [...list, file];
  tell();
  try { await work('readwrite', (s) => s.put(file)); return null; } catch { return 'The browser has no room to keep this document. It is shown until you close the page.'; }
}
export async function setOffset(id: string, offset: number) { list = list.map((f) => (f.id === id ? { ...f, offset } : f)); tell(); const f = list.find((x) => x.id === id); if (f) try { await work('readwrite', (s) => s.put(f)); } catch { /* kept until the page closes */ } }
export async function removeReference(id: string) { list = list.filter((f) => f.id !== id); tell(); try { await work('readwrite', (s) => s.delete(id)); } catch { /* it was never saved */ } }
export const useReferenceFiles = () => useSyncExternalStore((l) => { if (!begun) { begun = true; void load(); } listeners.add(l); return () => listeners.delete(l); }, () => list, () => NONE);

/** Printed page numbers named in "p. 42, Eq. 3.7", "pp. 54–55" or "Fig. 4, page 31". All pages of a short range. */
export const citedPages = (locators: readonly string[]): number[] => [...new Set(locators.flatMap((l) => [...l.matchAll(/\b(?:pp?|pages?)\.?\s*(\d{1,4})(?:\s*(?:–|—|-|to)\s*(\d{1,4}))?/gi)].flatMap((m) => { const from = Number(m[1]), to = Number(m[2] ?? m[1]); return Array.from({ length: to >= from && to - from < 20 ? to - from + 1 : 1 }, (_, i) => from + i); })))].sort((a, b) => a - b);
