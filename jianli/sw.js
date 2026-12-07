/* 视频招聘站 VideoHire — Service Worker（外壳预缓存 + 页面网络优先 + 静态资源 SWR） */
var VERSION = 'videohire-v167';
var HTML_TIMEOUT = 3000;  /* 页面最多等网络 3 秒，超时先用本地副本；网络回来后 netP 会后台补写缓存 */
var SHELL = [
  '/',
  '/index.html',
  '/app.v165.js',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon-180.png'
];

self.addEventListener('install', function (e) {
  /* 逐个预缓存：任何一个失败都不连累整次安装 */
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
  return new Response('<meta charset="utf-8"><div style="font-family:-apple-system,sans-serif;padding:40px 24px;text-align:center;color:#666">当前没有网络<br><br>连上网后再打开视频招聘站</div>', {
    status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

function netFirst(e, cacheKey) {
  var hitP = caches.match(cacheKey || e.request);
  var netP = Promise.resolve(e.preloadResponse).then(function (pre) {
    return pre || fetch(e.request, { cache: 'no-cache' });
  }).then(function (resp) {
    if (resp && resp.ok) {
      var copy = resp.clone();
      caches.open(VERSION).then(function (c) { return c.put(cacheKey || e.request, copy); }).catch(function () {});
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

  /* 页面导航：先要网络上的真页面，0.9 秒拿不到才用本地副本 */
  if (e.request.mode === 'navigate') {
    e.respondWith(netFirst(e, '/index.html'));
    return;
  }

  /* 跨域（Supabase / 接口）一律不碰 */
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/sw.js') !== -1) return;
  if (url.pathname.indexOf('/api/') === 0) return;
  if (e.request.destination === 'audio' || e.request.destination === 'video') return;
  if (/\.(mp4|webm|mov|m3u8|ts)(\?|$)/i.test(url.pathname)) return;

  /* 脚本与样式：网络优先，0.9 秒内拿不到才回退缓存，改了立刻生效 */
  if (/\.(js|css)$/.test(url.pathname)) {
    e.respondWith(netFirst(e));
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
