// Her Bookshelf service worker: always fetch the latest app and books.json when online,
// fall back to the saved copy offline. Never touches book lookups or GitHub requests.
const CACHE = 'her-bookshelf-v5';
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html'])).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-store' });
        if (res.ok) { const c = await caches.open(CACHE); await c.put(url.pathname, res.clone()); }
        return res;
      } catch {
        return (await caches.match(url.pathname)) || (req.mode === 'navigate' ? await caches.match('./index.html') : null) || Response.error();
      }
    })());
    return;
  }
  // Cache book covers so they show offline; leave every other outside request alone.
  if (req.destination === 'image' && /(openlibrary\.org|googleusercontent\.com|books\.google\.com)$/.test(url.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      if (hit) return hit;
      try { const res = await fetch(req); if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }
      catch { return Response.error(); }
    })());
  }
});
