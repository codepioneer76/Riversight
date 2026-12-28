/*
 * Lets RIVERSIGHT open while its server cannot be reached. It is there only after someone switched it on in Settings.
 * The page fills the store; this file only answers from it. Readings and everything else under /api are never kept.
 */
const PREFIX = 'riversight-offline-';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const kept = async (key) => { for (const name of (await caches.keys()).filter((k) => k.startsWith(PREFIX))) { const r = await (await caches.open(name)).match(key); if (r) return r; } return undefined; };

self.addEventListener('fetch', (e) => {
  const { request: r } = e, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || u.pathname.startsWith('/api/')) return;
  // Program files have their contents in their name, so a kept one is never out of date.
  if (u.pathname.startsWith('/_next/static/')) return e.respondWith(kept(u.pathname).then((k) => k ?? fetch(r)));
  // Pages come from the server while it answers.
  if (r.mode === 'navigate') e.respondWith(fetch(r).catch(async () => (await kept(u.pathname)) ?? Response.error()));
});
