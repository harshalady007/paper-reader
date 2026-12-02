// Offline cache for Paper Reader. Bump VERSION when any file changes.
const VERSION = 'paper-reader-v3';
const SHARED = 'paper-reader-shared';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'vendor/jszip.min.js',
  'vendor/epub.min.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'js/app.js',
  'js/db.js',
  'js/dict-card.js',
  'js/dict.js',
  'js/ghost.js',
  'js/library.js',
  'js/nav-panel.js',
  'js/pagemap.js',
  'js/pages.js',
  'js/reader.js',
  'js/settings-panel.js',
  'js/settings.js',
  'js/themes.js',
  'js/ui.js',
  'js/zones.js',
  'fonts/inter-latin-400-italic.woff2',
  'fonts/inter-latin-400-normal.woff2',
  'fonts/inter-latin-700-italic.woff2',
  'fonts/inter-latin-700-normal.woff2',
  'fonts/literata-latin-400-italic.woff2',
  'fonts/literata-latin-400-normal.woff2',
  'fonts/literata-latin-700-italic.woff2',
  'fonts/literata-latin-700-normal.woff2',
  'fonts/source-serif-4-latin-400-italic.woff2',
  'fonts/source-serif-4-latin-400-normal.woff2',
  'fonts/source-serif-4-latin-700-italic.woff2',
  'fonts/source-serif-4-latin-700-normal.woff2',
  'dict/a.json',
  'dict/b.json',
  'dict/c.json',
  'dict/d.json',
  'dict/e.json',
  'dict/f.json',
  'dict/g.json',
  'dict/h.json',
  'dict/i.json',
  'dict/j.json',
  'dict/k.json',
  'dict/l.json',
  'dict/m.json',
  'dict/n.json',
  'dict/o.json',
  'dict/p.json',
  'dict/q.json',
  'dict/r.json',
  'dict/s.json',
  'dict/t.json',
  'dict/u.json',
  'dict/v.json',
  'dict/w.json',
  'dict/x.json',
  'dict/y.json',
  'dict/z.json',
  'dict/_.json',
  'dict/exc.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== SHARED) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Android share sheet → stash the file, then open the app to import it.
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const cache = await caches.open(SHARED);
      let i = 0;
      for (const f of form.getAll('book')) {
        if (f && f.size) await cache.put(`shared/${Date.now()}-${i++}`, new Response(f, { headers: { 'x-name': encodeURIComponent(f.name || 'book.epub') } }));
      }
      return Response.redirect('./#/shared', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const req = e.request.mode === 'navigate' ? new Request(new URL('index.html', self.registration.scope)) : e.request;
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(e.request);
    } catch (err) {
      if (e.request.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      throw err;
    }
  })());
});
