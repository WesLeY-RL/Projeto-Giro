const cacheId='gz-central-13';
const assets=['./despesas.js?v=1','./drive.html','./index.html','./icon.png','./192.png','./512.png','./manifest.webmanifest'];
self.oninstall=e=>e.waitUntil(caches.open(cacheId).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()));
self.onactivate=e=>e.waitUntil(Promise.all(['gz-central-12','gz-central-11','gz-gestao-10','gz-homolog-9','gz-homolog-8','gz-homolog-7','gz-homolog-6','gz-homolog-5','gz-homolog-4','gz-preview-v2','gz-caixa-3'].map(k=>caches.delete(k))).then(()=>self.clients.claim()));
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(fetch(e.request).catch(async()=>{
   const cache=await caches.open(cacheId);
   return (await cache.match(e.request.mode==='navigate'&&!new URL(e.request.url).pathname.endsWith('/drive.html')?'./index.html':e.request))||Response.error();
 }));
};
