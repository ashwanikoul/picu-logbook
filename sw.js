const CACHE_NAME = 'picu-logbook-v21';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=2.1.0',
  './manifest.webmanifest',
  './icons/icon.svg?v=2.1.0',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png',
  './src/schema.js',
  './src/db.js',
  './src/sync.js',
  './src/export.js',
  './src/app.js?v=2.1.0'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never intercept external OAuth / Google Drive / Apple CloudKit API calls
  if (url.origin !== self.location.origin) return;

  // Network-first with offline cache fallback so GitHub Pages updates appear immediately when online
  // while still working 100% offline in hospital PICU bays
  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('Offline', { status: 503 });
      })
  );
});
