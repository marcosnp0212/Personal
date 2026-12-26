/* Cuentas largas en un hilo aparte, para que la pantalla no se pare. El hilo carga las mismas reglas que la página
   (chess, logica, explica, informe). Si el visor no deja crear hilos, se hacen en la página, como antes. */
const TAREAS={
  fines:L=>L.map(j=>{const g=new Chess();j.forEach(s=>g.move(s));return g.fen()}),
  /* repaso rápido: primero las posiciones que faltan por mirar y, con sus evaluaciones, el resumen de la partida */
  faltan(d){const G=monta(d);TAREAS.G=G;return G.pos.map(p=>p.ev?null:p.fen)},
  corta({id,evs}){const G=TAREAS.G;if(!G||G.d.id!==id)return null;evs.forEach((e,i)=>{if(e)G.pos[i].ev=e});clasifica(G);TAREAS.G=null;return Informe.corta(G)},
  /* los textos de los fallos de una partida, para que estén hechos antes de llegar a ellos */
  mots({d,nota,L}){NOTA=nota;const g=monta(d);return L.map(i=>[i,mot(g,i)])},
  /* la mejor jugada tuya de una partida, para el resumen de la semana */
  joya({d,nota}){NOTA=nota;const g=monta(d),i=['brillante','genial'].map(k=>g.mv.findIndex(m=>m.cls===k&&m.color===d.yo)).find(i=>i>=0)??-1;return i<0?null:{i,f:g.mv[i].fb,u:g.mv[i].from+g.mv[i].to,cls:g.mv[i].cls,t:numera(g.mv[i].fb,[g.mv[i]])}},
  /* la explicación a fondo de una jugada (detalle.js) */
  detalle({nota,...x}){NOTA=nota;return Detalle.hazlo(x)},
  /* explicaciones y ejercicios de una partida ya analizada */
  explica({d,nota}){NOTA=nota;const g=monta(d);if(g.mv.some(m=>!m.cls))return null;resume(g);const {pw,pb,fallos,top,curva}=g.d;return {r:{pw,pb,fallos,top,curva},f:fichasDe(g)}}
};
const Fondo=(()=>{
  let w=null,n=0;const esp=new Map();
  /* se crea la primera vez que hace falta, y nunca mientras la app está abriéndose */
  let li=null;const listo=()=>li||(li=(async()=>{
    if(performance.now()<3500)await new Promise(r=>setTimeout(r,1500));
    const T=await Promise.all(['chess.js','logica.js','explica.js','informe.js','detalle.js','fondo.js','libro.txt'].map(async f=>{const r=await fetch(f);if(!r.ok)throw new Error(f+' '+r.status);return r.text()}));
    const src=T.slice(0,5).join('\n;')+'\n;'+T[5].replace(/const Fondo=[\s\S]*/,'')+`\n;leeLibro(${JSON.stringify(T[6])});onmessage=e=>{const {n,k,x}=e.data;let r=null,er='';try{r=TAREAS[k](x)}catch(z){er=String(z&&z.message||z)}postMessage({n,r,er})};postMessage({n:0})`;
    const q=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
    await new Promise((ok,ko)=>{const t=setTimeout(()=>ko(new Error('sin respuesta')),15000);q.onerror=e=>{clearTimeout(t);ko(new Error(e.message))};
      q.onmessage=e=>{if(!e.data.n){clearTimeout(t);return ok()}const p=esp.get(e.data.n);esp.delete(e.data.n);if(p)e.data.er?p.ko(new Error(e.data.er)):p.ok(e.data.r)}});
    q.onerror=e=>{w=null;for(const p of esp.values())p.ko(new Error(e.message));esp.clear()};w=q;return true
  })().catch(e=>{console.warn('Sin hilo de fondo:',e.message);return false}));
  return {get hilo(){return !!w},async haz(k,x){await listo();if(!w)return TAREAS[k](x);return new Promise((ok,ko)=>{esp.set(++n,{ok,ko});w.postMessage({n,k,x})})}};
})();
