/* 复古收音机 RX-1978 — Service Worker */
var VERSION = 'rx1978-v2';
var SHELL = [
  './',
  './index.html',
  './src/main.js',
  './src/stations.js',
  './src/vendor/hls.min.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './fonts/fonts.css'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== VERSION) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  /* 页面导航：网络优先，失败回退缓存 */
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).catch(function () { return caches.match('./index.html'); })
    );
    return;
  }

  /* 仅缓存同源静态资源；音频流与电台 API 一律直连网络 */
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(e.request).then(function (hit) {
        return hit || fetch(e.request).then(function (resp) {
          if (resp.ok) {
            var copy = resp.clone();
            caches.open(VERSION).then(function (c) { c.put(e.request, copy); });
          }
          return resp;
        });
      })
    );
  }
});
