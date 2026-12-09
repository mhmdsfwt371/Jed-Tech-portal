// sw.js — offline shell for the portal. Scope is this folder only (registered with scope './'), so it never touches
// the other tools that live on the same domain. The shell is served from the cache of this version; version.json is
// always read from the network so a new release is noticed.
const VERSION = '9.92';   // stamped by scripts/bump.mjs — never edit by hand
const CACHE = 'afaqy-portal-' + VERSION;
// ADR-0157: the big libraries live in a cache named after their own content, not after the version, so a release keeps them
const VENDOR = 'afaqy-vendor-8d3bcc5a9082';   // stamped by scripts/bump.mjs (scripts/vendor-key.mjs) — never edit by hand
const SHELL = [
  './', './index.html', './app.js', './core.js', './i18n/ar.js', './i18n/en.js', './i18n/ur.js', './tour-demo.js', './config.js', './manifest.webmanifest',
  './team.json', './weights.json', './systems.json', './systems-core.js', './manage-systems.html', './manage-systems.js',
  './assets/afaqy-logo.png', './assets/afaqy-logo-reverse.png', './assets/favicon.png', './assets/apple-touch-icon.png', './assets/icon-192.png', './assets/icon-512.png',
  './assets/fonts/NotoSansArabic-Regular.woff2', './assets/fonts/NotoSansArabic-Bold.woff2', './assets/fonts/Cairo-var.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('afaqy-portal-') && k !== CACHE) || (k.startsWith('afaqy-vendor-') && k !== VENDOR)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (!url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  if (url.pathname.endsWith('/version.json')) return;   // always from the network
  // A GitHub-approved weights.json or team.json change must reach everyone without an application release.
  // Try the official file first, update the offline cache, and only use the cache if offline.
  if (url.pathname.endsWith('/weights.json') || url.pathname.endsWith('/team.json') || url.pathname.endsWith('/systems.json')) {
    event.respondWith(fetch(event.request).then(async (response) => {
      if (response.ok) {
        try { const cache = await caches.open(CACHE); await cache.put(event.request, response.clone()); }
        catch { /* online result still works if the offline cache cannot be written */ }
      }
      return response;
    }).catch(() => caches.match(event.request, { ignoreSearch: true })));
    return;
  }
  // ADR-0106: the large libraries (Excel, PST reader) are kept after their first use, so they work offline without weighing on the install
  if (url.pathname.includes('/assets/vendor/') || url.pathname.endsWith('/assets/pst-worker.js') || url.pathname.endsWith('/assets/tender-documents.js')) {
    const keep = url.pathname.includes('/assets/vendor/') ? VENDOR : CACHE;   // our own two readers change with the version
    event.respondWith(caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || fetch(event.request).then(async (response) => {
      if (response.ok) { try { const cache = await caches.open(keep); await cache.put(event.request, response.clone()); } catch { /* still served online */ } }
      return response;
    })));
    return;
  }
  event.respondWith(caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || fetch(event.request)));
});
