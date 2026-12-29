const CACHE_NAME = 'astro-dashboard-trial-v4';
const CACHE_PREFIX = 'astro-dashboard-';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './nebula-viewer.js',
  './manifest.webmanifest',
  './CREDITS.md',
  './icon-192.png',
  './icon-512.png',
  './assets/nebulae/rosette.jpg',
  './assets/nebulae/california.jpg',
  './assets/nebulae/heart.jpg',
  './assets/nebulae/soul.jpg',
  './assets/nebulae/horsehead.jpg',
  './assets/nebulae/orion.jpg',
  './assets/nebulae/veil.jpg',
  './assets/nebulae/north-america.jpg',
  './assets/nebulae/crescent.jpg',
  './assets/nebulae/lagoon.jpg',
  './assets/nebulae/eagle.jpg',
  './assets/nebulae/flaming-star.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      })
  );
});
