const CACHE_NAME = 'uks-banin-pwa-v6';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './favicon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;

  // Jangan pernah meng-cache request POST atau panggilan API Google Apps Script
  if (req.method !== 'GET') return;
  if (req.url.indexOf('script.google.com') !== -1 || req.url.indexOf('googleusercontent.com') !== -1) return;

  var isNavigation = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') !== -1;

  if (isNavigation) {
    // Stale-while-revalidate untuk HTML: buka instan dari cache, update diam-diam di latar belakang
    event.respondWith(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.match('./index.html').then(function (cached) {
          var netPromise = fetch(req).then(function (netRes) {
            if (netRes && netRes.ok) {
              cache.put('./index.html', netRes.clone());
            }
            return netRes;
          }).catch(function () {
            return cached;
          });
          return cached || netPromise;
        });
      })
    );
    return;
  }

  // Untuk aset statis lokal (ikon, manifest) & CDN statis: Cache-First + refresh latar belakang
  var isSameOrigin = req.url.indexOf(self.location.origin) === 0;
  var isStaticCdn = req.url.indexOf('cdn.jsdelivr.net') !== -1 || req.url.indexOf('cdnjs.cloudflare.com') !== -1;
  if (isSameOrigin || isStaticCdn) {
    event.respondWith(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.match(req).then(function (cached) {
          var netFetch = fetch(req).then(function (netRes) {
            if (netRes && netRes.ok) {
              cache.put(req, netRes.clone());
            }
            return netRes;
          }).catch(function () {
            return cached;
          });
          return cached || netFetch;
        });
      })
    );
  }
});
