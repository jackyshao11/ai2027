/* 客户本 · 房产经纪 — Service Worker
   原则：页面导航 / sw.js / version.json 一律走网络
        但网络 1.2 秒还没回，就先用上次缓存的页面把界面开出来（避免国内网络下卡在启动图）
        其它同源静态资源缓存优先后台更新
        收到 SKIP_WAITING 才接管，不做无声抢占 */
var SHELL_VER = 'fcr-shell-4';
var SHELL = ['./manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png', './vendor/supabase.min.js?v=2'];
var NAV_TIMEOUT = 1200;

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

function cacheNav(req, res) {
  try {
    var cp = res.clone();
    caches.open(SHELL_VER).then(function (c) { c.put('./app.html', cp); });
  } catch (err) {}
}

/* 导航：网络优先，超过 NAV_TIMEOUT 就先把缓存页面交给界面，网络回来再更新缓存 */
function navStrategy(req) {
  return new Promise(function (resolve) {
    var done = false, timer = null;
    function finish(res) {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      resolve(res);
    }
    function fromCache() {
      caches.match(req).then(function (c) { return c || caches.match('./app.html'); }).then(function (c) {
        if (c && !done) finish(c);
      }).catch(function () {});
    }
    timer = setTimeout(fromCache, NAV_TIMEOUT);
    fetch(req, { cache: 'no-store' }).then(function (r) {
      cacheNav(req, r);
      finish(r);
    }).catch(function () {
      caches.match(req).then(function (c) { return c || caches.match('./app.html'); }).then(function (c) {
        if (c) finish(c);
        else finish(new Response('离线，稍后重试', { status: 503, headers: { 'Content-Type': 'text/plain;charset=utf-8' } }));
      }).catch(function () {
        finish(new Response('离线，稍后重试', { status: 503, headers: { 'Content-Type': 'text/plain;charset=utf-8' } }));
      });
    });
  });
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
