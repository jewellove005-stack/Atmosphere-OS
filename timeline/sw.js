// ============================================
// ATMOSPHERE OS
// SERVICE WORKER
// ============================================

const CACHE_NAME = 'atmosphere-os-v2';

const APP_FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  console.log('Atmosphere OS service worker installing...');

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache => {
        for (const file of APP_FILES) {
          try {
            await cache.add(file);
            console.log('Cached:', file);
          } catch (error) {
            console.warn('Could not cache:', file);
          }
        }
      })
  );

  self.skipWaiting();
});

self.addEventListener('activate', event => {
  console.log('Atmosphere OS service worker activated...');

  event.waitUntil(
    caches.keys()
      .then(cacheNames =>
        Promise.all(
          cacheNames
            .filter(name => name !== CACHE_NAME)
            .map(name => caches.delete(name))
        )
      )
  );

  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(event.request)
          .catch(() => {
            if (event.request.mode === 'navigate') {
              return caches.match('./index.html');
            }

            return new Response('', {
              status: 503,
              statusText: 'Offline'
            });
          });
      })
  );
});