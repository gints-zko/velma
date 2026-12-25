// config-sync 20261225173124
/* Вельма v1.1.0 — кэш оболочки; запросы к серверу (__*, /pult) и config/world не кэшируются */
const C='velma-grimuar-v1.1.0';
const SHELL=['./','index.html','style.css','core.js','editor.js','tools.js','atlas.js','guide.js','nav.js','master.js','v110.js','manifest.json','data/examples.json','data/emojis.json','data/help_texts.json','data/ai_prompts.json','img/emblem_gold.jpg','img/emblem_silver.jpg','img/emblem_fire.jpg','img/splash.jpg','icons/icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))))});
self.addEventListener('message',e=>{if(e.data==='skipWaiting')self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/__')||u.pathname.endsWith('/pult')||/author_(auth|bridge)\.json/.test(u.pathname)||/config\.json|world_public\.json/.test(u.pathname))return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(e.request,x))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
