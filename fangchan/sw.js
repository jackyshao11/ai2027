/* 客户本 · 房产经纪 — Service Worker
   原则：打开页面先给缓存（秒开），网络在后台把新版写回缓存，下次打开就是新的
        新版本靠 version.json + 底部「有新版本」提示，不靠每次死等网络
        sw.js / version.json 不缓存
        收到 SKIP_WAITING 才接管，不做无声抢占 */
var SHELL_VER = 'fcr-shell-5';
var SHELL = ['./index.html', './app.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png', './vendor/supabase.min.js?v=2'];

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

/* 导航缓存按路径存，别把 index 的内容存成 app.html */
function navKey(req) {
  try { var u = new URL(req.url); return u.origin + u.pathname; } catch (err) { return req.url; }
}

function cacheNav(req, res) {
  try {
    if (!res || !res.ok) return;
    var cp = res.clone(), key = navKey(req);
    caches.open(SHELL_VER).then(function (c) { c.put(key, cp); }).catch(function () {});
  } catch (err) {}
}

function offlinePage() {
  return new Response('离线，稍后重试', { status: 503, headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
}

/* 导航：缓存优先（秒开），同时后台拉新版写回缓存 */
function navStrategy(req) {
  var key = navKey(req);
  return caches.open(SHELL_VER).then(function (c) {
    return c.match(key).then(function (hit) {
      if (hit) {
        fetch(req, { cache: 'no-store' }).then(function (r) { cacheNav(req, r); }).catch(function () {});
        return hit;
      }
      return fetch(req, { cache: 'no-store' }).then(function (r) { cacheNav(req, r); return r; })
        .catch(function () {
          return c.match('./app.html').then(function (a) { return a || offlinePage(); });
        });
    });
  }).catch(function () { return fetch(req); });
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url;
  try { url = new URL(e.request.url); } catch (err) { return; }
  if (url.origin !== location.origin) return;

  if (e.request.mode === 'navigate') {
    e.respondWith(navStrategy(e.request));
    return;
  }

  if (isNoStore(url)) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }));
    return;
  }

  // 其它同源静态资源：缓存优先 + 后台更新
  e.respondWith(caches.match(e.request).then(function (hit) {
    var net = fetch(e.request).then(function (r) {
      if (r && r.ok) {
        var cp = r.clone();
        caches.open(SHELL_VER).then(function (c) { c.put(e.request, cp); }).catch(function () {});
      }
      return r;
    });
    return hit || net;
  }).catch(function () { return fetch(e.request); }));
});
