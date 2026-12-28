'use client';
/** Keeps the program itself in the browser, so that it opens while its server is away. Off until the user asks for it. */

const PREFIX = 'riversight-offline-', NOTE = '/riversight-offline-note';
export interface OfflineState { /** The build that is kept, or null when nothing is. */ build: string | null; files: number; bytes: number; at: string }
const NOTHING: OfflineState = { build: null, files: 0, bytes: 0, at: '' };
let state = NOTHING;
const listeners = new Set<() => void>();
const publish = (s: OfflineState) => { state = s; listeners.forEach((l) => l()); };
/** The kept copy speaks for itself: it carries a note of what it is, so nothing here can claim a copy that is not there. */
export const offlineStore = { subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; }, getSnapshot: () => state, getServerSnapshot: () => NOTHING };
export async function readOffline() {
  if (!offlinePossible()) return;
  const name = (await caches.keys()).find((k) => k.startsWith(PREFIX)), note = name && (await (await caches.open(name)).match(NOTE));
  publish(note ? ((await note.json()) as OfflineState) : NOTHING);
}

/** Browsers allow this only on https and on the computer's own address. */
export const offlinePossible = () => 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext;
interface List { build: string; pages: string[]; files: string[] }
async function list(): Promise<List> {
  const r = await fetch('/api/v1/offline', { cache: 'no-store', signal: AbortSignal.timeout(15_000) }), b = (await r.json().catch(() => null)) as (List & { error?: { message?: string } }) | null;
  if (!r.ok || !b) throw new Error(b?.error?.message ?? 'The server did not answer.');
  return b;
}
const forget = async (except?: string) => { for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== except) await caches.delete(k); };

async function fill(l: List, tell: (share: number) => void) {
  const name = `${PREFIX}${l.build}`, cache = await caches.open(name), all = [...new Set([...l.pages, ...l.files])];
  let bytes = 0, done = 0;
  try {
    // A few at a time, so that a small server is not flooded.
    const next = async (): Promise<void> => { const url = all.shift(); if (!url) return; const r = await fetch(url, { cache: 'reload' }); if (!r.ok) throw new Error(`${url} could not be read.`); const size = (await r.clone().arrayBuffer()).byteLength; bytes += size; await cache.put(url, r); tell(++done / (done + all.length)); return next(); };
    await Promise.all(Array.from({ length: 6 }, next));
  } catch (e) { await caches.delete(name); throw e; }
  // The old build goes only once the new one is complete.
  const note: OfflineState = { build: l.build, files: done, bytes, at: new Date().toISOString() };
  await cache.put(NOTE, Response.json(note));
  await forget(name);
  publish(note);
}
export async function keepOffline(tell: (share: number) => void): Promise<string | null> {
  try { const l = await list(); await navigator.serviceWorker.register('/sw.js'); await fill(l, tell); return null; }
  catch (e) { return `Not kept. ${e instanceof Error ? e.message : ''}`.trim(); }
}
export async function stopOffline() {
  if (!offlinePossible()) return;
  await forget();
  for (const r of await navigator.serviceWorker.getRegistrations()) if (r.active?.scriptURL.endsWith('/sw.js')) await r.unregister();
  publish(NOTHING);
}
/** After an update of the program, the kept copy is renewed. Quietly: without a server there is nothing to renew. */
export async function renewOffline() {
  if (!offlinePossible()) return;
  await readOffline();
  const { build } = state;
  if (!build) return;
  try { const l = await list(); if (l.build !== build) await fill(l, () => {}); } catch { /* The kept copy stays in use. */ }
}
