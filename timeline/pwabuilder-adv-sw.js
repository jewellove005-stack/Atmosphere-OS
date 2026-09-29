// ============================================
// ATMOSPHERE OS
// SERVICE WORKER
// ============================================

const CACHE_NAME = 'atmosphere-os-v1';

const APP_FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json'
];


// ============================================
// INSTALL
// ============================================

self.addEventListener('install', event => {

  console.log(
    'Atmosphere OS service worker installing...'
  );

  event.waitUntil(

    caches.open(CACHE_NAME)
      .then(cache => {

        return cache.addAll(APP_FILES);

      })

  );

  self.skipWaiting();

});


// ============================================
// ACTIVATE
// ============================================

self.addEventListener('activate', event => {

  console.log(
    'Atmosphere OS service worker activated.'
  );

  event.waitUntil(

    caches.keys()
      .then(cacheNames => {

        return Promise.all(

          cacheNames
            .filter(
              cacheName =>
                cacheName !== CACHE_NAME
            )
            .map(
              cacheName =>
                caches.delete(cacheName)
            )

        );

      })

  );

  self.clients.claim();

});


// ============================================
// FETCH
// ============================================

self.addEventListener('fetch', event => {

  const request =
    event.request;


  if (request.method !== 'GET') {
    return;
  }


  event.respondWith(

    caches.match(request)
      .then(cachedResponse => {

        if (cachedResponse) {

          return cachedResponse;

        }


        return fetch(request)
          .then(networkResponse => {

            return networkResponse;

          })
          .catch(() => {

            if (
              request.mode === 'navigate'
            ) {

              return caches.match(
                './index.html'
              );

            }

          });

      })

  );

});