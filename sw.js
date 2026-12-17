const V='the-meute-v14';
const CORE=['./','index.html','manifest.webmanifest','config.js','session.js','library.js','cms.js','admin.js','card.js','form.js','card-front-base.jpg','card-back-base.jpg','emblem-wolf.jpg','sitefiles.json','site-content.json','index.json','logo-shield.jpg','icon-192.png','icon-512.png','logo-96.png','favicon-32.png','apple-touch-icon.png','icon-maskable-512.png'];
const CDN=['https://cdn.tailwindcss.com/3.4.17','https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap'];
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V);await c.addAll(CORE);await Promise.all(CDN.map(u=>fetch(u,{mode:'no-cors'}).then(r=>c.put(u,r)).catch(()=>{})));self.skipWaiting();})());});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==V)await caches.delete(k);await self.clients.claim();})());});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(u.origin!==location.origin&&!/(^|\.)(cdn\.tailwindcss\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.host))return;
  if(u.origin===location.origin&&(u.pathname.endsWith('/index.json')||u.pathname.endsWith('/site-content.json')||u.pathname.endsWith('/config.js'))){
    e.respondWith((async()=>{const c=await caches.open(V);const cleanReq=new Request(u.origin+u.pathname);
      try{const res=await fetch(r);if(res&&res.ok){c.put(cleanReq,res.clone());return res;}}catch(err){}
      const hit=await c.match(cleanReq);return hit||Response.error();})());
    return;
  }
  e.respondWith((async()=>{const c=await caches.open(V);const hit=await c.match(r);
    const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque'))c.put(r,res.clone());return res;}).catch(()=>null);
    if(hit){if(u.origin===location.origin)e.waitUntil(net);return hit;}
    const res=await net;if(res)return res;if(r.mode==='navigate')return c.match('index.html');return Response.error();})());});
