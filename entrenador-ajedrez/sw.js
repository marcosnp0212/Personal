/* Guarda la app para usarla sin conexión. Sube V al publicar cambios; el motor (7 MB) y los rivales (4 MB) solo se bajan una vez. */
const V='app-44',MOTOR='motor-18';
const APP=['./','index.html','app.js','chess.js','logica.js','explica.js','cursos.js','ideas.js','desvios.js','medio.js','maia.js','plan.js','notacion.js','etapas.txt','tablero.js','motor.js','sonido.js','informe.js','detalle.js','fondo.js','nube.js','claude.js','merida.css','newsreader.woff2','literata.woff2','literata-i.woff2','estilo.css',
  'libros.html','libros.css','leer.css','libros.js','titulo.js','leer.js','leer-obra.js','epub.js','enlaza.js','jugada.js','lineas.js','diagrama.js','colores.js','figuras.js','figuras-red.js','marcas-red.js','piezas-red.js','red.js','pagina.js','tablero-libro.js','pdf-lib.js','pdf-lib-obra.js','pdf-libro.js','pdf-obra.js','pdf-pagina.js','libro.txt','manifest.webmanifest','icons/192.png'];
const PESADO=['sf18.js','sf18.txt','maia/1100.bin','maia/1500.bin','maia/1900.bin'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  await (await caches.open(V)).addAll(APP.map(u=>new Request(u,{cache:'reload'})));
  const m=await caches.open(MOTOR);for(const u of PESADO)if(!await m.match(u))await m.add(u);
  self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  let vieja=false;
  for(const k of await caches.keys())if(/^(app|motor)-/.test(k)&&k!==V&&k!==MOTOR){vieja=true;await caches.delete(k)}
  await self.clients.claim();
  // Al actualizar, recarga lo abierto: si no, se quedaría con archivos viejos o mezclados. Sin esperar: la recarga espera a que esto acabe.
  if(vieja)for(const c of await self.clients.matchAll({type:'window'}))c.navigate(c.url).catch(()=>{});
})()));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  if(u.origin!==location.origin||!r.url.startsWith(self.registration.scope))return;
  e.respondWith((async()=>{
    const h=await (await caches.open(V)).match(r,{ignoreSearch:true})||await (await caches.open(MOTOR)).match(r,{ignoreSearch:true});
    if(h)return h;
    try{return await fetch(r)}catch(x){if(r.mode==='navigate')return (await caches.open(V)).match('./');throw x}})());
});
