/* 复古收音机 RX-1978 — Service Worker（外壳预缓存 + 静态资源 SWR） */
var VERSION = 'rx1978-v157';
    var CATALOG = './src/stations.js?v=90';
var SHELL = [
  './',
  './index.html',
  './src/main.js',
  './manifest.webmanifest',
  './icons/apple-touch-icon-180-v156.png',
  './icons/icon-192-v156.png',
  './icons/icon-512-v156.png',
  './icons/icon-512-maskable-v156.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
        caches.open(VERSION).then(function (c) { return c.addAll(SHELL); })
          .then(function () { return self.skipWaiting(); })
          .catch(function () { return self.skipWaiting(); })
          .then(function () {
            /* 电台清单顺手也备一份：第二次打开列表立刻就有，不用再等 52KB */
            return caches.open(VERSION).then(function (c) {
              return fetch(CATALOG).then(function (r) { if (r && r.ok) return c.put(CATALOG, r); }).catch(function () {});
            });
          })
  );
});

    self.addEventListener('activate', function (e) {
      /* 导航预加载：PWA 点开时，浏览器在 SW 起来之前就先把 index.html 拉走，省掉一整段串行等待 */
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

/* 页面点了「立即更新」时让新 SW 立刻接管 */
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url;
  try { url = new URL(e.request.url); } catch (err) { return; }

      /* 页面导航：本地外壳立刻出（0 网络等待），网络结果只用来在后台静默换新外壳 */
      if (e.request.mode === 'navigate') {
        e.respondWith(
          caches.match('./index.html').then(function (hit) {
            var net = (e.preloadResponse || fetch(e.request))
              .then(function (resp) {
                if (resp && resp.ok && resp.type !== 'opaque') {
                  var copy = resp.clone();
                  caches.open(VERSION).then(function (c) { c.put('./index.html', copy); }).catch(function () {});
                }
                return resp;
              })
              .catch(function () { return null; });
            if (hit) {
              e.waitUntil(net);
              return hit;
            }
            return net.then(function (resp) {
              return resp || caches.match('./') || new Response('离线', { status: 503 });
            });
          })
        );
        return;
      }

      if (url.origin !== location.origin) return;
      if (url.pathname.indexOf('/sw.js') !== -1) return;

      /* 直播流一律不碰：/api/p/ 反代、m3u8 和分片。
         这些同源请求以前会掉进下面的"缓存优先"分支，第二次刷新播放列表拿到缓存旧副本，
         表现就是播一会儿就断（安卓 hls.js 尤其明显）。 */
      if (url.pathname.indexOf('/api/') === 0) return;
      if (/\.(m3u8|ts|aac|mp3|m4s|mpd)(\?|$)/i.test(url.pathname)) return;
      if (e.request.destination === 'audio' || e.request.destination === 'video') return;

  /* 版本文件：永远走网络，绝不给缓存，否则永远发现不了新版 */
  if (/(^|\/)version\.json$/.test(url.pathname)) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }).catch(function () {
      return new Response('{}', { headers: { 'Content-Type': 'application/json' } });
    }));
    return;
  }

  /* 脚本与样式：网络优先（避免新页面配旧 JS），失败回退缓存 */
      /* 脚本与样式：缓存优先 + 后台更新（SWR）。
         地址里都带 ?v= 版本号，新版本自然换 URL，不会出现"新页面配旧脚本"；
         换来的是第二次启动不用再等网络下载，开机明显快一截。 */
      if (/\.(js|css)$/.test(url.pathname)) {
        e.respondWith(
          caches.match(e.request).then(function (hit) {
            var net = fetch(e.request).then(function (resp) {
              if (resp && resp.ok) {
                var copy = resp.clone();
                caches.open(VERSION).then(function (c) { c.put(e.request, copy); }).catch(function () {});
              }
              return resp;
            }).catch(function () { return hit; });
            return hit || net;
          })
        );
        return;
      }

  /* 静态资源：缓存优先 + 后台更新（SWR），保证更新能落地且离线可用 */
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      var net = fetch(e.request).then(function (resp) {
        if (resp && resp.ok) {
          var copy = resp.clone();
          caches.open(VERSION).then(function (c) { c.put(e.request, copy); }).catch(function () {});
        }
        return resp;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
