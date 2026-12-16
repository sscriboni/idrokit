const CACHE_VERSION = 'idrokit-shell-v3';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './css/tokens.css',
  './css/layout.css',
  './css/components.css',
  './js/boot-guard.js',
  './js/app.js',
  './js/calc/utils.js',
  './js/calc/converter.js',
  './js/calc/geometry.js',
  './js/calc/heating.js',
  './js/calc/hydraulics.js',
  './js/calc/gas_test.js',
  './js/calc/gas_network.js',
  './js/calc/sanitary.js',
  './js/calc/drains_radiant.js',
  './js/storage/db.js',
  './js/services/api.js',
  './js/services/sync.js',
  './js/views/ui-helpers.js',
  './js/views/home.js',
  './js/views/calc-converter.js',
  './js/views/calc-geometry.js',
  './js/views/calc-heating.js',
  './js/views/calc-hydraulics.js',
  './js/views/calc-gas-test.js',
  './js/views/calc-gas-network.js',
  './js/views/calc-sanitary.js',
  './js/views/calc-drains-radiant.js',
  './js/views/projects.js',
  './js/views/ai-assistant.js',
  './js/views/settings.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL_ASSETS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Solo richieste sulla stessa origin
  if (url.origin !== self.location.origin) {
    return;
  }

  // Le chiamate API sono sempre Network-Only; in offline rispondono JSON 503 strutturato
  if (url.pathname.includes('/api/')) {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            JSON.stringify({
              ok: false,
              error: 'offline',
              message: 'Connessione assente. Funzione disponibile solo online.',
            }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json; charset=utf-8' },
            }
          )
      )
    );
    return;
  }

  // Solo GET per App Shell (Cache-First)
  if (request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline', { status: 503 });
        });
    })
  );
});
