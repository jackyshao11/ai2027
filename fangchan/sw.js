/* 客户本 · 房产经纪 — Service Worker */
var VERSION='fcr-v4';
var SHELL=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-180.png'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(VERSION).then(function(c){return c.addAll(SHELL);}).then(function(){return self.skipWaiting();}).catch(function(){return self.skipWaiting();}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.map(function(k){ if(k!==VERSION) return caches.delete(k); }));
  }).then(function(){return self.clients.claim();}));
});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET') return;
  var url; try{ url=new URL(e.request.url); }catch(err){ return; }
  if(url.origin!==location.origin) return;
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).then(function(r){ var cp=r.clone(); caches.open(VERSION).then(function(c){c.put('./index.html',cp);}); return r; })
      .catch(function(){ return caches.match('./index.html'); }));
    return;
  }
  e.respondWith(caches.match(e.request).then(function(hit){
    var net=fetch(e.request).then(function(r){ var cp=r.clone(); caches.open(VERSION).then(function(c){c.put(e.request,cp);}); return r; }).catch(function(){ return hit; });
    return hit||net;
  }));
});
