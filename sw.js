/* CampoIA PWA Service Worker v3.0 — Offline-First Field Mode & Zero-Logs Privacy
   Caches static app shell for pickup-truck offline use; NEVER caches webhooks, AI responses, or auth tokens. */
const CACHE_NAME = 'campoia-fisco-light-v15';
const STATIC_ASSETS = [
  './',
  './index.html',
  './agente-campo.html',
  './fisco-style-mobile.css',
  './fisco-style-mobile.js',
  './saas-gate.js',
  './guia-completa.html',
  './terminos.html',
  './campo-design.css',
  './agente-campo.css',
  './agro-mercados-seed.js',
  './campo-app.js',
  './bot-widget.js',
  './tracker.js',
  './manifest.json',
  './hero-campo.jpg',
  './favicon.svg',
  './favicon.ico',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(STATIC_ASSETS.map((u) => cache.add(u).catch(() => {}))).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Privacy rule: never cache third-party webhooks, auth endpoints, or external APIs
  if (url.origin !== self.location.origin) return;

  const isDocOrCode =
    req.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js');

  if (isDocOrCode) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./agente-campo.html')))
    );
    return;
  }

  // Static images/icons: cache-first with background refresh
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
