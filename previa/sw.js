const nameGZ='gz-preview-v2',assets=['./index.html','./style.css','./app.js','./icon.png','./192.png','./512.png','./400Regular.ttf','./700Bold.ttf','./manifest.webmanifest'];
self.oninstall=e=>e.waitUntil(caches.open(nameGZ).then(c=>c.addAll(assets)));
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(fetch(e.request).catch(()=>caches.open(nameGZ).then(c=>c.match(e.request.mode==='navigate'?'./index.html':e.request))))};
