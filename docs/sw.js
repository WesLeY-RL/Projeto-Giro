const cacheId='gz-homolog-4';
const assets=['./index.html','./style.css?v=4','./polish.css?v=4','./catalogo.js?v=4','./app.js?v=4','./caixa.js?v=4','./importar.js?v=4','./xlsx.js?v=4','./icon.png','./192.png','./512.png','./400Regular.ttf','./700Bold.ttf','./manifest.webmanifest'];
self.oninstall=e=>e.waitUntil(caches.open(cacheId).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()));
self.onactivate=e=>e.waitUntil(Promise.all(['gz-preview-v2','gz-caixa-3'].map(k=>caches.delete(k))).then(()=>self.clients.claim()));
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(fetch(e.request).catch(async()=>{
   const cache=await caches.open(cacheId);
   return (await cache.match(e.request.mode==='navigate'?'./index.html':e.request))||Response.error();
 }));
};
