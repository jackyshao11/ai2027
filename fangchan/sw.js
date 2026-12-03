/* 客户本 · 房产经纪 — Service Worker
   原则：页面导航 / sw.js / version.json 一律走网络，绝不给缓存
        其它同源静态资源缓存优先后台更新
        收到 SKIP_WAITING 才接管，不做无声抢占 */
    var SHELL_VER = 'fcr-shell-2';
var SHELL = ['./manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL_VER).then(function (c) { return c.addAll(SHELL); }).catch(function () {}));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { if (k !== SHELL_VER) return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type === 'SKIP_WAITING') { self.skipWaiting(); }
});

function isNoStore(url) {
  return /(^|\/)(sw\.js|version\.json)$/.test(url.pathname);
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url;
  try { url = new URL(e.request.url); } catch (err) { return; }
  if (url.origin !== location.origin) return;

  // 页面导航：网络优先，成功就顺手存一份给离线用
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request, { cache: 'no-store' }).then(function (r) {
      var cp = r.clone();
          caches.open(SHELL_VER).then(function (c) { c.put('./app.html', cp); });
          return r;
        }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('./app.html'); }); }));
        return;
  }

  // SW 本体和版本文件：不缓存
  if (isNoStore(url)) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }));
    return;
  }

  // 其它静态资源：缓存优先 + 后台更新
  e.respondWith(caches.match(e.request).then(function (hit) {
    var net = fetch(e.request).then(function (r) {
      if (r && r.ok) {
        var cp = r.clone();
        caches.open(SHELL_VER).then(function (c) { c.put(e.request, cp); });
      }
      return r;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
