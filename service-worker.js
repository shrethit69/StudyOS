// ===== OFFLINE 01. VERSIONED LOCAL APP SHELL — START =====
// Generated asset inventory includes the PDF worker, fonts, CMaps and KaTeX.
// Never cache external video, authentication or cloud responses.
const CACHE="studyos-shell-v1.0.0";
importScripts("./offline-assets.js");
const scope=new URL(self.registration.scope);
const urls=new Set(OFFLINE_ASSETS.map(path=>new URL(path,scope).href));
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    // No activation until every offline resource has been fetched.
    await cache.addAll([...urls].map(url=>new Request(url,{cache:"reload"})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith("studyos-shell-")&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  if(req.mode==="navigate"){
    // The versioned shell stays consistent with the cached modules during upgrades.
    event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(new URL("index.html",scope).href))||fetch(req)));
  }else if(urls.has(url.href)){
    event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(req))||fetch(req)));
  }
});
// ===== OFFLINE 01. VERSIONED LOCAL APP SHELL — END =====
