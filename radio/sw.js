/* 复古收音机 RX-1978 — Service Worker（外壳预缓存 + 页面网络优先 + 静态资源 SWR） */
var VERSION = 'rx1978-v194';
var CATALOG = './src/stations.js?v=90';
var HTML_TIMEOUT = 900;   /* 页面导航最多等网络这么久，超时用本地副本 */
var SHELL = [
  './',
  './index.html',
  './src/main.js?v=191',
  './manifest.webmanifest',
  './icons/apple-touch-icon-180-v164.png',
  './icons/icon-192-v164.png',
  './icons/icon-512-v164.png',
  './icons/icon-512-maskable-v164.png'
];

self.addEventListener('install', function (e) {
  /* 逐个预缓存：任何一个文件失败都不连累整次安装（以前用 addAll，一个 404 就会让新 SW 装不上，
     旧 SW 于是永远留在车里，这就是“车机一直是老版本”的根子） */
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return fetch(u, { cache: 'no-cache' }).then(function (r) {
          if (r && r.ok) return c.put(u, r);
        }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  if (self.registration.navigationPreload) {
    try { self.registration.navigationPreload.enable(); } catch (err) {}
  }
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== VERSION) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (!e.data) return;
  if (e.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data.type === 'PURGE') {
    e.waitUntil(caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return caches.delete(k); }));
    }));
  }
});

function offlineResponse() {
  return new Response('离线', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

function netFirstHTML(e) {
  var hitP = caches.match('./index.html');
  var netP = Promise.resolve(e.preloadResponse).then(function (pre) {
    return pre || fetch(e.request, { cache: 'no-cache' });
  }).then(function (resp) {
    if (resp && resp.ok && resp.type !== 'opaque') {
      var copy = resp.clone();
      caches.open(VERSION).then(function (c) { return c.put('./index.html', copy); }).catch(function () {});
      return resp;
    }
    return null;
  }).catch(function () { return null; });

  return new Promise(function (resolve) {
    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      hitP.then(function (hit) {
        if (hit) { resolve(hit); return; }
        netP.then(function (r) { resolve(r || offlineResponse()); });
      }).catch(function () { resolve(offlineResponse()); });
    }, HTML_TIMEOUT);

    netP.then(function (resp) {
      if (settled || !resp) return;
      settled = true;
      clearTimeout(timer);
      resolve(resp);
    });
  });
}

function netFirstAsset(e) {
  var hitP = caches.match(e.request);
  var netP = fetch(e.request, { cache: 'no-cache' }).then(function (resp) {
    if (resp && resp.ok) {
      var copy = resp.clone();
      caches.open(VERSION).then(function (c) { return c.put(e.request, copy); }).catch(function () {});
      return resp;
    }
    return null;
  }).catch(function () { return null; });

  return new Promise(function (resolve) {
    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      hitP.then(function (hit) {
        if (hit) { resolve(hit); return; }
        netP.then(function (r) { resolve(r || offlineResponse()); });
      }).catch(function () { resolve(offlineResponse()); });
    }, HTML_TIMEOUT);

    netP.then(function (resp) {
      if (settled || !resp) return;
      settled = true;
      clearTimeout(timer);
      resolve(resp);
    });
  });
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url;
  try { url = new URL(e.request.url); } catch (err) { return; }

  /* 页面导航：先要网络上的真页面，0.9 秒拿不到才用本地副本。
     以前是本地副本优先、网络结果只写进后台，车机一关机后台写盘就断了，
     于是永远打开旧页面。现在只要网络通，打开的一定是最新版。 */
  if (e.request.mode === 'navigate') {
    e.respondWith(netFirstHTML(e));
    return;
  }

  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/sw.js') !== -1) return;

  /* 直播流一律不碰：/api/p/ 反代、m3u8 和分片 */
  if (url.pathname.indexOf('/api/') === 0) return;
  if (/\.(m3u8|ts|aac|mp3|m4s|mpd)(\?|$)/i.test(url.pathname)) return;
  if (e.request.destination === 'audio' || e.request.destination === 'video') return;

  /* 版本文件：永远走网络，绝不给缓存 */
  if (/(^|\/)version\.json$/.test(url.pathname)) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }).catch(function () {
      return new Response('{}', { headers: { 'Content-Type': 'application/json' } });
    }));
    return;
  }

  /* 脚本与样式：网络优先，HTML_TIMEOUT 之内拿不到才回退缓存。
     车机那种精简浏览器开关无常，缓存优先对它就是灾难：页面新了脚本还是旧的。
     本地有副本兜底，断网照样能开。 */
  if (/\.(js|css)$/.test(url.pathname)) {
    e.respondWith(netFirstAsset(e));
    return;
  }

  /* 静态资源：缓存优先 + 后台更新（SWR），离线可用 */
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      var net = fetch(e.request).then(function (resp) {
        if (resp && resp.ok) {
          var copy = resp.clone();
          caches.open(VERSION).then(function (c) { return c.put(e.request, copy); }).catch(function () {});
        }
        return resp;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
