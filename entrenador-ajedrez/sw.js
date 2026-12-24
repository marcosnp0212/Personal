/* Guarda la app para usarla sin conexión. Sube V al publicar cambios; el motor (7 MB) solo se baja una vez. */
const V='app-10',MOTOR='motor-18';
const APP=['./','index.html','app.js','chess.js','logica.js','explica.js','cursos.js','plan.js','etapas.txt','tablero.js','motor.js','nube.js','claude.js','piezas.css','onest.woff2','libro.txt','manifest.webmanifest','icons/192.png'];
const PESADO=['sf18.js','sf18.txt'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  await (await caches.open(V)).addAll(APP.map(u=>new Request(u,{cache:'reload'})));
  const m=await caches.open(MOTOR);for(const u of PESADO)if(!await m.match(u))await m.add(u);
  self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(/^(app|motor)-/.test(k)&&k!==V&&k!==MOTOR)await caches.delete(k);
  await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  if(u.origin!==location.origin||!r.url.startsWith(self.registration.scope))return;
  e.respondWith((async()=>{
    const h=await (await caches.open(V)).match(r,{ignoreSearch:true})||await (await caches.open(MOTOR)).match(r,{ignoreSearch:true});
    if(h)return h;
    try{return await fetch(r)}catch(x){if(r.mode==='navigate')return (await caches.open(V)).match('./');throw x}})());
});
