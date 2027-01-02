{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DIA=864e5,INTER=[0,1,3,7,16,35,90];
const aviso=(t,ms=3600)=>{$('aviso').textContent=t;$('aviso').hidden=false;clearTimeout(aviso.t);aviso.t=setTimeout(()=>$('aviso').hidden=true,ms)};
const rico=t=>esc(t).split(/\n{2,}/).map(p=>/^\s*[-*•] /.test(p)?'<ul>'+p.split('\n').map(l=>'<li>'+l.replace(/^\s*[-*•] /,'')+'</li>').join('')+'</ul>':'<p>'+p.replace(/^#+ /gm,'').replace(/\n/g,'<br>')+'</p>').join('').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');

/* ---------- datos: primero en el navegador, luego sincronizados con la base del artifact ---------- */
let lista_=false; // ya se ha cargado todo
const SOLO=!window.claude,NATIVA=window.Nativo||null; // Nativo: puente de la app Android (android/)
const D={partidas:{},cartas:{},ajustes:{},lineas:{}},cola=new Map();let db=null,sinc='solo en este dispositivo',vacia=false;
for(const k in D)try{D[k]=JSON.parse(localStorage.getItem('aj2-'+k)||'{}')}catch(e){}
const local=k=>{try{localStorage.setItem('aj2-'+k,JSON.stringify(D[k]))}catch(e){}};
/* en la app instalada los datos van a IndexedDB: localStorage se llena con unos cientos de partidas revisadas */
let bd=null;
async function cargaBD(){
  if(!SOLO||!window.indexedDB)return;
  try{bd=await new Promise((ok,ko)=>{const r=indexedDB.open('ajedrez',1);r.onupgradeneeded=()=>{for(const k in D)r.result.createObjectStore(k,{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
    for(const k in D){const viejos=Object.values(D[k]),L=await new Promise((ok,ko)=>{const r=bd.transaction(k).objectStore(k).getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
      for(const d of L)if((d.t||0)>=(D[k][d.id]?.t||0))D[k][d.id]=d;
      if(viejos.length){await escribe(k,viejos.map(d=>D[k][d.id]));localStorage.removeItem('aj2-'+k)}}
    navigator.storage?.persist?.().catch(()=>{})}catch(e){bd=null}
}
const escribe=(col,ds)=>new Promise((ok,ko)=>{const t=bd.transaction(col,'readwrite');for(const d of ds)t.objectStore(col).put(d);t.oncomplete=ok;t.onerror=t.onabort=()=>ko(t.error)});
let verD=0;function graba(col,ds){viv_=null;verD++;for(const d of ds)D[col][d.id]=d;if(bd)return escribe(col,ds).catch(()=>aviso('No queda sitio para guardar en este dispositivo.'));local(col);if(!SOLO){for(const d of ds)cola.set(col+'/'+d.id,d);flush()}}
function guarda(col,d){d.t=Date.now();graba(col,[d]);if(SOLO)nubePronto()}
async function flush(){
  if(!db||vacia)return;vacia=true;
  while(cola.size){const [p,d]=cola.entries().next().value;cola.delete(p);
    try{await db.doc(p).set(JSON.parse(JSON.stringify(d)))}catch(e){cola.set(p,d);sinc='sin sincronizar por ahora';break}}
  vacia=false;
}
async function conecta(){
  try{db=await window.claude?.use?.('db')||null}catch(e){db=null}
  if(!db)return;
  try{for(const col in D){
    const s=await db.collection(col).limit(1000).get(),vis=new Set();
    s.docs.forEach(x=>{const d=JSON.parse(JSON.stringify(x.data()));vis.add(x.id);const l=D[col][x.id];if(!l||(d.t||0)>(l.t||0))D[col][x.id]={...d,id:x.id};else if((l.t||0)>(d.t||0))cola.set(col+'/'+x.id,l)});
    if(!s.metadata?.fromCache)for(const id in D[col])if(!vis.has(id))cola.set(col+'/'+id,D[col][id]);
    local(col)}
    sinc='sincronizado entre tus dispositivos';flush()}catch(e){sinc='sin sincronizar por ahora'}
  aplicaAj();cache.clear();viv_=null;verD++;await repasaLib();if(R)pintaRev();pinta();
}
/* una pantalla la pide muchas veces seguidas: se ordena una vez y se olvida enseguida o al guardar */
/* una partida pegada a mano y luego traída de chess.com es la misma: se enseña solo la de chess.com */
const huellaP=d=>`${d.bl}|${d.ne}|${d.jug.length}|${d.jug.slice(-8).join(' ')}`.toLowerCase();
function sinDob(L){const u=new Set();for(const d of L)if(d.url)u.add(huellaP(d));return u.size?L.filter(d=>d.url||d.de||!u.has(huellaP(d))):L}
let viv_=null;const vivas=()=>(viv_||(viv_=sinDob(Object.values(D.partidas).filter(d=>!d.borrada)).sort((a,b)=>b.alta-a.alta))).slice();
const cartas=()=>Object.values(D.cartas).filter(c=>!c.borrada);
const toca=()=>cartas().filter(c=>c.prox<=Date.now()).sort((a,b)=>a.prox-b.prox);
const aj=()=>D.ajustes.yo||{id:'yo',...(window.USUARIO?{usuario:window.USUARIO}:{})};
/* con aperturas elegidas solo se preguntan las suyas: las de otros cursos responden otra cosa a la misma jugada y se repasan en su curso */
const tocaL=()=>LINEAS.filter(l=>D.lineas[l.id]&&D.lineas[l.id].prox<=Date.now()&&(!miRep().length||mia(l))).sort((a,b)=>D.lineas[a.id].prox-D.lineas[b.id].prox);
const LINEAS=CURSOS.flatMap(c=>c.l);
const ponAj=x=>{guarda('ajustes',{...aj(),...x});aplicaAj()};
function aplicaAj(){NOTA=aj().nota||'es';
  /* una sola vez: contra 1.d4 deja la India de rey por la Zukertort con negras */
  if(aj().rep?.d==='indr'&&!aj().zn)guarda('ajustes',{...aj(),rep:{...aj().rep,d:'d4'},zn:1})}

/* ---------- partidas ---------- */
const cache=new Map();
const G_=id=>{const d=D.partidas[id];let g=cache.get(id);if(!g||g.d!==d){const v=g&&g.d.id===id?g.pos:null;g=monta(d);if(v&&!d.ev)v.forEach((p,k)=>{if(p.ev)g.pos[k].ev=p.ev});cache.set(id,g)}return g};
function nueva(p,extra={}){
  const h=p.h,id='p'+hash(p.fen0+p.jug.join(' ')+(h.Date||'')+(h.White||'')),ya=D.partidas[id],rel=p.ck?{ck:p.ck,ct:p.ct}:{},con=d=>{if(d.jug.length&&!d.ck&&p.ck){Object.assign(d,rel);guarda('partidas',d)}};if(ya&&(!ya.borrada||extra.auto)){if(!ya.borrada)con(ya);return {id,rep:true}}
  const jj=p.jug.join(' '),ig=!extra.auto&&vivas().find(d=>d.bl===h.White&&d.ne===h.Black&&d.jug.join(' ')===jj);if(ig){con(ig);return {id:ig.id,rep:true}}const A=apertura(p.jug,p.fen0!==INI);
  const u=(aj().usuario||'').toLowerCase().trim(),yo=extra.yo||(u&&(h.White||'').toLowerCase()===u?'w':u&&(h.Black||'').toLowerCase()===u?'b':'');
  const limp=x=>x&&x!=='?'?String(x).slice(0,60):'';
  guarda('partidas',{id,alta:extra.alta||Date.now()+(extra.orden||0),fen0:p.fen0===INI?null:p.fen0,jug:p.jug,bl:limp(h.White)||'Blancas',ne:limp(h.Black)||'Negras',eb:limp(h.WhiteElo),en:limp(h.BlackElo),res:/^(1-0|0-1|1\/2-1\/2)/.exec(h.Result||'')?.[0]||'*',fecha:limp(h.Date).replace(/\?/g,'').replace(/\.+$/,''),ape:A.n,lib:A.k,lv:LIB?2:0,yo,ev:null,lista:false,...(extra.tc?{tc:extra.tc}:{}),...(extra.url?{url:extra.url}:{}),...(extra.de?{de:extra.de}:{}),...rel});
  return {id};
}
/* versión de las explicaciones: las partidas revisadas con otra anterior se vuelven a explicar al abrirlas */
const VEX=5;
const analizando=new Map();
function analiza(id){
  if(analizando.has(id))return analizando.get(id);
  const p=(async()=>{
    const g=G_(id),gr='an'+id,av=()=>{clasifica(g);if(R&&R.id===id&&!R.pt)R.pt=requestAnimationFrame(()=>{if(R){R.pt=0;pintaRev(true)}})};
    g.paso='Analizando';const falta=g.pos.filter(x=>!x.ev);let n=0;
    let tic=0;const suave=()=>{const t=Date.now();if(t-tic>140){tic=t;av()}};
    await Promise.all(falta.map(async x=>{const e=await Motor.busca(x.fen,{depth:12,ms:220,grupo:gr});if(e){x.ev=e;g.pct=++n/falta.length;suave()}}));
    if(D.partidas[id].borrada||g.pos.some(x=>!x.ev)){analizando.delete(id);return}
    clasifica(g);g.paso='Afinando';av();
    const dud=new Set();g.mv.forEach((m,i)=>{if(MAL.includes(m.cls)||(m.cls==='ok'&&m.drop>3.5)){dud.add(i);dud.add(i+1)}});
    const ks=[...dud].filter(k=>g.pos[k].ev.term==null);n=0;
    await Promise.all(ks.map(async k=>{const e=await Motor.busca(g.pos[k].fen,{depth:18,ms:1100,grupo:gr});if(e){if(e.depth>=(g.pos[k].ev.depth||0))g.pos[k].ev=e;g.pct=++n/ks.length;suave()}}));
    if(D.partidas[id].borrada){analizando.delete(id);return}
    clasifica(g);g.paso='Buscando las geniales';av();
    const bs=g.mv.map((m,i)=>i).filter(i=>!g.pos[i].ev.s2&&mira2(g,i,6));n=0;
    await Promise.all(bs.map(async i=>{const m=g.mv[i],c=m.color;for(const [depth,ms] of [[13,450],[18,2200]]){const e=await Motor.busca(m.fb,{depth,ms,multi:2,grupo:gr}),L=e?.lineas||[],y=L.find(l=>l.best===m.uci),s=L.find(l=>l.best!==m.uci);if(L.length<2||!s)continue;
      const dif=Math.round(((y?Wde(y,c):Math.min(m.desp,Wde(s,c)))-Wde(s,c))*10)/10;const v=g.pos[i].ev;if(e.depth>=(v.depth||0))Object.assign(v,{cp:e.cp,mate:e.mate,pv:e.pv,best:e.best,depth:e.depth});v.s2={cp:s.cp,mate:s.mate,pv:s.pv.slice(0,6),dif};if(dif<6||(dif>24&&!entregaP(m)))break}g.pct=++n/bs.length;suave()}));
    if(D.partidas[id].borrada){analizando.delete(id);return}
    clasifica(g);g.paso='Explicando';av();
    const E=g.mv.map((m,i)=>i).filter(i=>MAL.includes(g.mv[i].cls));n=0;
    await Promise.all(E.map(async i=>{await preguntas(g.mv[i].fb,g.mv[i].fen,g.pos[i].ev,g.pos[i+1].ev,f=>Motor.busca(f,{depth:14,ms:300,grupo:gr}));g.pct=++n/E.length;suave()}));
    if(D.partidas[id].borrada){analizando.delete(id);return}
    clasifica(g);g.paso='';const d=D.partidas[id];d.ev=guardaEv(g);d.lista=true;d.vx=d.vt=VEX;resume(g);guarda('partidas',d);
    fichas(g);analizando.delete(id);av();pinta();
  })();
  analizando.set(id,p);return p;
}
/* guarda como ejercicios los errores de una partida; L viene de fichasDe */
function fichas(g,L=fichasDe(g)){
  const d=g.d;for(const c of cartas())if(c.pid===d.id&&!c.ok&&!c.mal&&c.col!==d.yo){c.borrada=true;guarda('cartas',c)}
  for(const n of L){const ya=D.cartas[n.id];if(ya&&!ya.borrada){if(ya.pid===d.id&&(ya.texto!==n.texto||ya.tema!==n.tema))guarda('cartas',{...ya,tema:n.tema,pista:n.pista,texto:n.texto});continue}guarda('cartas',n)}
}
function ponYo(id,c){const g=G_(id);g.d.yo=c;R&&(R.gir=c==='b');if(g.d.lista){resume(g);fichas(g)}guarda('partidas',g.d);pintaRev();pinta()}

/* ---------- navegación ---------- */
const TABS=['hoy','libros','partidas','aprender','jugar','progreso'],FULL=['rev','play','sol','cur','lin','eta','not','ame','var','mas'];let vista='hoy',base='hoy',saltaPop=false;
if(SOLO)addEventListener('popstate',()=>{if(saltaPop){saltaPop=false;return}if($('d-ind').open){$('d-ind').close();return atrasOk()}if(vista==='libros'&&marco?.contentWindow.atras?.())return atrasOk();if(TABS.includes(vista)&&vista!=='hoy')return ve('hoy');if(FULL.includes(vista))$('v-'+vista).querySelector('[data-atras]').click()});
const anima_=()=>!document.documentElement.classList.contains('quieta');
/* ---------- tableros pequeños: una sola imagen dibujada aquí, y solo cuando van a verse ---------- */
const COLP={mesa:['#ebe1cf','#a9aa96'],azul:['#b7c3cf','#7d93ab'],rojo:['#c98a74','#a8432a'],verde:['#5f8a82','#2f5d56'],ocre:['#e0b56a','#cf922a'],rosa:['#a98fb2','#7a4a86']},KC=Array(5).fill('mesa');
/* o: g (negras abajo), c (color), a (flecha, como e2e4), n (enseñar solo n casillas de lado, donde pasa algo) */
const mini=(f,o={})=>`<i class="mini" data-f="${esc(f)}"${o.g?' data-g="1"':''} data-c="${o.c||'mesa'}"${o.a?` data-a="${esc(o.a)}"`:''}${o.n?` data-n="${o.n}"`:''}></i>`;
const Estampa=(()=>{const P={};let ya=false;const listas=Promise.all(['w','b'].flatMap(c=>[...'pnbrqk'].map(async t=>{const i=document.createElement('i');i.className='pz '+c+t;i.style.display='none';document.body.append(i);const u=/url\("?(.*?)"?\)$/.exec(getComputedStyle(i).backgroundImage)?.[1];i.remove();
    const m=new Image();m.src=u;await m.decode();const k=document.createElement('canvas');k.width=k.height=128;k.getContext('2d',{willReadFrequently:true}).drawImage(m,0,0,128,128);P[c+t]=k}))).then(()=>ya=true);
  const zona=(B,n,a)=>{const lim=v=>Math.max(0,Math.min(8-n,v));if(a)return [lim(Math.round((a[0]+a[2]+1-n)/2)),lim(Math.round((a[1]+a[3]+1-n)/2))];let m=[-1,0,0];for(let y=0;y<=8-n;y++)for(let x=0;x<=8-n;x++){let v=0;for(const [p,i,j] of B)if(i>=x&&i<x+n&&j>=y&&j<y+n)v+=p[1]==='p'?1:p[1]==='k'?2.4:1.8;if(v>m[0])m=[v,x,y]}return [m[1],m[2]]};
  const dib=(k,o)=>{const x=k.getContext('2d',{willReadFrequently:true}),g=o.g,B=[],C=COLP.mesa,W_=k.width;o.f.split(' ')[0].split('/').forEach((r,y)=>{let c=0;for(const h of r){if(h>'0'&&h<'9'){c+=+h;continue}const l=h.toLowerCase();B.push([(h===l?'b':'w')+l,g?7-c:c,g?7-y:y]);c++}});
    const q=u=>{const f=u.charCodeAt(0)-97,z=8-u[1];return g?[7-f,7-z]:[f,z]},a=o.a?[...q(o.a),...q(o.a.slice(2))]:null,n=Math.max(+o.n||8,a?Math.abs(a[0]-a[2])+1:0,a?Math.abs(a[1]-a[3])+1:0),[ox,oy]=n<8?zona(B,n,a):[0,0],s=W_/n;
    x.fillStyle=C[1];x.fillRect(0,0,W_,W_);x.fillStyle=C[0];for(let y=0;y<n;y++)for(let i=0;i<n;i++)if((i+ox+y+oy)%2===0)x.fillRect(Math.round(i*s),Math.round(y*s),Math.ceil(s),Math.ceil(s));x.imageSmoothingQuality='high';
    for(const [p,i,j] of B)if(i>=ox&&i<ox+n&&j>=oy&&j<oy+n)x.drawImage(P[p],(i-ox)*s,(j-oy)*s,s,s);
    if(a){const [x0,y0,x1,y1]=[a[0]-ox+.5,a[1]-oy+.5,a[2]-ox+.5,a[3]-oy+.5].map(v=>v*s),L=Math.hypot(x1-x0,y1-y0)||1,ux=(x1-x0)/L,uy=(y1-y0)/L,w=s*.0475,h=s*.3,pt=(u,v)=>[x0+ux*u-uy*v,y0+uy*u+ux*v];x.fillStyle='#2f5d56';x.beginPath();[[s*.3,w],[L-h,w],[L-h,s*.17],[L+s*.02,0],[L-h,-s*.17],[L-h,-w],[s*.3,-w]].forEach(([u,v],i)=>i?x.lineTo(...pt(u,v)):x.moveTo(...pt(u,v)));x.fill()}};
  return m=>{const k=document.createElement('canvas'),n=+m.dataset.n||8,p=Math.max(1,Math.round(m.clientWidth*Math.min(2,devicePixelRatio||1)/n));k.width=k.height=p*n;m.replaceChildren(k);ya?dib(k,m.dataset):listas.then(()=>dib(k,m.dataset)).catch(e=>console.warn(e.message))}})();
const mira_=new IntersectionObserver(E=>{for(const e of E)if(e.isIntersecting){mira_.unobserve(e.target);Estampa(e.target)}},{rootMargin:'250px'});
/* posición fija, o una línea que se juega sola una vez */
function minis(el,cada){el.querySelectorAll('.mini:not([data-ok])').forEach(m=>{m.dataset.ok=1;const g=m.dataset.g==='1';if(!m.dataset.l||!anima_())return mira_.observe(m);const t=new Tablero(m);
  const F=[INI],U=[null],c=new Chess();for(const s of m.dataset.l.split(' ')){const x=c.move(s);if(!x)break;F.push(c.fen());U.push([x.from,x.to])}
  let i=0;const p=()=>{if(!m.isConnected)return;if(!m.offsetParent)return t.pon({fen:F.at(-1),gir:g,ult:U.at(-1),quieto:true,mudo:true});t.pon({fen:F[i],gir:g,ult:U[i],mudo:true,quieto:!i});cada?.(i-1);if(++i<F.length)setTimeout(p,i===1?800:cada?1100:680)};p()})}
/* cambia el contenido solo si es otro: así no se vuelve a dibujar lo que ya está */
const pon_=(el,h)=>{if(el.html_===h)return false;el.html_=h;el.innerHTML=h;minis(el);return true};
/* cómo acaba cada línea: se calculan todas en el hilo de fondo al arrancar */
const finL=l=>l.fin||(l.fin=TAREAS.fines([l.j])[0]);Fondo.haz('fines',LINEAS.map(l=>l.j)).then(F=>F.forEach((f,i)=>LINEAS[i].fin=f)).catch(()=>{});
const miniL=(l,juega,o={})=>mini(finL(l),{g:l.c==='b',...o}).replace('></i>',juega?` data-l="${esc(l.j.join(' '))}"></i>`:'></i>');
/* la posición antes de tu última jugada de la línea, con la flecha de esa jugada */
/* las primeras jugadas: se reconoce la apertura sin enseñar cómo acaba la línea */
const iniL=l=>l?{f:corre(l.j.slice(0,4)).pos.at(-1),g:l.c==='b'}:{f:INI};
const antesL=l=>{if(l.an)return l.an;const R=corre(l.j);let i=l.j.length-1;while(i>0&&R.mv[i].color!==l.c)i--;return l.an={f:R.pos[i],a:R.mv[i].from+R.mv[i].to,g:l.c==='b'}};
const pos_={};
function ve(v){const antes=vista;if(TABS.includes(antes)&&FULL.includes(v))pos_[antes]=scrollY;if(TABS.includes(v))base=v;vista=v;for(const x of [...TABS,...FULL])$('v-'+x).hidden=x!==v;$('tabs').hidden=v!=='hoy';$('velo').hidden=$('ovalo').hidden=v==='hoy'||v==='libros'||FULL.includes(v);$('ovalo').textContent=SECC[v]||'';if(v==='libros')ponLibros();pistaOv(v);
  document.querySelectorAll('#i-l button').forEach(b=>b.dataset.v===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));if(v!=='rev')R=null;if(SOLO){if(v!=='hoy'){if(!history.state?.f)history.pushState({f:1},'')}else if(history.state?.f){saltaPop=true;history.back()}}
  if(TABS.includes(v)){const k=claveP();if(pint_[v]!==k)pinta()}scrollTo(0,FULL.includes(antes)&&TABS.includes(v)&&pos_[v]||0)}
document.querySelectorAll('[data-atras]').forEach(b=>b.onclick=()=>{if(vista==='sol'&&S?.vuelve){const f=S.vuelve;S=null;return f()}if(vista==='var'&&V_){const f=V_.vuelve;V_=null;return f()}if(vista==='lin'){const c=N.l.cu,f=N.vuelve;N=null;if(f)return f();return abreCurso(CURSOS.find(x=>x.n===c),curV)}if(vista==='not'&&K){const f=K.vuelve;K=null;return f()}if(vista==='ame'&&AM){const f=AM.vuelve;AM=null;return f()}if(vista==='play'&&Y?.med){const f=Y.med.vuelve;Y=null;return f()}if(vista==='cur'&&curV){const f=curV;curV=null;return f()}S=null;ve(base)});
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b)ve(b.dataset.v)};
/* fuera de Hoy no hay barra: el óvalo dice dónde estás y abre el índice */
let pistaO=0;function pistaOv(v){if(pistaO===1){pistaO=2;$('aviso').hidden=true}if(pistaO||v==='hoy'||FULL.includes(v))return;pistaO=1;try{if(localStorage.getItem('aj2-ov'))return;localStorage.setItem('aj2-ov','1')}catch(e){return}setTimeout(()=>vista===v&&aviso(`Toca «${SECC[v]}», aquí abajo, para ir a otra sección.`,5000),600)}
const SECC={libros:'Libros',partidas:'Partidas',aprender:'Ejercicios',jugar:'Jugar',progreso:'Progreso'},atrasOk=()=>history.pushState({f:1},''),indice_=()=>$('d-ind').showModal();
$('ovalo').onclick=indice_;$('i-l').onclick=e=>{const b=e.target.closest('button');if(!b)return;$('d-ind').close();b.dataset.v===vista?scrollTo(0,0):ve(b.dataset.v)};$('i-aju').onclick=()=>{$('d-ind').close();abreAj()};
/* Libros: una página aparte (libros.html), que se crea la primera vez y se queda viva para no perder el sitio */
let marco=null;const TAP=['#2f5d56','#8e4a37','#3a4a6d','#56624a'];
window.Libros_={indice:indice_,cursos:()=>miRep().map((c,i)=>{const n=tocanL(c).length;return {titulo:c.n,color:TAP[i%4],fen:finL(c.l[0]).split(' ')[0],detalle:estC(c)+(n?`. ${n} por repasar`:''),abre:()=>abreCurso(c,()=>ve('libros'))}})};
function ponLibros(){if(marco)return marco.contentWindow.repinta?.();marco=document.createElement('iframe');marco.title='Libros';marco.src='libros.html';$('v-libros').append(marco)}
document.querySelectorAll('[data-cierra]').forEach(b=>b.onclick=()=>b.closest('dialog').close());for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target===d)d.close()});
const gano=d=>d.res==='1/2-1/2'?'t':!d.yo||d.res==='*'?'':(d.res==='1-0')===(d.yo==='w')?'g':'p';
let tope=30;
function filtra(L){const q=$('q-txt').value.trim().toLowerCase(),r=$('q-res').value;return L.filter(d=>(!q||[d.bl,d.ne,d.ape,d.fecha].some(x=>String(x||'').toLowerCase().includes(q)))&&(!r||(r==='n'?!d.lista:gano(d)===r)))}
$('q-txt').oninput=$('q-res').onchange=()=>{tope=30;pinta()};$('b-mas').onclick=()=>{tope+=60;pinta()};
/* qué datos y qué día había cuando se pintó cada sección */
const pint_={},claveP=()=>[verD,lista_,NOTA,Math.floor(Date.now()/3e5)].join();let pideT=0;
function pinta(){const nd=dia().fin?0:falta_(dia()).length;$('n-due').hidden=!nd;$('n-due').textContent=nd;if(!TABS.includes(vista))return;if(lista_)miraDia();pint_[vista]=claveP();({libros:()=>{},hoy:pintaHoy,partidas:pintaPar,aprender:pintaApr,jugar:pintaJ,progreso:pintaPro})[vista]()}
const finP=new WeakMap(),finD=d=>{let f=finP.get(d.jug);if(!f)finP.set(d.jug,f=finalDe(d));return f},rival_=d=>d.yo==='w'?d.ne:d.yo==='b'?d.bl:d.bl+' – '+d.ne;
const RESU={g:['Ganada','g'],p:['Perdida','p'],t:['Tablas','']},corta_=a=>String(a||'').split(':')[0].replace(/^(Sistema|Defensa|Apertura) (?!del? )/,'').replace(/^./,x=>x.toUpperCase());
const FD=[{weekday:'long',day:'numeric'},{day:'numeric',month:'long'},{day:'numeric',month:'long',year:'numeric'}].map(o=>new Intl.DateTimeFormat('es-ES',o));
function diaT(t){const d=new Date(t),h=inicioHoy(),n=Math.ceil((h-t)/DIA);if(t>=h)return 'Hoy';if(n<=1)return 'Ayer';return cap(FD[n<7?0:d.getFullYear()===new Date().getFullYear()?1:2].format(d).replace(',',''))}
const RES_L={g:'Ganaste',p:'Perdiste',t:'Tablas'};
/* la partida en una línea: verde donde ibas mejor, gris donde ibas peor */
const curP=new WeakMap();function curva(d){if(!d.ev?.length||d.ev.length<4)return '<i class="cur"></i>';let h=curP.get(d.ev);if(h)return h;const N=d.ev.length,P=d.ev.map((e,i)=>{const w=e?W({cp:e[0],mate:e[1],...e[4]}):50;return [i/(N-1)*72,26-(d.yo==='b'?100-w:w)*.24-1]}),l=P.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L');
  const k='c'+(++nCur),a=`M0 13L${l}L72 13Z`;h=`<svg class="cur" viewBox="0 0 72 26" aria-hidden="true"><clipPath id="${k}"><path d="${a}"/></clipPath><g clip-path="url(#${k})"><path d="M0 0H72V13H0Z" class="su"/><path d="M0 13H72V26H0Z" class="ba"/></g><path d="M0 13H72" class="li"/></svg>`;curP.set(d.ev,h);return h}let nCur=0;
function pintaPar(){const L=vivas(),F=filtra(L),pe=L.filter(d=>!d.lista).length;if(!revisando){$('b-pend').hidden=pe<2;$('b-pend').textContent=`Revisar las ${pe} pendientes`}
  $('buscar').hidden=L.length<8;$('b-mas').hidden=F.length<=tope;if(!F.length)return pon_($('lista'),`<p class="mu">${L.length?'Ninguna partida coincide.':'Aquí se guardan tus partidas: las de chess.com, las que pegues y las que juegues aquí.'}</p>`);
  const Q=[];for(const d of F){const h=new Date(d.alta),k=h.getFullYear()*400+h.getMonth()*32+h.getDate();if(Q.at(-1)?.k!==k)Q.push({k,L:[]});Q.at(-1).L.push(d)}
  const u=F===L||F.length===L.length?F[0]:null;let n=0,h=u?`<section class="ulti"><button class="port" data-id="${esc(u.id)}" aria-hidden="true" tabindex="-1">${mini(finD(u),{g:u.yo==='b'})}</button><div class="pcab"><h2>${esc(rival_(u))}</h2><p>${esc([RES_L[gano(u)]||'',diaT(u.alta).toLowerCase(),corta_(u.ape)].filter(Boolean).join(', '))}</p><button class="pri gran" data-id="${esc(u.id)}">${u.lista?'Repasar':'Revisar'}</button></div></section>`:'';
  for(const q of Q){if(n>=tope)break;const X=q.L.filter(d=>d!==u).slice(0,tope-n);n+=q.L.length;if(!X.length)continue;h+=`<section class="dgr"><div class="dia_"><b>${diaT(q.L[0].alta)}</b></div>${X.map(d=>`<button class="par" data-id="${esc(d.id)}"><i class="peon pz ${d.yo==='b'?'b':'w'}p" role="img" aria-label="${d.yo==='b'?'Con negras':d.yo==='w'?'Con blancas':''}"></i><span><b>${esc(rival_(d))}</b><i>${esc([corta_(d.ape),d.lista?'':'sin revisar'].filter(Boolean).join(', '))}</i></span>${curva(d)}<em aria-label="${RES_L[gano(d)]||''}">${{g:'1',p:'0',t:'½'}[gano(d)]??esc(d.res==='*'?'':d.res)}</em></button>`).join('')}</section>`}
  pon_($('lista'),h)}
$('lista').onclick=e=>{const b=e.target.closest('[data-id]');if(b)abre(b.dataset.id)};
/* mientras no hay ninguna partida revisada, la portada dice cuál es el primer paso */
function primero(){const L=vivas(),c=toca()[0],p=L.find(d=>!d.lista);
  if(!L.length)return {f:INI,t:SOLO?'Trae tus partidas':'Pega tu primera partida',p:SOLO?aj().usuario?'De chess.com, con tu usuario.':'Pon tu usuario de chess.com y las reviso con Stockfish.':'La reviso y saco ejercicios de tus errores.',ir:()=>SOLO?traeCC({a:true}):$('d-add').showModal()};
  if(c)return {f:c.fen,g:c.col==='b',t:`Juegan ${COLN(c.col)}`,p:'Esta posición es tuya, y aquí fallaste.',ir:()=>entrena(toca().slice(0,12))};
  return {f:finD(p),g:p.yo==='b',t:'Tu primera revisión',p:`Contra ${rival_(p)}`,ir:()=>abre(p.id)}}
let revisando=false;$('b-pend').onclick=async()=>{if(revisando){revisando=false;$('b-pend').textContent='Parando…';return}
  const L=vivas().filter(d=>!d.lista);revisando=true;let luz=null;NATIVA?.despierta(true);try{luz=await navigator.wakeLock?.request('screen')}catch(e){}
  for(let i=0;i<L.length&&revisando;i++){$('b-pend').textContent=`Revisando ${i+1} de ${L.length}. Parar`;await analiza(L[i].id)}
  revisando=false;luz?.release();NATIVA?.despierta(false);pinta()};
/* plan B sin conexión directa: chess.com da el mes en un archivo PGN que se abre aquí */
function enlaceMes(){const u=(aj().usuario||'').trim().toLowerCase(),h=new Date();$('d-mes').hidden=!u;if(u)$('d-mes').querySelector('a').href=`https://api.chess.com/pub/player/${encodeURIComponent(u)}/games/${h.getFullYear()}/${String(h.getMonth()+1).padStart(2,'0')}/pgn`}
const cuando=h=>{const t=Date.parse(`${(h.UTCDate||'').replace(/\./g,'-')}T${h.UTCTime||''}Z`);return t>0?t:0};
$('b-add').onclick=()=>{enlaceMes();$('d-err').textContent='';$('d-add').showModal()};$('d-no').onclick=()=>$('d-add').close();$('d-file').onclick=()=>$('d-inp').click();
$('d-inp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)mete(await f.text())};$('d-ok').onclick=()=>mete($('d-pgn').value);
function mete(t){const v=leeVarias(t);if(!v.length){$('d-err').textContent='No encuentro jugadas en ese texto. Tiene que llevar algo como «1. e4 e5 2. Nf3».';return}
  const r=v.map((x,i)=>nueva(x.p,{orden:-i,alta:v.length>1&&cuando(x.p.h)}));$('d-pgn').value='';$('d-add').close();
  if(v.length===1){if(v[0].p.resto)aviso('Había una jugada que no se entiende; la leo hasta ahí.');abre(r[0].id)}else{const n=r.filter(x=>!x.rep).length;aviso(`${n} partidas añadidas${n<v.length?`, ${v.length-n} ya estaban`:''}`);ve('partidas')}}
const abreAj=()=>{$('a-usu').value=aj().usuario||'';pintaNot();$('a-est').textContent=`Tus datos: ${sinc}. Motor: ${estMotor()}`;$('a-cla').value=clave_();pintaRit();pintaNat();pintaNube();pintaSon();pintaTem();pintaAni();$('d-aj').showModal()};for(const b of document.querySelectorAll('.b-aj'))b.onclick=abreAj;
const pintaNot=()=>document.querySelectorAll('#a-not button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===NOTA));
$('a-not').onclick=e=>{const b=e.target.closest('button');if(b){ponAj({nota:b.dataset.k});pintaNot()}};
$('a-no').onclick=()=>$('d-aj').close();
$('d-aj').addEventListener('close',()=>{const u=$('a-usu').value.trim();if(u!==(aj().usuario||'')){ponAj({usuario:u});if(u&&NATIVA&&(av_().nuevas||av_().dia))NATIVA.permiso();const l=u.toLowerCase();for(const d of vivas())if(!d.yo&&l){const c=d.bl.toLowerCase()===l?'w':d.ne.toLowerCase()===l?'b':'';if(c)ponYo(d.id,c)}}if(SOLO&&$('a-cla').value.trim()!==clave_()){ponClave($('a-cla').value.trim())}pinta();if(SOLO&&!ultima_())traeCC()});

/* ---------- revisión ---------- */
let R=null;const tRev=new Tablero($('t-rev'),(u,a)=>prueba(u,a));
function abre(id,ply){
  const g=G_(id);R={id,ply:ply??0,gir:g.d.yo==='b',seg:ply?'por':'res',vari:null,chat:[],pun:null};ve('rev');
  if(!g.d.lista||g.d.vx!==VEX){analiza(id)}pintaRev();if(!g.d.lista&&Motor.estado==='error')aviso('El motor no está disponible.');
}
const fenR=()=>R.vari?R.vari.ms.length?R.vari.ms.at(-1).fen:R.vari.fen0:G_(R.id).pos[R.ply].fen;
function prueba(u,arr){R.pun=null;const f=fenR(),m=juega(f,[u])[0];if(!m)return;const g=G_(R.id);
  if(!R.vari&&g.mv[R.ply]&&g.mv[R.ply].uci===u){R.ply++;return pintaRev(false,arr)}
  R.vari=R.vari||{fen0:f,ms:[],desde:R.ply};R.vari.ms.push(m);variEv();pintaRev(false,arr)}
async function variEv(){const v=R.vari;v.ev=null;v.k=(v.k||0)+1;const k=v.k;Motor.cancela('vari');const c=new Chess(fenR());if(c.game_over()){v.ev={term:c.in_checkmate()?(c.turn()==='w'?0:100):50};return pintaRev()}
  const on=e=>{if(R&&R.vari===v&&v.k===k){v.ev=e;pintaCo();pintaEva();flR()}};const e=await Motor.busca(fenR(),{depth:18,ms:1100,ya:true,grupo:'vari',onInfo:on});if(e)on(e)}
function linea(fen0,pv,desde){if(!R||!pv?.length)return;R.pun=null;const ms=juega(fen0,pv,7);R.vari={fen0,ms:[],desde};pintaRev();let i=0;const v=R.vari;const tic=()=>{if(!R||R.vari!==v)return;if(i<ms.length){v.ms.push(ms[i++]);pintaRev();setTimeout(tic,850)}else variEv()};setTimeout(tic,450)}
const conPq=(s,p)=>p?`${s}: ${p}`:s,frase=p=>p?cap(p)+'.':'';
async function amenaza(fen,S=turno(fen)){if(new Chess(fen).in_check())return {t:'Hay jaque en el tablero: lo primero es responderlo.'};const f=flipT(fen);if(!legales(f).length)return {t:'No hay amenaza.'};
  const e=await Motor.busca(f,{depth:13,ms:500,ya:true});if(!e||!e.best)return {t:'No veo ninguna amenaza.'};
  const c=turno(f),g=balance(f,e.pv,c).g||0,mt=e.mate!=null&&(e.mate>0)===(c==='w'),m=juega(f,e.pv)[0];
  const a=await Motor.busca(fen,{depth:13,ms:400,ya:true}),Q=a?.pv?.length?Detalle.quiere(fen,{...a,am:e},turno(fen),S,{}):null;if(Q)return {t:Q.t,u:e.best};
  if(!mt&&g<1)return {t:`No amenaza ganar nada de inmediato. Su idea sería ${conPq(san(m.san),porque(f,e))}.`,u:e.best};
  return {t:mt?`Amenaza mate en ${Math.abs(e.mate)} empezando por ${san(m.san)}.`:`Amenaza ${conPq(san(m.san),porque(f,e))}.`,u:e.best}}
const FL={m:'#2f5d56',r:'#a8432a'};
function flR(){const g=G_(R.id),fl=[];if(R.pun?.u)fl.push({u:R.pun.u,c:FL.r});
  if(R.vari){if(R.vari.ev?.best)fl.push({u:R.vari.ev.best,c:FL.m})}else if(R.ply){const m=g.mv[R.ply-1],a=g.pos[R.ply-1].ev,b=g.pos[R.ply].ev;if(!R.pun&&['grave','error'].includes(m.cls)&&b?.pv?.length){const L=juega(m.fen,b.pv,3);if(L[2]?.captured)fl.push({u:L[2].from+L[2].to,c:FL.r});fl.push({u:b.best,c:FL.r})}if(m.cls&&!['best','libro','genial','brillante'].includes(m.cls)&&a?.best&&a.best!==m.uci)fl.push({u:a.best,c:FL.m})}tRev.flechas(fl);return fl}
function pintaEva(){const e=R.vari?R.vari.ev:G_(R.id).pos[R.ply].ev;$('r-eva').firstElementChild.style.transform=`scaleX(${(e?W(e):50)/100})`;$('r-eva').setAttribute('aria-label','Evaluación '+evTxt(e))}
let pend=0;
async function preMot(g){const k=NOTA+g.d.yo+g.paso;if(g.pm===k)return;g.pm=k;const L=g.mv.map((m,i)=>i).filter(i=>MAL.includes(g.mv[i].cls)&&g.mv[i].motk!==k);if(!L.length)return;
  try{for(const [i,y] of await Fondo.haz('mots',{d:g.d,nota:NOTA,L}))if(g.mv[i].motk!==k){g.mv[i].mot=y;g.mv[i].motk=k}}catch(e){console.warn(e.message)}}
function pintaRev(suave,arr){
  if(!R)return;const g=G_(R.id),d=g.d,m=R.vari?R.vari.ms.at(-1):g.mv[R.ply-1];
  $('r-tit').textContent=rival_(d);$('r-sub').textContent=g.paso?`${g.paso}… ${Math.round((g.pct||0)*100)} %`:!d.lista?`Esperando al motor (${estMotor()})`:[d.res==='*'?'':d.res.replace(/1\/2/g,'½'),d.ape].filter(Boolean).join(', ');
  if(!suave||!tRev.arr&&!tRev.sel)tRev.pon({fen:fenR(),gir:R.gir,ult:m?[m.from,m.to]:null,ins:!R.vari&&m&&m.cls&&m.cls!=='ok'?{sq:m.to,cls:m.cls}:null,mover:'a',quieto:arr});
  if(d.lista)preMot(g);flR();pintaEva();grafR();tiraRev(g);
  /* primero se mueve la pieza; el texto entra en cuanto está dibujada */
  if(R.co)requestAnimationFrame(()=>setTimeout(()=>{if(R)pintaCo()}));else{R.co=1;pintaCo()}
 
  if(d.lista&&!D.ajustes.vistas?.[R.id])miraRev();
  document.querySelectorAll('#r-seg button').forEach(b=>b.setAttribute('aria-selected',b.dataset.s===R.seg));for(const s of ['por','res','jug','pre'])$('r-'+s).hidden=R.seg!==s;if(R.seg==='por')pintaPor(g);
  if(R.seg==='jug')pintaJug(g);if(R.seg==='res')pintaRes(g);if(R.seg==='pre'&&!suave)pintaChat();
  const E=erroresR(g),k=R.vari?-1:E.indexOf(R.ply),p=$('r-pri'),q=$('r-err');q.hidden=!E.length;q.textContent=k>=0?`Error ${k+1} de ${E.length}`:E.length===1?'1 error':E.length+' errores';q.setAttribute('aria-label',q.textContent+'. Ir al siguiente');
  const prac=k>=0&&d.yo&&d.lista;p.dataset.n=prac?'prac':'err';p.disabled=!E.length;p.textContent=prac?'Practicar este error':!E.length?d.lista?'Sin errores':'Analizando…':E.length===1&&k<0?'Ir al error':'Siguiente error'}
const erroresR=g=>g.mv.map((m,i)=>i).filter(i=>esErr(g,i)).map(i=>i+1);
/* las dos cajas de un error: qué jugaste y qué pasa, y qué había mejor. Todo sale de las líneas de Stockfish y de motivo() */
function duo_(g,i){const m=g.mv[i],a=g.pos[i].ev,b=g.pos[i+1].ev,y=mot(g,i),tu=!g.d.yo||m.color===g.d.yo,N=(f,L)=>numera(f,L).split(/ (?=\d+\.)/).map(esc).join('<br>'),C=b.pv?.length?juega(m.fen,b.pv,/mate|Pierdes/.test(y.que)?3:1):[],B=juega(m.fb,a.pv,3),
    pi=/(?:Pierdes|Pierde|Permites mate|Permite mate) ?[^.:]*?(?= con [\dA-ZO]|[.:])/.exec(y.que)?.[0],es=y.estado.replace(/ \([^)]*\)/,''),razon=(/^Mejor era [^:]+: (.*?)(?:: \d+(?:\.|…).*)?\.?$/.exec(y.mejor)||[])[1],L=/: \d+(?:\.|…)/.test(y.mejor);
  return `<div class="duo"><div class="no"><span>${tu?'Jugaste':'Jugó'}</span><strong>${esc(numera(m.fb,[m]))}</strong>${C.length?`<b>${N(m.fen,C)}</b>`:''}${esc(pi?pi+'.':es)}</div>${B.length&&a.best!==m.uci?`<div><span>Mejor</span><strong>${esc(numera(m.fb,[B[0]]))}</strong>${L&&B.length>1?`<b>${N(B[0].fen,B.slice(1))}</b>`:''}${esc(razon?cap(razon)+'.':'Es la que elige Stockfish.')}</div>`:''}</div>`}
/* ---------- la explicación a fondo (detalle.js): se calcula al pedirla y se guarda mientras la app esté abierta ---------- */
const detC=new Map(),detU=m=>m.from+m.to+(m.promotion||''),detK=x=>[x.fen,x.u||'',x.mv?detU(x.mv):'',x.mia===false?0:1,x.ame?1:0,NOTA].join('|');let detN=0;
async function aFondo(x){const k=detK(x);if(detC.has(k))return detC.get(k);const cp=e=>e&&{...e};if(Motor.estado!=='listo')return x.a?.pv?.length&&!x.u?Detalle.hazlo({...x,mv:x.b?x.mv:null}):null;
  const n=++detN;Motor.cancela('det');let r=null;try{r=await Detalle.pide({...x,a:cp(x.a),b:cp(x.b)},(f,o)=>n===detN?Motor.busca(f,{depth:14,ms:500,...o,ya:true,grupo:'det'}):Promise.resolve(null),z=>{const lim=m=>m&&{color:m.color,from:m.from,to:m.to,piece:m.piece,captured:m.captured,promotion:m.promotion,san:m.san,flags:m.flags,fen:m.fen};return Fondo.haz('detalle',{fen:z.fen,a:z.a,b:z.b,mv:lim(z.mv),prev:lim(z.prev),mia:z.mia!==false,ame:!!z.ame,nota:NOTA})})}catch(e){console.warn(e.message)}
  if(n!==detN||!r)return null;if(detC.size>300)detC.clear();detC.set(k,r);return r}
const DETC={'Qué quiere':'rojo','Qué quieres':'azul','Qué falla':'rojo','Qué consigue':'verde','A cambio':'ocre','Cómo puede':'azul','Qué pasa':'rosa','Cuánta diferencia':'ocre'},detR=(P=>{const N='(?:\\d+(?:\\.|…))',M=x=>`(?:O-O(?:-O)?|(?:[CATDRNBQK][a-h]?[1-8]?x?|[a-h]x${x})[a-h][1-8](?:=[CATDNBRQ])?)[+#]?`;return new RegExp(`${P}(${N}${M('|')}(?: ${N}?${M('|')}(?![\\wÁ-ú]))*|${M('')})(?![\\wÁ-ú])`,'g')})('(?<![\\wÁ-ú.…])'),detM=t=>esc(t).replace(detR,'<b>$1</b>');
const detH=r=>r?.S?.length?`<div class="det">${r.S.map(s=>{const [l,d]=COLP[DETC[Object.keys(DETC).filter(k=>s.h.startsWith(k)).sort((a,b)=>b.length-a.length)[0]]||'azul'];return `<section><h4><i style="background:repeating-conic-gradient(${d} 0 25%,${l} 0 50%) 0 0/100% 100%"></i>${esc(s.h)}</h4>${s.L.map(t=>`<p>${detM(t)}</p>`).join('')}</section>`}).join('')}${r.idea?`<div class="idea"><b>Para tus partidas</b>${esc(r.idea)}</div>`:''}</div>`:'';
const detE='<div class="det"><p class="mu">Mirándolo a fondo…</p></div>';
/* en una ventana, para cuando se está jugando */
function porDlg(x,t){const d=$('d-por'),k=d.k_=detK(x);$('d-pot').textContent=t;$('d-poc').innerHTML=detH(detC.get(k))||detE;if(!d.open)d.showModal();d.scrollTop=0;aFondo(x).then(r=>{if(d.open&&d.k_===k)$('d-poc').innerHTML=detH(r)||'<p class="mu">No he podido mirarlo ahora. Prueba otra vez en unos segundos.</p>'})}
$('d-pok').onclick=()=>$('d-por').close();
/* la pestaña «Por qué» de la revisión */
let porT=0;function pintaPor(g){const el=$('r-por'),i=R.ply-1,v=R.vari,yo=g.d.yo;let x=null;
  if(v){const f=fenR();if(new Chess(f).game_over()){R.pk='';el.innerHTML='';return}x={fen:f,prev:v.ms.at(-1),mia:!yo||turno(f)===yo}}
  else if(i<0){R.pk='';el.innerHTML='<div class="det"><p class="mu">Ve a una jugada y aquí tienes el porqué: qué quería el rival, qué consigue la buena, qué cuesta y cuánta diferencia hay.</p></div>';return}
  else{const m=g.mv[i],a=g.pos[i].ev,b=g.pos[i+1].ev;if(!m.cls||!a||!b){R.pk='';el.innerHTML='<div class="det"><p class="mu">Falta el análisis de esta jugada.</p></div>';return}
    x={fen:m.fb,a,b,mv:m,prev:g.mv[i-1],mia:!yo||m.color===yo};if(m.cls==='libro'&&a.best!==m.uci){x.u=m.uci;delete x.a;delete x.b}}
  const k=detK(x);if(R.pk===k)return;R.pk=k;clearTimeout(porT);const c=detC.get(k);el.innerHTML=c?detH(c):detE;if(c)return;const r0=R;
  porT=setTimeout(()=>aFondo(x).then(r=>{if(R!==r0||R.pk!==k)return;if(r)el.innerHTML=detH(r)||'<div class="det"><p class="mu">Aquí no hay nada más que contar.</p></div>';else R.pk=''}),220)}
const esErr=(g,i)=>['grave','error'].includes(g.mv[i].cls)&&(!g.d.yo||g.mv[i].color===g.d.yo);
const chip=(id,t,p)=>`<button data-c="${id}"${p?' class="pri"':''}>${t}</button>`;
function pintaCo(){
  const g=G_(R.id),co=$('r-co'),ch=[];let h='';
  if(R.vari){const v=R.vari,e=v.ev;h=`<h3>Probando jugadas<small>${evTxt(e)}</small></h3><p>${v.ms.length?esc(numera(v.fen0,v.ms)):'Posición de partida'}</p>`;
    if(e&&e.best){const t=turno(fenR());h+=`<p class="mu">Lo mejor para ${t==='w'?'blancas':'negras'}: <b>${esc(san(juega(fenR(),[e.best])[0]?.san))}</b>${(p=>p?': '+esc(p):'')(porque(fenR(),e,{prev:v.ms.at(-1)}))}.</p>`}else if(e)h+=`<p>${e.term===50?'Tablas.':'Mate.'}</p>`;
    ch.push(chip('volver','Volver a la partida',1),chip('deshaz','Deshacer'),chip('ame','¿Qué amenaza?'),chip('preg','Preguntar'))}
  else if(!R.ply){h=`<h3>${esc(g.d.ape||'Posición inicial')}</h3><p class="mu">${g.d.lista?'Pulsa «Siguiente error» para ir a lo importante. También puedes mover piezas para probar ideas.':'El análisis va apareciendo según se calcula.'}</p>`;
    if(!g.d.yo)h+=`<p><b>¿Con qué color jugaste?</b> Así saco tus ejercicios.</p>`,ch.push(chip('yo-w','Blancas',1),chip('yo-b','Negras',1))}
  else{const i=R.ply-1,m=g.mv[i],a=g.pos[i].ev,b=g.pos[i+1].ev,c=CLS[m.cls],sale=!m.lib&&i>0&&i===(g.d.lib||0)&&i<30;
    h=`<h3 style="--c:${c?c.c:'var(--mute)'}">${esc(numera(m.fb,[m]))}${c?`<em>${c.n}</em>`:''}<small>${evTxt(a)} a ${evTxt(b)}</small></h3>`;
    if(!c)h+=`<p class="mu">Calculando…</p>`;
    else if(MAL.includes(m.cls)){const x=g.d.coach?.mom?.[i];const y=mot(g,i);h=duo_(g,i)+`<p class="mu pq" style="margin-top:12px">${esc(x||y.estado)}</p>${reloj_(g,i)}`;ch.push(chip('castigo','Ver el castigo'),chip('linea','Ver la buena'));if(g.d.yo&&m.color===g.d.yo&&g.d.lista)ch.push(chip('desde','Jugar desde aquí'))}
    else if(m.cls==='libro'){const e=enLibro(m.fen);h+=`<p>${esc(e&&e.n?e.n+'.':'Jugada conocida de la teoría.')}</p>`}
    else if(BUENAS.includes(m.cls)){const s=a.s2,o=juega(m.fb,s.pv,1)[0],p=frase(porque(m.fb,m.uci===a.best?a:{...b,best:m.uci,pv:[m.uci,...(b.pv||[])]},{prev:g.mv[i-1]})),tu=!g.d.yo||m.color===g.d.yo,Z=juega(m.fen,b.pv,2),si=m.cls==='brillante'&&Z[1]&&Z[0].captured&&Z[0].captured!=='p'?` Si ${san(Z[0].san)}, ${tu?'sigues':'sigue'} con ${san(Z[1].san)}.`:'';
      h+=`<p>${m.cls==='brillante'?`${tu?'Entregas':'Entrega'} material a propósito, y es lo correcto. `:`Era la única buena. `}${esc(p+si)}</p>${o&&m.desp-Wde(s,m.color)>=5?`<p class="mu">Con la siguiente mejor, ${esc(san(o.san))}, la evaluación quedaba en ${evTxt(s)}; con esta, ${evTxt(b)}.</p>`:''}`}
    else if(m.cls==='best')h+=`<p>${esc(b.term!=null?(b.term===50?'La partida acaba en tablas.':'Jaque mate.'):frase(porque(m.fb,a,{prev:g.mv[i-1]}))||'La que elige Stockfish.')}</p>`;
    else{const B=juega(m.fb,a.pv,1)[0];h+=`<p>Jugada correcta. El motor prefería ${esc(conPq(san(B?.san),porque(m.fb,a,{prev:g.mv[i-1]})))}. La diferencia es pequeña.</p>`;ch.push(chip('linea','Ver la buena'))}
    if(sale){const L=sigueLibro(m.fb).slice(0,3);if(L.length)h+=`<p class="mu">Aquí se acaba el libro. Lo conocido era ${L.map(x=>`<b>${esc(san(x.san))}</b>`).join(', ').replace(/, ([^,]*)$/,' o $1')}.</p>`}
    if((sale||m.lib)&&g.d.yo&&cursoDe(g.d))ch.push(chip('curso','Aprender esta apertura'));
    if(c&&!MAL.includes(m.cls))h+=reloj_(g,i);
    if(R.pun)h+=`<p><b>${esc(R.pun.t)}</b></p>`;
    ch.push(chip('ame','¿Qué amenaza?'),chip('preg','Preguntar'))}
  co.innerHTML=h;const k=ch.join('');if($('r-ch').dataset.k!==k){$('r-ch').innerHTML=k;$('r-ch').dataset.k=k;$('r-ch').scrollLeft=0}
}
/* cuánto se pensó una jugada, si la partida trae los relojes */
function reloj_(g,i){const T=Informe.tiempos(g.d);if(!T)return '';const m=g.mv[i],yo=!g.d.yo||m.color===g.d.yo,p=yo&&['grave','error'].includes(m.cls)?Informe.prisa(T,i):'';
  return `<p class="mu">${yo&&g.d.yo?'Tardaste':'Tardó'} ${Informe.seg(T.t[i])} y ${yo&&g.d.yo?'te':'le'} quedaban ${Informe.seg(g.d.ck[i])}.${p==='prisa'?' <b>Tenías tiempo para mirarla mejor.</b>':p==='apuro'?' <b>Ibas con el reloj justo.</b>':''}</p>`}
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
$('r-ch').onclick=async e=>{const c=e.target.closest('button')?.dataset.c;if(!c)return;const g=G_(R.id),i=R.ply-1;
  if(c==='volver'){Motor.cancela('vari');R.vari=null;pintaRev()}
  if(c==='deshaz'){R.vari.ms.pop();if(!R.vari.ms.length)R.vari=null;else variEv();pintaRev()}
  if(c==='linea')linea(g.mv[i].fb,g.pos[i].ev.pv,i);if(c==='castigo')linea(g.pos[i+1].fen,g.pos[i+1].ev.pv,i+1);
  if(c==='curso')return abreCurso(cursoDe(g.d),()=>abre(g.d.id,i+1));
  if(c==='desde'){const m=g.mv[i];return desde(m.fb,m.color,{pid:g.d.id,ply:i+1,v:Math.round(m.antes)})}
  if(c==='yo-w'||c==='yo-b'){ponYo(R.id,c[3]);aviso('Guardado. Pon tu usuario en Ajustes y lo sabré solo.')}
  if(c==='ame'){const f=fenR(),v=R.vari;const r=await amenaza(f,g.d.yo||undefined);if(R&&fenR()===f){R.pun=r;if(v){aviso(r.t);flR();R.pun=null}else pintaRev()}}
  if(c==='preg'){R.seg='pre';pintaRev();$('chat-i').focus()}};
function ir(p){const g=G_(R.id);Motor.cancela('vari');R.vari=null;R.pun=null;R.ply=Math.max(0,Math.min(g.mv.length,p));if(R.ply&&!R.segm)R.seg='por';miraRev();pintaRev()}
function practicaR(){const g=G_(R.id),i=R.ply-1,id=R.id,p=R.ply;fichas(g);const x=D.cartas['c'+hash(g.mv[i].fb.split(' ').slice(0,4).join(' '))];if(x&&!x.borrada)entrena([x],()=>abre(id,p));else aviso('Este error no da para ejercicio: hay varias jugadas parecidas.')}
function sigErr(){const L=erroresR(G_(R.id));if(!L.length)return;ir(L.find(p=>p>R.ply)??L[0]);arriba_()}
const arriba_=()=>{scrollTo(0,0);$('v-rev').querySelector('.cont').scrollTop=0};
document.querySelector('.nav').onclick=e=>{const n=e.target.closest('button')?.dataset.n;if(!n||!R)return;
  if(n==='prac')return practicaR();if(n==='err')return sigErr();if(R.vari&&n==='ant'){R.vari.ms.pop();if(!R.vari.ms.length){R.ply=R.vari.desde;R.vari=null}else variEv();return pintaRev()}
  if(n==='ant')ir(R.ply-1);if(n==='sig')ir(R.vari?R.vari.desde+1:R.ply+1)};
$('r-err').onclick=sigErr;$('r-men').onclick=()=>{const u=G_(R.id).d.url;$('r-url').hidden=!u;if(u)$('r-url').href=u;$('d-men').showModal()};
$('d-men').addEventListener('click',e=>{const n=e.target.dataset?.n2;if(n){$('d-men').close();ir(n==='ini'?0:1e4)}});
addEventListener('keydown',e=>{if(!R||/INPUT|TEXTAREA/.test(document.activeElement.tagName)||document.querySelector('dialog[open]'))return;if(e.key==='ArrowLeft')ir(R.ply-1);if(e.key==='ArrowRight')ir(R.ply+1)});
$('r-gir').onclick=()=>{$('d-men').close();R.gir=!R.gir;pintaRev()};
$('r-bor').onclick=()=>{const b=$('r-bor');if(!b.dataset.s){b.dataset.s=1;aviso('Toca otra vez para borrar la partida y sus ejercicios.');setTimeout(()=>delete b.dataset.s,3600);return}delete b.dataset.s;$('d-men').close();
  const d=D.partidas[R.id];Motor.cancela('an'+R.id);cartas().filter(c=>c.pid===d.id).forEach(c=>guarda('cartas',{...c,borrada:true}));guarda('partidas',{id:d.id,alta:d.alta,jug:[],borrada:true});cache.delete(d.id);ve('partidas');aviso('Partida borrada')};
$('r-seg').onclick=e=>{const b=e.target.closest('button');if(b){R.seg=b.dataset.s;R.segm=1;pintaRev()}};
function grafR(){
  const g=G_(R.id),s=$('graf'),w=s.clientWidth||320,h=40,n=g.pos.length-1,X=k=>(k/n*w).toFixed(1),Y=p=>(h-W(p.ev)/100*h).toFixed(1);
  const kg=[R.id,w,g.d.yo,g.d.lista,g.pct,g.paso].join();if(s.kg===kg){$('gmar').setAttribute('d',`M${X(R.ply)} 0V${h}`);return}s.kg=kg;
  let d=`M0 ${h}`,u=50;g.pos.forEach((p,k)=>{if(p.ev)u=W(p.ev);d+=`L${X(k)} ${(h-u/100*h).toFixed(1)}`});
  s.setAttribute('viewBox',`0 0 ${w} ${h}`);s.innerHTML=`<rect width="${w}" height="${h}" fill="#8d8271"/><path d="${d}L${w} ${h}Z" fill="#f6efe2"/><path d="M0 20H${w}" stroke="#5d5347" stroke-dasharray="2 4"/>`+g.mv.map((m,i)=>['grave','error','brillante','genial'].includes(m.cls)?`<circle cx="${X(i+1)}" cy="${Math.max(5,Math.min(35,Y(g.pos[i+1])))}" r="${!g.d.yo||m.color===g.d.yo?4:2.5}" fill="${{grave:'#a8432a',error:'#cf922a',genial:'#2f5d56',brillante:'#2f5d56'}[m.cls]}"/>`:'').join('')+`<path id="gmar" d="M${X(R.ply)} 0V${h}" stroke="#211c17" stroke-width="2"/>`;
}
{const f=e=>{const b=$('graf').getBoundingClientRect();ir(Math.round((e.clientX-b.left)/b.width*G_(R.id).mv.length))};let on=0;
 $('graf').addEventListener('pointerdown',e=>{on=1;$('graf').setPointerCapture(e.pointerId);f(e)});$('graf').addEventListener('pointermove',e=>on&&f(e));$('graf').addEventListener('pointerup',()=>on=0);$('graf').addEventListener('pointercancel',()=>on=0)}
const obsGraf=new ResizeObserver(()=>R&&grafR());obsGraf.observe($('graf'));
/* la tira de encima del tablero: dónde estás en la partida. Tocar la jugada en la que ya estás abre la lista entera */
function tiraRev(g){const T=$('r-tira'),k=[R.id,g.mv.length,NOTA,g.mv.map(m=>m.cls||'').join('')].join();if(T.k!==k){T.k=k;T.ply=-1;T.innerHTML=g.mv.map((m,i)=>{const c=MAL.includes(m.cls)||BUENAS.includes(m.cls);return `<button data-p="${i+1}">${m.color==='w'||!i?`<i>${m.num}${m.color==='b'?'…':'.'}</i>`:''}${esc(san(m.san))}${c?`<b style="color:${CLS[m.cls].c}">${CLS[m.cls].s}</b>`:''}</button>`}).join('')}
  if(T.ply!==R.ply){T.children[T.ply-1]?.removeAttribute('aria-current');const q=T.ply;T.ply=R.ply;const b=T.children[R.ply-1];if(b){b.setAttribute('aria-current','true');T.scrollTo({left:b.offsetLeft-(T.clientWidth-b.offsetWidth)/2,behavior:q>=0&&Math.abs(q-R.ply)<3&&anima_()?'smooth':'auto'})}else T.scrollLeft=0}}
$('r-tira').onclick=e=>{const b=e.target.closest('button');if(!b)return;const p=+b.dataset.p;if(p!==R.ply||R.vari)return ir(p);R.seg='jug';R.segm=true;pintaRev(true);$('r-jug').scrollIntoView({block:'nearest',behavior:anima_()?'smooth':'auto'})};
function pintaJug(g){let h='';g.mv.forEach((m,i)=>{if(m.color==='w'||!i)h+=`<span>${m.num}</span>`;if(!i&&m.color==='b')h+='<span></span>';const c=MAL.includes(m.cls)||BUENAS.includes(m.cls);h+=`<button data-p="${i+1}" class="${c?'x ':''}${R.ply===i+1?'on':''}"${c?` style="--c:${CLS[m.cls].c}"`:''}>${esc(san(m.san))}${c?CLS[m.cls].s:''}</button>`});$('r-jug').innerHTML=h}
$('r-jug').onclick=e=>{const b=e.target.closest('button');if(b){ir(+b.dataset.p);arriba_()}};
const grT=n=>n===1?'1 error grave':n+' errores graves',graD=d=>(d.fallos||[]).filter(f=>f[1]==='grave'&&(f[0]%2===0)===((d.fen0?d.fen0.split(' ')[1]:'w')===d.yo)).length,graT=n=>n?`<em class="grv">con ${grT(n)}</em>`:'';
function pintaRes(g){
  const d=g.d,n=(c,k)=>g.mv.filter(m=>m.color===c&&m.cls===k).length,pr=g.pos.every(p=>p.ev)?precision(g):{};
  const T=Informe.tiempos(d),me=c=>{const L=T.t.filter((_,i)=>g.mv[i]?.color===c);return L.length?Informe.seg(L.reduce((a,b)=>a+b,0)/L.length)+' por jugada':''},qu=c=>{for(let i=d.ck.length-1;i>=0;i--)if(g.mv[i]?.color===c)return 'Al acabar, '+Informe.seg(d.ck[i]);return ''},
    lado=c=>`<div class="${d.yo===c?'tu':'ne'}"><span>${d.yo===c?'Tú, ':d.yo?'Rival, ':''}${COLN(c)}</span><strong>${pr[c]!=null?pr[c]+' %':'…'}</strong>${graT(n(c,'grave'))}${T?[me(c),qu(c)].filter(Boolean).join('<br>'):'de precisión'}</div>`;
  let h=`<div class="duo">${lado('w')}${lado('b')}</div><div class="esp">`;const K=[['brillante','Brillantes'],['genial','Geniales'],['best','Las mejores'],['libro','De libro'],['imp','Imprecisiones'],['error','Errores'],['grave','Errores graves']].map(([k,t])=>[k,t,n('w',k),n('b',k)]).filter(x=>x[2]||x[3]),M=Math.max(1,...K.flatMap(x=>[x[2],x[3]]));
  for(const [k,t,a,b] of K)h+=`<b>${a}</b><i style="--w:${a/M*100}%;--c:${CLS[k].c}"></i><span>${t}</span><i style="--w:${b/M*100}%;--c:${CLS[k].c}"></i><b>${b}</b>`;
  h+=`</div><h3 style="margin:20px 0 8px">Jugué con</h3><div class="seg"><button data-y="w" aria-pressed="${d.yo==='w'}">Blancas</button><button data-y="b" aria-pressed="${d.yo==='b'}">Negras</button></div>`;
  if(d.coach)h+=`<div class="txt" style="margin-top:14px"><h3 style="font-size:20px;margin-bottom:8px">El entrenador</h3>${rico(d.coach.resumen)}${d.coach.consejos?.length?'<ul>'+d.coach.consejos.map(x=>`<li>${esc(x)}</li>`).join('')+'</ul>':''}</div>`;
  if((sample||SOLO)&&d.lista)h+=`<button class="gran${d.coach?'':' pri'}" data-coach ${g.pide?'disabled':''}>${g.pide?'El entrenador está mirando la partida…':d.coach?'Volver a pedir el resumen':sample?'Que Claude me la explique':'Explicármela en la app de Claude'}</button>${g.perr?`<p style="color:var(--grave);margin-top:8px">${esc(g.perr)}</p>`:''}`;
  if($('r-res').dataset.k!==h){$('r-res').innerHTML=h;$('r-res').dataset.k=h}
}
$('r-res').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.y)ponYo(R.id,b.dataset.y);if('coach' in b.dataset)coach(R.id)};

/* ---------- Claude ---------- */
let sample=null;
/* en la app instalada, Claude funciona con tu propia clave de API, que no sale de este dispositivo salvo hacia Anthropic */
const clave_=()=>{try{return SOLO&&localStorage.getItem('aj2-clave')||''}catch(e){return ''}};
async function ponClave(k){try{k?localStorage.setItem('aj2-clave',k):localStorage.removeItem('aj2-clave')}catch(e){}await cargaClaude()}
async function cargaClaude(){try{const k=clave_();sample=SOLO?(k?(await import('./claude.js')).crea(k):null):await window.claude?.use?.('sample')||null}catch(e){sample=null}if(R)pintaRev();pinta()}
const fallo=e=>({not_granted:'No has dado permiso para usar Claude en esta página.',rate_limited:'Has llegado al límite de uso de Claude por ahora. Prueba más tarde.',session_expired:'Tienes que volver a iniciar sesión en Claude.',cancelled:'',mala_clave:'La clave de API no vale. Revísala en Ajustes.',sin_saldo:'Tu cuenta de la API de Claude no tiene saldo.',muchas:'Demasiadas preguntas seguidas. Espera un minuto.',red:'No hay conexión con Claude.'}[e?.code]??'Claude no ha podido responder. Prueba otra vez.');
const NIVEL='El alumno es un aficionadoELO. Háblale de tú, en español de España, con frases cortas y palabras sencillas. Sin elogios vacíos ni relleno. Escribe la notación en '+'NOTACION'+'.';
const miElo=()=>{const d=vivas().find(d=>d.yo&&(d.yo==='w'?d.eb:d.en));return d&&(d.yo==='w'?d.eb:d.en)};
const nivel=()=>NIVEL.replace('ELO',miElo()?` de unos ${miElo()} Elo en chess.com`:'').replace('NOTACION',NOTA==='es'?'español (C caballo, A alfil, T torre, D dama, R rey)':'inglés (N, B, R, Q, K)');
function datos(g,i){const m=g.mv[i],a=g.pos[i].ev,b=g.pos[i+1].ev;return {id:i,jugada:numera(m.fb,[m]),de:g.d.yo?(m.color===g.d.yo?'alumno':'rival'):(m.color==='w'?'blancas':'negras'),tipo:CLS[m.cls].n,evaluacion:`${evTxt(a)} a ${evTxt(b)}`,linea_buena:numera(m.fb,juega(m.fb,a.pv,7)),castigo:b.pv?numera(g.pos[i+1].fen,juega(g.pos[i+1].fen,b.pv,6)):'',nota_motor:mot(g,i).texto,fen:m.fb}}
/* sin clave de API: la pregunta se pasa a la app de Claude (o a la que se elija) ya escrita */
async function comparte(t){if(NATIVA)return NATIVA.comparte(t);try{if(matchMedia('(pointer:fine)').matches){await navigator.clipboard.writeText(t);aviso('Copiado. Pégalo en Claude.');window.open('https://claude.ai/new','_blank','noopener')}else if(navigator.share)await navigator.share({text:t});else{await navigator.clipboard.writeText(t);aviso('Copiado. Pégalo en Claude.')}}catch(e){if(e?.name!=='AbortError')aviso('No he podido compartirlo.')}}
const peticion=(g,ks)=>{const d=g.d,pr=precision(g);return `Eres entrenador de ajedrez. ${nivel()}
Las evaluaciones (positivas = mejor para blancas) y las líneas son de Stockfish 18. Básate solo en ellas: no inventes variantes, amenazas ni piezas. Si algo no está claro en la línea, no lo afirmes.
Partida: ${d.bl} (blancas) contra ${d.ne} (negras), resultado ${d.res}. El alumno juega con ${d.yo==='w'?'blancas':d.yo==='b'?'negras':'color no indicado'}. Apertura: ${d.ape||'sin nombre'}. Precisión: blancas ${pr.w}, negras ${pr.b}.
Jugadas: ${numera(g.pos[0].fen,g.mv)}
Momentos del alumno: ${JSON.stringify(ks.map(i=>datos(g,i)))}`};
const clavesDe=g=>g.mv.map((m,i)=>i).filter(i=>MAL.includes(g.mv[i].cls)&&(!g.d.yo||g.mv[i].color===g.d.yo)).sort((a,b)=>g.mv[b].drop-g.mv[a].drop).slice(0,10).sort((a,b)=>a-b);
async function coach(id){
  const g=G_(id);if(!sample)return comparte(peticion(g,clavesDe(g))+'\nExplícame en pocas frases cómo fue la partida, dónde se decidió, por qué fallé en cada momento y 2 o 3 hábitos para evitarlo.');if(g.pide)return;g.pide=true;g.perr='';pintaRev();
  const ks=clavesDe(g),d=g.d;
  try{const r=await sample.json(`${peticion(g,ks)}
Devuelve solo este JSON: {"resumen":"3 o 4 frases: cómo fue la partida y dónde se decidió","consejos":["2 o 3 hábitos concretos que habrían evitado estos errores, uno por elemento"],"momentos":[{"id":0,"texto":"2 frases como máximo: por qué falla la jugada y qué conseguía la buena"}]} con un momento por cada id recibido.`,{cache:false});
    const mom={};(Array.isArray(r?.momentos)?r.momentos:[]).forEach(x=>{if(ks.includes(+x?.id)&&x.texto)mom[+x.id]=String(x.texto).slice(0,600)});
    if(D.partidas[id].borrada)return;
    d.coach={resumen:String(r?.resumen||'').slice(0,2000),consejos:(Array.isArray(r?.consejos)?r.consejos:[]).slice(0,4).map(x=>String(x).slice(0,400)),mom};guarda('partidas',d);
    for(const c of cartas())if(c.pid===id&&mom[c.ply-1])guarda('cartas',{...c,texto:mom[c.ply-1]});
  }catch(e){g.perr=fallo(e)}
  g.pide=false;if(R&&R.id===id)pintaRev();
}
const SUG=['¿Qué plan tengo aquí?','¿Por qué es mala la última jugada?','¿Qué debería mirar antes de mover?'];
function pintaChat(){$('chat').innerHTML=!sample?SOLO?'<div>Escribe tu pregunta y la abro en la app de Claude con la posición y el análisis. Si prefieres la respuesta aquí, pon una clave de API en Ajustes.</div>':'<div>El chat con Claude solo funciona al abrir esta página dentro de Claude.</div>':R.chat.length?R.chat.map(m=>`<div class="${m.role==='user'?'yo':'txt'}">${m.role==='user'?esc(m.ver):rico(m.content)}</div>`).join(''):'';
  $('chat-s').innerHTML=(sample||SOLO)&&!R.chat.length?SUG.map(s=>`<button>${s}</button>`).join(''):'';$('chat-f').hidden=!sample&&!SOLO;$('chat-b').textContent=R.ctl?'Parar':'Enviar'}
$('chat-s').onclick=e=>{const b=e.target.closest('button');if(b)pregunta(b.textContent)};
$('chat-f').onsubmit=e=>{e.preventDefault();if(R.ctl)return R.ctl.abort();const t=$('chat-i').value.trim();if(t){$('chat-i').value='';pregunta(t)}};
async function pregunta(q){
  const r=R,g=G_(r.id),f=fenR(),e=(r.vari?r.vari.ev:g.pos[r.ply].ev)||await Motor.busca(f,{depth:15,ms:700,ya:true}),i=r.ply-1;
  const ctx=`[Posición en el tablero. FEN: ${f}. Mueven ${turno(f)==='w'?'blancas':'negras'}. Evaluación: ${evTxt(e)}. Mejor línea: ${e?.pv?.length?numera(f,juega(f,e.pv,7)):'ninguna'}.${detC.get(r.pk)?.texto?` Lo que ya le ha explicado la app, comprobado con Stockfish: ${detC.get(r.pk).texto.replace(/\n/g,' ')}.`:''}${!r.vari&&i>=0&&g.mv[i].cls?' Última jugada: '+JSON.stringify(datos(g,i)):r.vari?' Está probando esta variante: '+numera(r.vari.fen0,r.vari.ms):''}]\n${q}`;
  if(!sample)return comparte(`Eres entrenador de ajedrez. ${nivel()} Responde en 2 a 5 frases. Evaluaciones y líneas de Stockfish: positivas = mejor para blancas. Básate en ellas. El alumno juega con ${g.d.yo==='w'?'blancas':g.d.yo==='b'?'negras':'color no indicado'}.\nPartida: ${numera(g.pos[0].fen,g.mv)}\n${ctx}`);
  r.chat.push({role:'user',content:ctx,ver:q},{role:'assistant',content:'Pensando…'});const m=r.chat.at(-1);r.ctl=new AbortController();pintaChat();
  const reglas=`Eres entrenador de ajedrez y respondes dudas sobre una partida. ${nivel()} Responde en 2 a 5 frases. Evaluaciones y líneas de Stockfish: positivas = mejor para blancas. No calcules variantes de cabeza: si necesitas saber si una jugada funciona, usa la herramienta analizar. El alumno juega con ${g.d.yo==='w'?'blancas':g.d.yo==='b'?'negras':'color no indicado'}. Partida: ${numera(g.pos[0].fen,g.mv)}`;
  const tools=[{name:'analizar',description:'Analiza con Stockfish una posición tras jugar una lista de jugadas. Devuelve evaluación, mejor línea y quién mueve.',inputSchema:{type:'object',properties:{fen:{type:'string',description:'FEN de partida; por defecto la posición del tablero'},jugadas:{type:'array',items:{type:'string'},description:'Jugadas en notación inglesa SAN (Nf3) desde ese FEN'}}},
    execute:async x=>{const c=new Chess();if(!c.load(String(x.fen||f)))throw new Error('FEN no válido');for(const s of (Array.isArray(x.jugadas)?x.jugadas:[]).slice(0,12))if(!c.move(String(s),{sloppy:true}))throw new Error('Jugada ilegal: '+s);
      if(c.game_over())return {fin:c.in_checkmate()?'mate':'tablas'};const v=await Motor.busca(c.fen(),{depth:16,ms:900,ya:true});if(!v)throw new Error('motor ocupado');return {fen:c.fen(),mueven:c.turn()==='w'?'blancas':'negras',evaluacion:evTxt(v),linea:numera(c.fen(),juega(c.fen(),v.pv,7))}}}];
  try{const lim=await sample.limits().catch(()=>null);const h=r.chat.slice(0,-1).slice(-9).map(x=>({role:x.role,content:x.content}));
    const o=await sample([{role:'user',content:reglas},...h],{signal:r.ctl.signal,...(lim?.tools?{tools}:{cache:false}),onText:({text})=>{m.content=text;if(R===r&&r.seg==='pre')$('chat').lastElementChild.innerHTML=rico(text)}});m.content=o.text}
  catch(x){m.content=(x?.text?x.text+'\n\n':'')+(fallo(x)||'Parado.')}
  r.ctl=null;if(R===r&&r.seg==='pre')pintaChat();
}

/* ---------- jugar ---------- */
/* los cuatro primeros son Maia: [red, temperatura]. Los números del medio son para el motor, si Maia no carga */
const NIV=[['Muy fácil','Se despista a menudo',260,.2,5,[1100,1.5]],['Fácil','Como un 1100 de Lichess',170,.1,6,[1100,1]],['Medio','Como un 1500 de Lichess',100,.04,8,[1500,.8]],['Difícil','Como un 1900 de Lichess',50,0,10,[1900,.5]],['Muy difícil','Stockfish suave, casi no falla',18,0,13],['Máximo','Stockfish sin freno',0,0,18]],nomR=n=>(n<4?'Maia':'Stockfish')+` (${NIV[n][0].toLowerCase()})`;
const AYU=[['guia','Guía','Te enseña la mejor jugada y por qué.'],['aviso','Avisos','Te para si vas a cometer un error.'],['nada','Ninguna','Solo pistas si las pides.']];
const COL=[['w','Blancas'],['b','Negras'],['x','Al azar']];
const cfg=()=>({n:0,c:'w',a:'aviso',...(aj().juego||{})});let Y=null;const tPlay=new Tablero($('t-play'),(u,a)=>mueveY(u,a));
const leeY=()=>{try{return JSON.parse(localStorage.getItem('aj2-juego')||'null')}catch(e){return null}},ponY=()=>{if(Y?.med)return;try{Y&&!Y.fin?localStorage.setItem('aj2-juego',JSON.stringify({jug:Y.jug,c:Y.c,n:Y.n,a:Y.a,fen0:Y.fen0,de:Y.de})):localStorage.removeItem('aj2-juego')}catch(e){}};
const CARA=[['p','El más despistado'],['n','Como un 1100 de Lichess'],['b','Como un 1500 de Lichess'],['r','Como un 1900 de Lichess'],['q','Stockfish suave'],['k','Stockfish sin freno']];
function pintaJ(){const c=cfg(),b=(k,v,t)=>`<button data-${k}="${v}" aria-pressed="${String(c[k])===String(v)}">${t}</button>`,C=$('j-niv');
  if(!C.children.length)C.innerHTML=NIV.map((n,i)=>`<button class="riv" role="radio" data-n="${i}" aria-label="${n[0]}. ${CARA[i][1]}"><i class="pz ${i%2?'b':'w'}${CARA[i][0]}" aria-hidden="true"></i></button>`).join('');marcaR(c.n);
  $('j-col').innerHTML=COL.map(x=>b('c',x[0],x[1])).join('');$('j-ayu').innerHTML=AYU.map(x=>b('a',x[0],x[1])).join('');$('j-aex').textContent=AYU.find(x=>x[0]===c.a)[2];$('j-sigue').hidden=!leeY()?.jug?.length;pintaRem()}
const marcaR=n=>{const C=$('j-niv');C.dataset.n=n;[...C.children].forEach((x,i)=>{x.setAttribute('aria-checked',i===n);x.tabIndex=i===n?0:-1});$('j-nom').innerHTML=`<b>${NIV[n][0]}</b>${CARA[n][1]}`},eligeR=n=>{marcaR(n);ponAj({juego:{...cfg(),n}})};
{const C=$('j-niv');C.onclick=e=>{const b=e.target.closest('.riv');if(b)eligeR(+b.dataset.n)};C.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();const n=Math.max(0,Math.min(5,+C.dataset.n+d));eligeR(n);C.children[n].focus()}}}
$('v-jugar').addEventListener('click',e=>{const b=e.target.closest('.seg button');if(!b)return;const [k,v]=Object.entries(b.dataset)[0];ponAj({juego:{...cfg(),[k]:v}});pintaJ()});
$('j-go').onclick=()=>{const c={...cfg(),n:+$('j-niv').dataset.n||0};empieza({jug:[],c:c.c==='x'?(Math.random()<.5?'w':'b'):c.c,n:c.n,a:c.a})};$('j-sigue').onclick=()=>empieza(leeY());
/* seguir una partida tuya justo antes del error. de: {pid,ply,v} (v = tus opciones entonces, de 0 a 100) */
const claveR=de=>de.pid+'.'+de.ply,META_R=v=>v>=65?'Ibas ganando. Remátala.':v>=40?'La partida estaba igualada. A ver si ahora la ganas.':'Ibas peor. Aguanta las tablas o dale la vuelta.';
function desde(fen,c,de){const n=Math.max(3,cfg().n);empieza({jug:[],c,n,a:cfg().a==='guia'?'aviso':cfg().a,fen0:fen,de})}
/* posiciones que tenías ganadas o iguales justo antes de tu error. No se dice que se escapó si al final ganaste */
const REM=()=>{const h=D.ajustes.rem||{},m=new Map();for(const c of cartas()){const d=c.pid&&D.partidas[c.pid];if(!d||d.borrada||d.de||!(c.bw>=55&&c.bw<=98)||c.mate||!c.ply)continue;const x={c,d,h:h[claveR({pid:c.pid,ply:c.ply})]??-1},y=m.get(c.pid);if(!y||x.h<y.h||x.h===y.h&&c.bw>y.c.bw)m.set(c.pid,x)}return [...m.values()].sort((a,b)=>(a.h===2)-(b.h===2)||b.d.alta-a.d.alta)};
function pintaRem(){const L=REM().slice(0,12);$('j-rem').hidden=!L.length;pon_($('j-rel'),L.map(({c,d,h},i)=>`<button class="cub" data-c="${esc(c.id)}">${mini(c.fen,{g:c.col==='b',c:KC[i%5]})}<b>${esc(rival_(d))}</b>Jugada ${esc(c.fen.split(' ')[5])}. ${h===2?'Ya la ganaste':h>=0?'Ya lo intentaste':c.bw>=65?'Ibas ganando':'Iba igualada'}</button>`).join(''))}
$('j-rel').onclick=e=>{const c=D.cartas[e.target.closest('button')?.dataset.c];if(c)desde(c.fen,c.col,{pid:c.pid,ply:c.ply,v:Math.round(c.bw)})};
function empieza(o){Y={...o,ch:new Chess(o.fen0||INI),ms:[],msg:null,fle:[],k:0};for(const s of o.jug){const m=Y.ch.move(s);Y.ms.push({...m,fen:Y.ch.fen()})}Y.jug=[...o.jug];$('y-tit').textContent=Y.med?Y.med.t:nomR(Y.n);ve('play');sigueY()}
/* la última jugada de cada lado y, si alguien va por delante, cuántos puntos de piezas lleva de más */
function ulY(c){const i=Y.ms.findLastIndex(m=>m.color===c),T=Y.ch.fen().split(' ')[0],v=[...T].reduce((a,x)=>a+({p:1,n:3,b:3,r:5,q:9}[x.toLowerCase()]||0)*(x<'a'?1:-1),0)*(c==='w'?1:-1);return [i<0?'':numera(i?Y.ms[i-1].fen:Y.fen0||INI,[Y.ms[i]]),v>0?'+'+v:''].filter(Boolean).join('   ')}
$('y-yo').onclick=()=>{const l=$('y-lis');l.hidden=!l.hidden;$('y-yo').setAttribute('aria-expanded',!l.hidden);if(!l.hidden)l.textContent=Y.ms.length?numera(Y.fen0||INI,Y.ms):'Aún no hay jugadas.'};
function pintaY(arr){
  if(!Y)return;const u=Y.ms.at(-1),mio=Y.ch.turn()===Y.c&&!Y.fin&&!Y.duda;
  tPlay.pon({fen:Y.duda?Y.duda.fen:Y.ch.fen(),gir:Y.c==='b',ult:Y.duda?[Y.duda.from,Y.duda.to]:u&&(!mio||Y.verU)?[u.from,u.to]:null,fle:Y.fle,ins:Y.ins,marca:Y.marca,mover:mio?Y.c:'',quieto:arr});
  $('y-sub').textContent=ulY(Y.c==='w'?'b':'w')||`Juegas con ${Y.c==='w'?'blancas':'negras'}`;$('y-yo').innerHTML=`<b>Tú</b><span>${esc(ulY(Y.c))}</span>`;if(!$('y-lis').hidden)$('y-lis').textContent=numera(Y.fen0||INI,Y.ms);
  const m=Y.msg||(mio?{t:'Te toca',p:Y.med?'':Y.ms.length?'Mira qué ha cambiado con su última jugada.':Y.de?`${META_R(Y.de.v)} En la partida jugaste ${san(D.partidas[Y.de.pid]?.jug?.[Y.de.ply-1])}.`:'Empieza tú.'}:{t:'Piensa el rival…',p:''});
  $('y-co').innerHTML=`<h3 style="--c:${m.c||'inherit'}">${esc(m.t)}</h3>${m.p?`<p>${esc(m.p)}</p>`:''}${Y.med?listaM():''}`;
  $('y-ch').innerHTML=Y.fin&&Y.med?(Y.acabo?'':chip('sigm','Seguir la partida',1))+(Y.med.peor?.x&&Y.med.peor.k<=Y.ms.length?chip('porq','Tu jugada más floja'):'')+chip('otram','Otra vez')+chip('finm','Terminar',Y.acabo):Y.fin?chip('rev','Revisar la partida',1)+(Y.de?chip('denu','Otra vez desde ahí')+chip('dela','Volver a mi partida'):chip('otra','Jugar otra')):Y.duda?chip('atras','Deshacer',1)+chip('igual','Jugarla igual')+chip('porq','Por qué')+chip('verm','Ver la buena'):[chip('pista',Y.a==='guia'?'Ver la jugada':'Pista'),Y.exp?chip('porq',Y.exp.t):'',Y.med?chip('planm','El plan'):'',chip('ame','¿Qué amenaza?'),Y.ms.length>(Y.med?Y.med.n0+1:1)?chip('atras','Deshacer'):'',Y.med?'':chip('rinde',Y.rend?'Toca otra vez':'Rendirse')].join('');
}
/* al pensar, el tablero va limpio: la última jugada está escrita arriba y al tocarla se marca un momento */
$('y-sub').onclick=()=>{const y=Y;if(!y?.ms.length||tPlay.arr)return;y.verU=1;const u=y.ms.at(-1);tPlay.o.ult=[u.from,u.to];tPlay.pinta();setTimeout(()=>{if(Y!==y)return;y.verU=0;if(y.ch.turn()===y.c&&!y.fin&&!y.duda){tPlay.o.ult=null;tPlay.pinta()}},1400)};
async function sigueY(arr){
  const y=Y,k=++y.k;y.marca=null;y.fle=[];y.duda=null;y.npista=0;ponY();
  const c=y.ch;if(y.med&&(c.game_over()||c.turn()===y.c&&(!faltaM().length||mediasM()>=TOPE_M)))return finM(y,arr);
  if(c.game_over()){y.fin=true;const mt=c.in_checkmate(),g=mt&&c.turn()!==y.c;y.msg={t:mt?(g?'Has ganado por mate':'Te han dado mate'):'Tablas',p:y.de&&g?'Esta vez sí. Así se remata.':'Revísala: los errores pasan a tus ejercicios.'};Sonido.da(g?'fin':'mal');y.res=mt?(c.turn()==='w'?'0-1':'1-0'):'1/2-1/2';cierraY();return pintaY(arr)}
  const f=c.fen();
  if(c.turn()===y.c){y.ev=null;pintaY(arr);const p=y.pev=Motor.busca(f,{depth:15,ms:750,ya:true});const e=await p;if(Y!==y||y.k!==k||!e)return;y.ev=e;
    if(y.a==='guia'&&!y.duda){y.exp={fen:f,a:e,prev:y.ms.at(-1),t:'Por qué'};y.fle=[{u:e.best,c:FL.m}];y.msg={t:`Mejor jugada: ${san(juega(f,[e.best])[0].san)}`,p:frase(porque(f,e,{prev:y.ms.at(-1)}))};if(!tPlay.arr&&!tPlay.sel)pintaY();else tPlay.flechas(y.fle)}
  }else{pintaY(arr);const t0=Date.now(),u=await rival(f,y.n,[...y.ms.map(m=>m.fen).reverse(),y.fen0||INI]);if(Y!==y||y.k!==k)return;await new Promise(r=>setTimeout(r,Math.max(0,650-(Date.now()-t0))));if(Y!==y||y.k!==k)return;
    const m=c.move(uci(u));y.ms.push({...m,fen:c.fen()});y.jug.push(m.san);y.ins=null;if(!y.msg?.dura)y.msg=null;sigueY()}
}
/* rival: una red que juega como la gente de ese nivel; en los dos más altos, o si no carga, el motor. Este elige entre varias jugadas con un margen de error según el nivel */
async function rival(fen,n,fens=[fen]){
  const [,,sig,pr,dep,maia]=NIV[n],L=legales(fen);if(maia){const u=await Maia.juega(...maia,fens.slice(0,8),L.map(m=>m.from+m.to+(m.promotion||'')));if(u)return u}if(Math.random()<pr){const m=L[Math.floor(Math.random()*L.length)];return m.from+m.to+(m.promotion||'')}
  const e=await Motor.busca(fen,{depth:dep,ms:n===5?1200:400,multi:sig?6:1,ya:true});if(!e||!e.best){const m=L[0];return m.from+m.to+(m.promotion||'')}if(!sig)return e.best;
  const s=turno(fen)==='w'?1:-1,g=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.283*Math.random());
  return e.lineas.map(l=>({u:l.best,v:(l.mate!=null?(l.mate>0?1500:-1500):l.cp)*s+g()*sig})).sort((a,b)=>b.v-a.v)[0].u;
}
async function mueveY(u,arr){
  const y=Y,fal=y.med?faltaM():[],f=y.ch.fen(),m=juega(f,[u])[0];if(!m)return;const ver=y.a!=='nada';y.ins=null;y.fle=[];y.marca=null;
  const acepta=()=>{y.ch.move(uci(u));y.ms.push(m);y.jug.push(m.san)};
  const c=new Chess(m.fen);if(!ver||c.game_over()){acepta();y.msg=null;return sigueY(arr)}
  const k=++y.k;y.duda=m;y.msg={t:'Comprobando tu jugada…'};pintaY(arr);$('y-ch').innerHTML='';
  const a=y.ev||await y.pev;const b=a&&a.best===u?a:await Motor.busca(m.fen,{depth:14,ms:550,ya:true});if(Y!==y||y.k!==k)return;y.duda=null;
  if(!a||!b){acepta();y.msg=null;return sigueY()}
  const q=clasUna(Wde(a,y.c),Wde(b,y.c),a.best===u);
  if(q.drop>=10){y.duda=m;const x=motivo({fen:f,mv:m,a,b,prev:y.ms.at(-1)});y.x={a,f};y.exp={fen:f,a,b,mv:m,prev:y.ms.at(-1),t:'Por qué'};y.ins={sq:m.to,cls:q.cls};y.msg={t:q.cls==='grave'?'¡Espera! Error grave':'Cuidado con esta',c:CLS[q.cls].c,p:x.falta?x.que+' '+x.pista:x.que};if(b.pv&&!x.falta)y.fle=[{u:b.best,c:FL.r}];Sonido.da('mal');return pintaY()}
  acepta();y.exp={fen:f,a,b,mv:m,prev:y.ms.at(-2),t:'Tu última jugada'};y.ins={sq:m.to,cls:q.cls};y.msg={t:{best:'La mejor jugada',ok:'Buena jugada',imp:'Se puede mejorar'}[q.cls],c:CLS[q.cls].c,p:q.cls==='best'?frase(porque(f,a,{prev:y.ms.at(-2)})):q.cls==='imp'?`Era mejor ${conPq(san(juega(f,[a.best])[0].san),porque(f,a,{prev:y.ms.at(-2)}))}.`:''};const g=y.msg,s=y.ins;if(y.med){if(q.drop>=5&&q.drop>(y.med.peor?.drop||0))y.med.peor={drop:q.drop,k:y.ms.length,x:y.exp,t:`${san(m.san)}: era mejor ${conPq(san(juega(f,[a.best])[0].san),porque(f,a,{prev:y.ms.at(-2)}))}.`};const h=faltaM(),l=fal.find(z=>!h.includes(z));if(l)g.t=`Objetivo cumplido: ${l[0][0].toLowerCase()+l[0].slice(1)}`,g.c='var(--bien)',g.dura=1,Sonido.da('bien')}await sigueY2(y,g,s);
}
async function sigueY2(y,g,s){y.msg=g;y.ins=s;pintaY();return sigueY()}
$('y-ch').onclick=async e=>{const c=e.target.closest('button')?.dataset.c;if(!c||!Y)return;const y=Y;
  if(c==='porq'){const x=y.fin?y.med?.peor?.x:y.exp;return x&&porDlg(x,x.mv?`${san(x.mv.san)}, a fondo`:'Por qué')}
  if(c==='atras'){y.exp=null;if(y.duda){y.duda=null}else{do{y.ch.undo();y.ms.pop();y.jug.pop()}while(y.ms.length&&y.ch.turn()!==y.c)}y.ins=null;y.msg=null;return sigueY()}
  if(c==='igual'){const m=y.duda;y.ch.move(m.san);y.ms.push(m);y.jug.push(m.san);y.msg=null;if(y.exp)y.exp.t='Tu última jugada';return sigueY()}
  if(c==='verm'){const B=juega(y.x.f,y.x.a.pv)[0];y.duda=null;y.ins=null;y.k++;y.ev=y.x.a;y.fle=[{u:y.x.a.best,c:FL.m}];y.msg={t:`Mejor: ${san(B.san)}`,p:frase(porque(y.x.f,y.x.a,{prev:y.ms.at(-1)}))};return pintaY()}
  if(c==='pista'){const f=y.ch.fen();if(y.ch.turn()!==y.c)return;const e0=y.ev||await y.pev,pm=y.med&&e0?await pistaM(y,f):null,a=pm?.ev||e0;if(Y!==y||!a||y.ch.fen()!==f)return;y.npista++;if(y.npista===1&&y.a!=='guia'){y.marca=[a.best.slice(0,2)];y.msg={t:'Pista',p:`${pm?.o?`Para «${pm.o[0].toLowerCase()+pm.o.slice(1)}», mueve`:'Mueve'} la pieza marcada. Toca «Pista» otra vez para ver la jugada.`}}else{if(y.med&&y.npista===2)y.med.pis=(y.med.pis||0)+1;y.exp={fen:f,a,prev:y.ms.at(-1),t:'Por qué'};y.fle=[{u:a.best,c:FL.m}];y.msg={t:`${pm?.o?'Para tu plan':'Mejor jugada'}: ${san(juega(f,[a.best])[0].san)}`,p:frase(porque(f,a,{prev:y.ms.at(-1)}))}}return pintaY()}
  if(c==='ame'){const f=y.ch.fen();if(y.ch.turn()!==y.c)return;const r=await amenaza(f,y.c);if(Y!==y||y.ch.fen()!==f)return;y.fle=r.u?[{u:r.u,c:FL.r}]:[];y.msg={t:'Lo que busca el rival',p:r.t};return pintaY()}
  if(c==='planm'){y.msg={t:y.med.t,p:y.med.p};return pintaY()}if(c==='finm'){const v=y.med.vuelve;Y=null;return v()}if(c==='otram')return empiezaM(y.med.cu,y.med.x,y.med.vuelve);if(c==='sigm'){y.med=null;y.fin=false;y.msg=null;$('y-tit').textContent=nomR(y.n);return sigueY()}
  if(c==='rinde'){if(!y.rend){y.rend=1;setTimeout(()=>{y.rend=0;if(Y===y&&!y.fin&&vista==='play')pintaY()},3000);return pintaY()}y.k++;y.fin=true;y.duda=null;y.res=y.c==='w'?'0-1':'1-0';y.msg={t:'Te has rendido',p:'Revísala para ver dónde se torció.'};cierraY();return pintaY()}
  if(c==='rev'&&y.pid){Y=null;return abre(y.pid)}if(c==='otra'){Y=null;ve('jugar')}if(c==='denu')desde(y.fen0,y.c,y.de);if(c==='dela'){Y=null;abre(y.de.pid,y.de.ply)}};
/* planes de medio juego (medio.js): doce jugadas tuyas desde el final de una línea, con tres objetivos */
const TOPE_M=12,medK=x=>x[0]&&'m'+hash(x[0]+' '+x[1]),nMed=(o,x)=>Math.min(2,o[medK(x)]||0),medL=(c,x)=>c.l.find(l=>l.n===x[0]);
const fensM=()=>[Y.med.f0,...Y.ms.slice(Y.med.n0).map(m=>m.fen)],faltaM=()=>{const F=fensM();return Y.med.g.filter(g=>!metaOk(g[1],F,Y.c))},mediasM=()=>Y.ms.slice(Y.med.n0).filter(m=>m.color===Y.c).length;
const listaM=()=>{const h=faltaM();return `<ul class="metas">${Y.med.g.map(g=>`<li${h.includes(g)?'':' class="ya"'}>${esc(g[0])}</li>`).join('')}</ul>`};
/* pista con el plan en la cabeza: entre las jugadas casi tan buenas como la mejor, la que cumple un objetivo o lo deja a una jugada */
async function pistaM(y,f){if(y.med.pi?.f===f)return y.med.pi;const h=faltaM(),F=fensM(),e=await Motor.busca(f,{depth:12,ms:700,multi:12,ya:true});if(!e?.lineas?.length||Y!==y)return null;const w=l=>Wde(l,y.c),L=e.lineas.filter(l=>l.best).sort((a,b)=>w(b)-w(a)),R=[];
  for(const l of L.filter(l=>w(L[0])-w(l)<6)){const m=juega(f,[l.best])[0];if(!m)continue;const A=[...F,m.fen];let o=h.find(g=>metaOk(g[1],A,y.c)),s=o?10:0;if(!o&&!jaque(m.fen)){for(const q of legales(flipT(m.fen))){const z=juega(flipT(m.fen),[q.from+q.to+(q.promotion||'')])[0];o=z&&h.find(g=>metaOk(g[1],[...A,z.fen],y.c));if(o)break}if(o)s=5}R.push({s:s-(w(L[0])-w(l))/10,o:o?.[0],l})}
  const b=R.sort((a,b)=>b.s-a.s)[0];return y.med.pi={f,ev:b?.o?b.l:null,o:b?.o}}
function empiezaM(cu,x,vuelve){const l=medL(cu,x),f0=finL(l);empieza({jug:[...l.j],c:cu.c,n:Math.min(3,cfg().n),a:'aviso',med:{cu,x,vuelve,t:x[1],p:x[2],g:x[3],f0,n0:l.j.length}});
  const y=Y;y.msg={t:x[1],p:x[2],dura:1};pintaY(true);y.med.ev0=Motor.estado==='listo'?Motor.busca(f0,{depth:14,ms:500,ya:true}):Promise.resolve(null)}
async function finM(y,arr){const M=y.med,k=y.k,g=y.ch;y.fin=true;y.acabo=g.game_over();y.msg={t:'Mirando cómo has quedado…'};pintaY(arr);$('y-ch').innerHTML='';
  const a=await M.ev0,b=y.acabo?{term:g.in_checkmate()?(g.turn()==='w'?0:100):50}:Motor.estado==='listo'?await Motor.busca(g.fen(),{depth:15,ms:700,ya:true}):null;if(Y!==y||y.k!==k)return;
  const n=3-faltaM().length,w0=a?Wde(a,y.c):50,w1=b?Wde(b,y.c):50,mal=w1<w0-12&&w1<65,mate=y.acabo&&g.in_checkmate()&&w1>50,ok=mate||n>=2&&!mal,nota=w=>w>=85?'ganada':w>=65?'mejor':w>40?'igualada':w>20?'peor':'perdida';
  const o={...apD(M.cu)},h=Plan.iso(new Date()),q=medK(M.x);const sola=(M.pis||0)<=2;if(ok&&sola&&o['d'+q]!==h){o[q]=nMed(o,M.x)+1;o['d'+q]=h}o.mh=h;guarda('ajustes',o);cuenta_('ape');Sonido.da(ok?'fin':'mal');
  y.msg={t:mate?'Has ganado por mate':ok?'Plan cumplido':n<2?'El plan se ha quedado a medias':'Objetivos sí, pero a un precio',c:ok?'var(--bien)':'var(--grave)',p:`${n} de 3 objetivos. Empezaste con una posición ${nota(w0)} y acabas con una ${nota(w1)}.${M.peor&&M.peor.k<=y.ms.length?` Tu jugada más floja, ${M.peor.t}`:''}${ok&&!sola?' Con más de dos jugadas chivadas no cuenta: repítelo por tu cuenta.':ok?nMed(o,M.x)<2?' Repítelo otro día: el rival jugará distinto.':' Este ya lo tienes.':' Inténtalo otra vez.'}`};pintaY()}
function cierraY(){ponY();if(!Y.jug.length)return ve('jugar');if(Y.de){const k=claveR(Y.de),r=Y.res==='1/2-1/2'?1:(Y.res==='1-0')===(Y.c==='w')?2:0,o=D.ajustes.rem||{id:'rem'};if(!(o[k]>=r))guarda('ajustes',{...o,[k]:r})}const yo=aj().usuario||'Yo',r=nomR(Y.n),h=new Date(),f=h.getFullYear()+'.'+String(h.getMonth()+1).padStart(2,'0')+'.'+String(h.getDate()).padStart(2,'0');
  Y.pid=nueva({h:{White:Y.c==='w'?yo:r,Black:Y.c==='w'?r:yo,Result:Y.res,Date:f},fen0:Y.fen0?new Chess(Y.fen0).fen():INI,jug:Y.jug},{yo:Y.c,de:Y.de}).id}

/* ---------- entrenar ---------- */
let S=null;const tSol=new Tablero($('t-sol'),(u,a)=>intenta(u,a));
/* todo lo que se aprende: tus aperturas, los temas y tus errores. Las listas completas se abren aparte (v-mas) */
let MEJ=null;const cargaMEJ=()=>Plan.carga().then(M=>{MEJ=M;delete pint_.aprender;if(vista==='aprender'||vista==='hoy')pinta();if(vista==='mas')pintaMas()}).catch(()=>{});
/* los temas de notación no tienen posición propia: llevan una jugada escrita */
const LETRA=['e4','Cf3','Txd5','O-O','Nf3','e4 e5'];
const ejE=e=>MEJ?.[e.id]?.[0],colE=e=>KC[(TEMARIO.indexOf(e.tema)+3)%5];
const fotoE=(e,o)=>{const x=ejE(e)||(e.ame||e.pen?MEJ?.defiende?.[1]:null);if(x)return mini(x.fen,{g:x.col==='b',c:colE(e),a:e.ame||e.pen?'':x.pv[0],...o});if(e.not){const [l,d]=COLP.mesa;return `<i class="mini letra" data-ok="1" style="background:repeating-conic-gradient(${d} 0 25%,${l} 0 50%) 0 0/50% 50%"><b>${LETRA[ETAPAS.filter(x=>x.not).indexOf(e)%6]}</b></i>`}if(e.cu){const l=cursoE(e).l[0];return miniL(l,0,{c:colE(e),...o})}return mini(e.jue?.[0]?.[1]||INI,{c:colE(e),...o})};
const estE=e=>{const a=avance(e);return a>=1?'Dominado':a?`Sabes un ${Math.max(1,Math.floor(a*100))} %`:'Nuevo'},cubE=e=>`<button class="cub" data-e="${e.id}">${fotoE(e,{n:5})}<b>${esc(e.n)}</b>${estE(e)}</button>`;
const cubA=(c,i)=>{const z=antesL(c.l[0]);return `<button class="cub" data-cu="${c.id}">${mini(z.f,{g:z.g,a:z.a,c:KC[i%5]})}<b>${esc(c.n)}</b>${estC(c)}</button>`};
/* lo primero que toca: un repaso o el paso a medias de la apertura que tocaste la última vez */
function primeroA(){const u=c=>Math.max(0,...c.l.map(l=>D.lineas[l.id]?.t||0),apD(c).t||0),X=miRep().sort((a,b)=>u(b)-u(a)).map(c=>({c,p:pasoCurso(c)}));return X.find(x=>x.p[0]==='rep'||x.p[0]==='ver')||X[0]||null}
function pintaApr(){const R=miRep(),f=focoHoy(),n=toca().length,c=toca()[0]||cartas()[0];
  pon_($('a-sig'),`<button class="port" data-er aria-hidden="true" tabindex="-1">${mini(c?c.fen:INI,{g:c?.col==='b'})}</button><div class="pcab"><h1>${c?n?'Tus errores':'Por hoy, nada más':'Aún no hay ejercicios'}</h1><p>${c?n?`${n===1?'Uno toca':n+' tocan'} hoy. Salen de tus partidas.`:'Ningún error toca hoy. Puedes repasarlos igualmente.':'Salen solos de tus errores al revisar una partida.'}</p>${c?`<button class="pri gran" data-er>${n?`Repasar ${Math.min(n,TANDA)}`:'Repasar igualmente'}</button>`:''}</div>`);$('a-tms').textContent=`${ETAPAS.filter(domina).length} de ${ETAPAS.length} dominados`;
  const Q=c=>c.c==='w'?'Con blancas':c.id===aj().rep?.d?'Contra 1.d4':'Contra 1.e4';
  $('a-apt').hidden=false;$('a-apt').lastElementChild.textContent=R.length?'Cambiar':'Elegir';pon_($('a-ape'),R.map((c,i)=>{const n=tocanL(c).length;return `<button class="aper" data-cu="${c.id}">${miniL(c.l[0],0,{c:KC[i%5]})}<span><small>${Q(c)}</small><b>${esc(c.n)}</b><i class="prg"><i style="width:${Math.round(prC(c)*100)}%"></i></i><small>${estC(c)}${n?`. ${n} por repasar`:''}</small></span></button>`}).join(''));
  const au=!elegida()&&f===focoAuto()&&vivas().some(d=>d.lista&&d.fallos);pon_($('a-foc'),`${fotoE(f,{n:5})}<span><b>${esc(f.n)}</b>${au?'Por lo que fallas en tus últimas partidas':esc(f.tema.n)}</span>`);$('a-foc').dataset.e=f.id;
  pon_($('a-err'),`${c?mini(c.fen,{g:c.col==='b',n:5,c:'ocre'}):mini(INI,{c:'ocre',n:5})}<span><b>Errores por tipo</b>${c?'Elige cuáles repasar':'Salen solos al revisar partidas'}</span>`)}
const TANDA=10;
$('v-aprender').onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=b.dataset,vu=()=>ve('aprender');if(x.mas)return abreMas(x.mas);if(x.r)return eligeRep();if(x.cu)return abreCurso(curso(x.cu),vu);if(x.e)return abreEt(ETAPAS.find(z=>z.id===x.e),vu);if('er' in x){const t=toca();return entrena((t.length?t:cartas().sort((a,b)=>a.prox-b.prox)).slice(0,TANDA),vu)}};
let masK='',masP={};
function abreMas(k){masK=k;ve('mas');pintaMas();scrollTo(0,masP[k]||0)}
function pintaMas(){const k=masK;$('x-tit').textContent={temas:'Todos los temas',aperturas:'Aperturas',errores:'Tus errores'}[k];const C=cartas(),n=toca().length;let h='',s='';
  if(k==='temas'){s=`${ETAPAS.filter(domina).length} de ${ETAPAS.length} dominados`;h=TEMARIO.map(t=>`<h2 class="gr">${esc(t.n)}<span>${t.l.filter(domina).length} de ${t.l.length}</span></h2><div class="rej tres">${t.l.map(cubE).join('')}</div>`).join('')}
  if(k==='aperturas'){h=['w','b'].map(c=>`<h2 class="gr">Con ${COLN(c)}</h2><div class="rej">${CURSOS.filter(x=>x.c===c).map(cubA).join('')}</div>`).join('')+miasH()}
  if(k==='errores'){const dom=C.filter(c=>c.caja>=4).length,t={};C.forEach(c=>(t[c.tema]=t[c.tema]||[]).push(c));s=C.length?`${C.length===1?'1 posición':C.length+' posiciones'}, ${dom} ya ${dom===1?'dominada':'dominadas'}`:'';
    h=C.length?`<button class="pri gran" data-go="1">${n?`Repasar ${Math.min(n,TANDA)}`:'Repasar igualmente'}</button><p class="mu pq" style="margin-top:10px">Las que fallas vuelven pronto; las que aciertas, cada vez más tarde.</p><h2 class="gr">Por tipo<span>aprendidas</span></h2><div class="rej tres">${Object.entries(t).sort((a,b)=>b[1].length-a[1].length).map(([k,L],i)=>`<button class="cub" data-t="${esc(k)}">${mini(L[0].fen,{g:L[0].col==='b',c:KC[i%5],n:5})}<b>${esc(k)}</b>${L.filter(c=>c.caja>=2).length} de ${L.length}</button>`).join('')}</div>`:'<p class="mu">Aún no hay ejercicios. Salen solos de tus errores al revisar una partida.</p>'}
  $('x-sub').textContent=s;pon_($('x-c'),h)}
$('x-c').onclick=e=>{const b=e.target.closest('button'),x=b?.dataset;if(!x)return;const k=masK,vu=()=>abreMas(k);masP[k]=scrollY;if(x.e)return abreEt(ETAPAS.find(z=>z.id===x.e),vu);if(x.cu)return abreCurso(curso(x.cu),vu);
  if(x.t)return entrena(cartas().filter(c=>c.tema===x.t).sort((a,b)=>a.prox-b.prox).slice(0,12),vu);if(x.go){const t=toca();entrena((t.length?t:cartas().sort((a,b)=>a.prox-b.prox)).slice(0,TANDA),vu)}};
function entrena(L,vuelve){S={L:[...L],i:0,bien:0,tot:L.length,vuelve};ve('sol');carga()}
function carga(){const c=S.L[S.i];Object.assign(S,{c,njug:0,pistas:0,ultR:null,fen:c.fen,ult:c.ult,paso:0,fallos:0,npista:0,fin:false,marca:null,fle:[],ins:null,oc:false,msg:null,hecho:false,det:'',k:(S.k||0)+1,pv:c.pv});
  const ms=juega(c.fen,c.pv,3);S.pasos=c.pasos?c.pasos:c.mate?Math.min(3,c.mate):ms[2]&&(ms[2].captured||ms[2].san.includes('+'))?2:1;pintaS()}
/* qué se pide: si hay mate corto se dice siempre, porque otra jugada ganadora no vale; si no, la idea del curso, salvo en los mezclados */
const corto=c=>c.mate>0&&c.mate<4,pideS=c=>corto(c)?c.mate===1?'Da mate en una jugada.':`Hay mate en ${c.mate}. Busca la primera jugada.`:!c.ocu&&ETAPAS.find(e=>e.id===c.cu)?.pide||'Busca la mejor jugada.';
function pintaS(arr){
  const c=S.c;$('s-tit').textContent=c.jue?c.n:`Ejercicio ${Math.min(S.i+1,S.L.length)} de ${S.L.length}`;const d=D.partidas[c.pid];$('s-sub').textContent=c.jue?META_[c.jue][0]:d&&!d.borrada?`De tu partida ${c.col==='w'?'contra '+d.ne:'contra '+d.bl}`:c.ocu?'Mezclado: encuentra tú la idea':c.cu||!c.pid?c.tema:'';
  tSol.pon({fen:S.fen,gir:c.col==='b',ult:S.ult,marca:S.marca,fle:S.fle,ins:S.ins,mover:S.fin||S.oc?'':c.col,quieto:arr});
  const m=S.msg||{t:`Juegan ${c.col==='w'?'blancas':'negras'}`,p:c.jue?META_[c.jue].join('. ').replace('..','.'):c.jugo?`En la partida jugaste ${san(c.jugo)}. ${corto(c)?pideS(c):'Busca algo mejor.'}`:pideS(c)};
  $('s-co').innerHTML=`<h3 style="--c:${m.c||'inherit'};color:var(--c)">${esc(m.t)}</h3>${S.det&&S.fin?m.q?`<p class="mu">${esc(m.q)}</p>`:'':`${m.p?`<p>${esc(m.p)}</p>`:''}${m.p2?`<p>${esc(m.p2)}</p>`:''}${m.q?`<p class="mu">${esc(m.q)}</p>`:''}`}${S.fin?S.det||'':''}`;
  $('s-ch').innerHTML=S.fin?chip('sig',S.i<S.L.length-1?'Siguiente':'Terminar',1)+(c.jue?chip('rej','Jugarlo otra vez'):chip('lin','Repetir la línea'))+(d&&!d.borrada?chip('par','Ver en la partida'):''):chip('pista','Pista')+chip('sol','Ver solución');
}
/* la explicación al acabar. En los ejercicios de tus partidas el texto guardado junta la buena y lo que pasó con la que jugaste: aquí se separan.
   Si la línea se corta con piezas por capturar se dice, para que no parezca que se te ha olvidado */
function explS(c,t,bueno){const L=juega(c.fen,c.pv,7),i=c.jugo?c.texto.search(/\. (?=[A-ZÁÉÍÓÚÑ])/):-1,x=/^Mejor era ([^:]+): /.exec(c.texto),o={t,p:c.texto,q:`Línea del motor: ${numera(c.fen,L)}`};
  if(x){const a=c.texto.slice(x[0].length,i>0?i+1:undefined);o.p=bueno?cap(a):`Mejor aún era ${x[1]}: ${a}`;if(i>0)o.p2=`En la partida jugaste ${san(c.jugo)}. ${c.texto.slice(i+2)}`}
  const f=L.at(-1)?.fen;if(f&&!new Chess(f).game_over()){const V=new Map();for(const h of colgadas(f,c.col))if(h.v>=2&&!V.has(h.sq))V.set(h.sq,de_(h.t,h.sq));const H=[...V.values()].slice(0,3);if(H.length)o.q+=`. Ahí se corta, pero ${turno(f)===c.col?'puedes capturar':'amenazas capturar'} ${H.length>1?H.slice(0,-1).join(', ')+' y '+H.at(-1):H[0]}.`}
  return o}
/* el porqué completo al acabar un ejercicio: la buena y, si salió de una partida, lo que jugaste */
function detS(){const s=S,c=s.c;if(c.jue||Motor.estado!=='listo')return;const g=c.pid&&D.partidas[c.pid]&&!D.partidas[c.pid].borrada?G_(c.pid):null,i=c.ply-1,ok=g?.mv[i]?.fb===c.fen,mv=c.jugo?juega_(c.fen,c.jugo):null,x={fen:c.fen,u:c.pv[0],mia:true,mv:mv&&detU(mv)!==c.pv[0]?mv:null,prev:ok?g.mv[i-1]:null};
  if(ok&&g.pos[i].ev?.pv?.[0]===c.pv[0]){x.a=g.pos[i].ev;if(x.mv&&g.pos[i+1].ev)x.b=g.pos[i+1].ev}
  const k=detK(x);s.det=detH(detC.get(k))||detE;aFondo(x).then(r=>{if(S!==s||s.c.id!==c.id||!s.fin)return;s.det=detH(r);pintaS()})}
async function intenta(u,arr){
  if(S.c.jue)return intentaJ(u,arr);const f=S.fen,k=S.k,c=S.c,m=juega(f,[u])[0];if(!m)return;const bueno=S.pv[0]===u||m.san.includes('#');S.marca=null;S.fle=[];S.ult=[m.from,m.to];S.fen=m.fen;S.oc=true;
  let vale=bueno,e=null;if(!bueno){S.msg={t:'Comprobando…'};pintaS(arr);e=await Motor.busca(m.fen,{depth:15,ms:700,ya:true});if(!S||S.k!==k)return;vale=e&&c.bw-Wde(e,c.col)<4&&!(corto(c)&&!(e.mate!=null&&(e.mate>0)===(c.col==='w')&&Math.abs(e.mate)<c.mate-S.paso))}
  if(vale){S.ins={sq:m.to,cls:'best'};S.paso++;
    const r=bueno&&!m.san.includes('#')&&S.paso<S.pasos?juega(m.fen,S.pv.slice(1),2):[];
    if(r.length===2){S.msg={t:'Bien. ¿Y ahora?',c:'var(--bien)',p:`El rival responde ${san(r[0].san)}.`};pintaS(arr);await new Promise(x=>setTimeout(x,700));if(!S||S.k!==k)return;S.pv=S.pv.slice(2);S.fen=r[0].fen;S.ult=[r[0].from,r[0].to];S.ins=null;S.oc=false;return pintaS()}
    S.fin=true;Sonido.da('bien');nota(!S.fallos&&S.npista<2);S.msg={...explS(c,bueno?'¡Eso es!':'También vale',bueno),c:'var(--bien)'};detS();return pintaS(arr)}
  /* ganar sin dar mate no es un fallo: se avisa y se vuelve a intentar */
  if(corto(c)&&e&&c.bw-Wde(e,c.col)<4){S.ins=null;S.msg={t:'Así también ganas',p:`Pero ${c.mate-S.paso>1?`hay mate en ${c.mate-S.paso}`:'hay mate en una'}. No cuenta como fallo: búscalo.`};pintaS(arr);setTimeout(()=>{if(!S||S.k!==k||S.fin)return;S.fen=f;S.ult=S.paso?S.ult:c.ult;S.oc=false;pintaS()},1900);return}
  Sonido.da('mal');S.fallos++;S.ins={sq:m.to,cls:'grave'};S.fle=e?.best?[{u:e.best,c:FL.r}]:[];S.msg={t:`${san(m.san)} no es`,c:'var(--grave)',p:e?.pv?.length?`El rival contesta ${numera(m.fen,juega(m.fen,e.pv,3))}.`:'',q:S.fallos>1?c.pista:''};pintaS(arr);
  setTimeout(()=>{if(!S||S.k!==k||S.fin)return;S.fen=f;S.ult=S.paso?S.ult:c.ult;S.ins=null;S.fle=[];S.oc=false;pintaS()},1900);
}
function nota(ok){if(S.hecho)return;S.hecho=true;if(S.c.cu){if(ok)S.bien++;return notaCurso(S.c,ok)}const c={...S.c};if(ok){S.bien++;c.ok++;c.caja=Math.min(6,c.caja+1)}else{c.mal++;c.caja=0;if(S.L.filter(x=>x.id===c.id).length<2&&!S.vuelve)S.L.push(c)}
  c.prox=ok?Date.now()+INTER[c.caja]*DIA:Date.now();S.L[S.i]=S.c=c;guarda('cartas',c);cuenta_('rep')}
$('s-ch').onclick=e=>{const b=e.target.closest('button')?.dataset.c;if(!b||!S)return;const c=S.c;if(c.jue&&(b==='pista'||b==='sol'))return pistaJ(b==='sol');if(b==='rej')return carga();
  if(b==='pista'&&!S.oc){S.npista++;S.msg={t:'Pista',p:S.npista===1?c.pista:'Mueve la pieza marcada.'};if(S.npista>1)S.marca=[S.pv[0].slice(0,2)];pintaS()}
  if(b==='sol'){S.fallos++;S.fin=true;S.k++;nota(false);S.msg=explS(c,`Era ${san(juega(c.fen,c.pv)[0].san)}`,true);detS();anima()}
  if(b==='lin')anima();if(b==='par')abre(c.pid,c.ply);
  if(b==='sig'){if(S.i<S.L.length-1){S.i++;carga()}else{const {bien,tot,vuelve}=S;S=null;if(vuelve)return vuelve({bien,tot});ve('aprender');aviso(`Repaso terminado: ${bien} de ${tot} a la primera.`)}}};
function anima(){const s=S,k=++s.k,ms=juega(s.c.fen,s.c.pv,7);let i=0;s.fen=s.c.fen;s.ult=null;s.ins=null;s.fle=[];pintaS();const t=()=>{if(S!==s||s.k!==k||i>=ms.length)return;const m=ms[i++];s.fen=m.fen;s.ult=[m.from,m.to];pintaS();setTimeout(t,850)};setTimeout(t,500)}

/* ---------- sesión de hoy y cursos (contenidos y reglas en plan.js) ---------- */
const dias=()=>Object.values(D.ajustes).filter(d=>d.id.startsWith('dia-'));
const etD=e=>D.ajustes['et-'+e.id]||{id:'et-'+e.id};
const cursoE=e=>e.rep&&curso(aj().rep?.[e.rep])||curso(e.cu);
const lote=e=>{const o=etD(e);let ok=0,n=0;for(const k in o)if(/^e\d+$/.test(k)){n++;ok+=o[k]}return {ok,n}};
/* cuánto llevas de una etapa, de 0 a 1 */
/* Saber algo es que salga bien muchas veces, en días distintos y sin que sea fácil. o.u = últimas 20 (la más nueva delante), o.d = días en que se practicó */
const NEC_T=17,DIF=.5,ult_=o=>o.u??Object.keys(o).filter(k=>/^e\d+$/.test(k)).map(k=>o[k]).slice(-20).reverse().join(''),bien_=o=>[...ult_(o)].filter(x=>x==='1').length;
const nDias=o=>Math.min(3,o.d?.length||(Object.keys(o).some(k=>/^(e\d+|u|s)$/.test(k))?1:0)),conDia=o=>({...o,d:[...new Set([...(o.d||[]),Plan.iso(new Date())])].slice(-6)});
const nJue=(o,i)=>Math.min(3,o['j'+i]||0);
function avance(e){if(e.cu)return avCurso(cursoE(e)).t;const o=etD(e),dd=nDias(o)/3;if(e.not)return Notacion.avance(o)*(.25+.75*dd);if(e.ame)return Math.min(1,bienA(o)/NEC_A)*(.25+.75*dd);if(o.ex)return 1;const p=[];if(e.pi)p.push((.65*Math.min(1,bien_(o)/NEC_T)+(lote(e).n?.35*Math.min(1,(o.p??0)/DIF):0))*(.25+.75*dd));if(e.jue)p.push(e.jue.reduce((s,_,i)=>s+nJue(o,i)/3,0)/e.jue.length);return p.reduce((a,b)=>a+b,0)/p.length}
const domina=e=>avance(e)>=.999;
let focoMemo=null;
function focoAuto(){const L=vivas().filter(d=>d.lista&&d.yo&&d.fallos).slice(0,20),k=L.map(d=>d.id+d.t).join()+ETAPAS.filter(domina).length;if(focoMemo?.k===k)return focoMemo.e;
  const er=[];for(const d of L){const s0=d.fen0?turno(d.fen0):'w';for(const [i,cl,t] of d.fallos)if((i%2===0)===(s0===d.yo)&&cl!=='imp')er.push([t,cl==='grave'?2:1])}const e=Plan.foco(er,domina);focoMemo={k,e};return e}
const elegida=()=>{const e=ETAPAS.find(e=>e.id===aj().foco);return e&&!domina(e)?e:null};
const inicioHoy=()=>{const h=new Date();return new Date(h.getFullYear(),h.getMonth(),h.getDate()).getTime()};
const jugadaHoy=()=>vivas().some(d=>d.yo&&!d.de&&d.alta>=inicioHoy());
const conErr=d=>{const s0=d.fen0?turno(d.fen0):'w';return (d.fallos||[]).filter(([i,cl])=>cl!=='imp'&&(i%2===0)===(s0===d.yo)).length};
/* la partida que conviene revisar: la más reciente que no has mirado */
const sinVer=()=>vivas().slice(0,40).find(d=>d.yo&&!D.ajustes.vistas?.[d.id]&&(!d.lista||conErr(d)));
/* el día se calcula igual en todos los dispositivos y solo se guarda al empezar o al cambiarlo */
function dia(){const id='dia-'+Plan.iso(new Date()),g=D.ajustes[id];if(g?.ts)return g;const min=aj().min||30;
  return {...g,id,min,fo:(elegida()||focoAuto()).id,ts:Plan.propon(min,opc())}}
/* con 30 minutos se alternan los días de curso y los de partida */
const opc=()=>{const h='dia-'+Plan.iso(new Date()),u=dias().filter(d=>d.fin&&d.id<h).sort((a,b)=>a.id<b.id?1:-1)[0];return {toca:toca().length,lin:tocaL().length,ape:apeHoy()?1:0,sinVer:!!sinVer(),par:!!u&&!u.ts?.some(t=>t[0]==='par')}};
const focoHoy=()=>{const e=ETAPAS.find(e=>e.id===dia().fo);return e&&!domina(e)?e:elegida()||focoAuto()};
const hecho=(d,k)=>k==='par'&&jugadaHoy()?1:d['h_'+k]||0;
const falta_=d=>d.ts.filter(([k,n])=>hecho(d,k)<n);
function guardaDia(d){const antes=d.fin;if(!d.fin&&d.ts.length&&!falta_(d).length)d.fin=Date.now();guarda('ajustes',d);
  if(d.fin&&!antes){Sonido.da('fin');const r=Plan.racha(dias());aviso(`¡Sesión de hoy hecha! ${r.n===1?'Empieza tu racha.':`Racha de ${r.n} días${r.n>=r.mejor&&r.n>2?', tu récord':''}.`}`)}cuentaFondo()}
function cuenta_(k,n=1){const d={...dia()},h=new Date();if(d.ini==null)d.ini=h.getHours()*60+h.getMinutes();d['h_'+k]=(d['h_'+k]||0)+n;guardaDia(d)}
/* una partida jugada fuera también acaba la sesión */
function miraDia(){const d=dia();if(!d.fin&&D.ajustes[d.id]&&d.ts.length&&!falta_(d).length)guardaDia({...d})}
const nEj=n=>n===1?'1 ejercicio':n+' ejercicios';
const TAREA={ape:{t:()=>{const x=apeHoy();return x?x.c.n:'Tus aperturas'},p:()=>{const x=apeHoy();return x?x.p[1]+'.':'Ya las tienes.'}},lin:{t:n=>n===1?'Repasar 1 paso de apertura':`Repasar ${n} pasos de apertura`,p:()=>'De memoria, justo cuando empezarías a olvidarlas.'},rep:{t:n=>`Repasar ${nEj(n)}`,p:()=>'Los que tocan hoy, casi todos de tus errores.'},eta:{t:()=>focoHoy().n,p:n=>`${focoHoy().tema.n}: ${nEj(n)}.`},par:{t:()=>'Jugar una partida',p:()=>'Mejor de 10 o 15 minutos. En cada jugada: qué amenaza, qué dejo suelto, qué puedo comer.'},rev:{t:()=>'Revisar una partida',p:()=>{const d=sinVer();return d?`${d.yo==='w'?d.ne:d.bl}: recorre tus errores con «Siguiente error».`:'La que acabes de jugar.'}}};
const resumenDia=d=>falta_(d).map(([k,n])=>k==='rep'?nEj(n-hecho(d,k)):k==='lin'?'repasar líneas':k==='ape'?'tu apertura':k==='eta'?`curso de ${focoHoy().n.toLowerCase()}`:k==='par'?'una partida':'revisar una partida').reduce((a,x,i,L)=>a+(i?i===L.length-1?' y ':', ':'')+x,'');
const alHoy=()=>ve('hoy');
function haz(k){const d=dia(),n=(d.ts.find(t=>t[0]===k)?.[1]||5)-hecho(d,k);
  if(k==='lin'){const L=tocaL().slice(0,Math.max(1,n));if(L.length)return linEmp(L[0],'examen',L.slice(1),alHoy);cuenta_('lin',Math.max(1,n));return pinta()}
  if(k==='ape'){const x=apeHoy();if(x)return hazAp(x.c,x.p[0],alHoy);cuenta_('ape');return pinta()}
  if(k==='rep'){const L=toca().slice(0,Math.max(1,n));if(L.length)return entrena(L,alHoy);cuenta_('rep',Math.max(1,n));return pinta()}
  if(k==='eta'){const e=focoHoy();return (e.pi||e.not||e.ame)&&etD(e).vista?practica(e,Math.max(1,n),alHoy):abreEt(e,alHoy)}
  if(k==='par'){$('d-jug').showModal();return}
  const p=sinVer();if(p)return abre(p.id);aviso('No queda ninguna partida por mirar. Juega una y vuelve.')}
/* título, detalle y tablero de cada parte de la sesión. En los ejercicios no se pone flecha: sería la solución */
const CARTEL={ape:()=>{const x=apeHoy();if(!x)return {t:'Tus aperturas',p:'Ya las tienes',f:INI};const l=x.p[0]==='ver'&&nuevaL(x.c)||x.c.l[0],z=antesL(l);return {t:x.c.n,p:x.p[1],...z}},
  lin:n=>{const l=tocaL()[0];return {t:n===1?'Repaso de aperturas':'Repaso de aperturas',p:l?n===1?`De ${l.cu}`:`${n}, de tus aperturas`:'De tus aperturas',...iniL(l)}},
  rep:n=>{const c=toca()[0];return {t:nEj(n),p:'Sacados de tus errores',f:c?.fen||INI,g:c?.col==='b'}},
  eta:n=>{const e=focoHoy(),x=ejE(e);return {t:e.n,p:`${nEj(n)} de ${e.tema.n.toLowerCase()}`,f:x?.fen||e.jue?.[0]?.[1]||INI,g:x?.col==='b',a:x&&!e.ame&&!e.pen?x.pv[0]:''}},
  par:()=>({t:'Una partida',p:'De 10 o 15 minutos',f:INI}),
  rev:()=>{const d=sinVer();return d?{t:rival_(d),p:'Partida por revisar',f:finD(d),g:d.yo==='b'}:{t:'Revisar una partida',p:'La próxima que juegues',f:INI}}};
const HECHO={ape:'Apertura',lin:"Repaso",rep:'Ejercicios',eta:'Tema',par:'Partida',rev:'Revisión'};
function pintaHoy(){const d=dia(),con=vivas().some(d=>d.lista),r=Plan.racha(dias()),h=new Date(),L=[],est=d.ts.map(([k,n])=>({k,n,x:Math.min(n,hecho(d,k))})),pen=est.filter(t=>t.x<t.n),hec=est.filter(t=>t.x>=t.n);let P,sig=[];
  if(!con)P=primero();else if(!pen.length){const z=focoHoy(),x=ejE(z);const t=r.n>1?`Hecho. Llevas ${r.n} días seguidos`:'Hecho por hoy',q=REM().find(y=>y.h!==2&&y.c.bw>=65&&gano(y.d)!=='g'&&gano(y.d));P=q?{t,p:`Por si te apetece: aquí ibas ganando contra ${rival_(q.d)} y se escapó.`,f:q.c.fen,g:q.c.col==='b',b:'Jugarla',ir:()=>desde(q.c.fen,q.c.col,{pid:q.c.pid,ply:q.c.ply,v:Math.round(q.c.bw)})}:{t,p:'Lo demás es opcional.',f:x?.fen||INI,g:x?.col==='b',b:'Seguir un rato',k:'mas'}}
  else{const c=t=>{const z=CARTEL[t.k](t.n);return {...z,k:t.k,p:t.x?`Llevas ${t.x} de ${t.n}`:z.p}};P=c(pen[0]);P.b=est.some(t=>t.x)?'Seguir':'Empezar';sig=pen.slice(1).map(c)}
  primero_=P.ir;pon_($('h-por'),`<button class="port" data-h="${P.k||'ini'}" aria-hidden="true" tabindex="-1">${mini(P.f,{g:P.g,a:P.a})}</button><div class="pcab"><h1>${esc(P.t)}</h1><p>${esc(P.p)}</p><button class="pri gran" data-h="${P.k||'ini'}">${P.b||'Empezar'}${P.b==='Empezar'?', '+(d.min===60?'1 hora':d.min+' min'):''}</button></div>`);
  $('h-des').hidden=!con;$('h-t').textContent=sig.length?'Después':pen.length?'Tu sesión':'Hecho hoy';$('h-ed').textContent=d.min===60?'1 hora':d.min+' min';$('h-ed').setAttribute('aria-label',`Cambiar la sesión. Ahora, ${d.min} minutos`);
  pon_($('h-l'),sig.map((z,i)=>`<button class="cosa" data-h="${z.k}">${mini(z.f,{g:z.g,a:z.a,n:4,c:KC[1+i%4]})}<span><b>${esc(z.t)}</b>${esc(z.p)}</span><svg class="ic"><use href="#i-de"/></svg></button>`).join('')+(hec.length?`${pen.length?'<h3 class="yah">Hecho hoy</h3>':''}<div class="hechos">${hec.map((t,i)=>`<button data-h="${t.k}"${t.k==='rev'?' disabled':''} aria-label="${HECHO[t.k]}, hecho">${marca_(KC[i%5])}${HECHO[t.k]}</button>`).join('')}</div>`:''));
  for(let i=6;i>=0;i--){const x=new Date(h.getFullYear(),h.getMonth(),h.getDate()-i,12);L.push(`<span class="${D.ajustes['dia-'+Plan.iso(x)]?.fin?'si':''}${i?'':' hoy_'}"><i></i>${'DLMXJVS'[x.getDay()]}</span>`)}
  $('h-ra').hidden=$('h-re').hidden=!con;pon_($('h-ra'),`<div><b>${r.n===1?'1 día':r.n+' días'}</b><br><span class="mu">seguidos</span></div><div class="sem" aria-hidden="true">${L.join('')}</div>`);
  $('h-re').textContent=!r.n&&r.mejor?`Tu récord es de ${r.mejor} ${r.mejor===1?'día':'días'} y sigue ahí.`:r.mejor?`Récord: ${r.mejor}. Este mes, ${r.mes} ${r.mes===1?'sesión':'sesiones'}.`:'Termina la sesión de hoy y empieza tu racha.';pintaSemH();clearTimeout(fotoT);fotoT=setTimeout(()=>window.requestIdleCallback?requestIdleCallback(foto_):foto_(),3000)}
let primero_=null;$('h-por').onclick=e=>{const k=e.target.closest('[data-h]')?.dataset.h;if(!k)return;if(k==='ini')return primero_?.();k==='mas'?abreEt(focoHoy(),alHoy):haz(k)};
$('h-l').onclick=e=>{const k=e.target.closest('[data-h]')?.dataset.h;if(k)haz(k)};
/* foto de Hoy para la próxima vez: index.html la pone nada más abrir, mientras se leen los datos. Solo vale el mismo día */
let fotoT=0,fotoK='';const FOTO=['h-por','h-l','h-ra','i-sem'];
function foto_(){if(vista!=='hoy'||!lista_||document.hidden)return;const x={d:Plan.iso(new Date()),t:$('h-t').textContent,ed:$('h-ed').textContent,re:$('h-re').textContent,des:$('h-des').hidden,due:$('n-due').hidden?'':$('n-due').textContent,p:{}};
  for(const id of FOTO)x.p[id]={h:$(id).html_||'',o:$(id).hidden};const k=JSON.stringify(x);if(k===fotoK)return;try{for(const id of FOTO)x.p[id].i=[...$(id).querySelectorAll('.mini')].map(m=>m.firstElementChild?.tagName==='CANVAS'?m.firstElementChild.toDataURL('image/webp',.92):m.firstElementChild?.src||'');localStorage.setItem('aj2-foto2',JSON.stringify(x));fotoK=k}catch(e){try{localStorage.removeItem('aj2-foto2')}catch(x){}}}
/* cambiar la sesión: tiempo, partes y tema, todo en la misma ventana */
const QUE={ape:'Tu apertura',lin:'Repaso de aperturas',rep:'Ejercicios de tus errores',eta:'Tema',par:'Jugar una partida',rev:'Revisar una partida'};
function pintaSes(){const d=dia(),e=focoHoy();$('h-min').innerHTML=[10,20,30,60].map(m=>`<button data-m="${m}" aria-pressed="${d.min===m}">${m===60?'1 hora':m+' min'}</button>`).join('');
  $('h-q').innerHTML=d.ts.map(([k,n])=>`<div class="quita"><span>${QUE[k]}${n>1?` (${n})`:''}</span>${hecho(d,k)>=n?'<span class="mu">Hecho</span>':`<button class="pil" data-q="${k}" aria-label="Quitar: ${QUE[k]}">Quitar</button>`}</div>`).join('');
  $('h-an').innerHTML=['lin','ape','rep','eta','par','rev'].filter(k=>!d.ts.some(t=>t[0]===k)&&(k!=='ape'||apeHoy())&&(k!=='rep'||toca().length)&&(k!=='lin'||tocaL().length)).map(k=>`<button class="pil" data-a="${k}">+ ${QUE[k]}</button>`).join('');
  $('h-fo').innerHTML=`<b>${esc(e.n)}</b>`;$('h-fp').textContent=elegida()?'Este tema lo has elegido tú.':e===focoAuto()?'Te lo propongo por los errores de tus últimas partidas.':e.idea;$('h-fa').hidden=!elegida()}
$('h-ed').onclick=()=>{pintaSes();$('d-ses').showModal()};const trasSes=()=>{pintaSes();pinta()};
$('h-min').onclick=e=>{const m=+e.target.closest('button')?.dataset.m;if(!m)return;const d={...dia(),min:m};ponAj({min:m});const o=opc();o.toca+=d.h_rep||0;d.ts=Plan.propon(m,o);guardaDia(d);trasSes()};
$('h-q').onclick=e=>{const q=e.target.closest('button')?.dataset.q;if(!q)return;const d={...dia()};if(d.ts.length<2)return aviso('Deja al menos una cosa.');d.ts=d.ts.filter(t=>t[0]!==q);guardaDia(d);trasSes()};
$('h-an').onclick=e=>{const k=e.target.closest('button')?.dataset.a;if(!k)return;const d={...dia()};d.ts=[...d.ts,[k,k==='rep'?Math.min(8,toca().length):k==='lin'?Math.min(3,tocaL().length):k==='eta'?8:1]];guardaDia(d);trasSes()};
$('h-fb').onclick=()=>{$('d-ses').close();abreMas('temas')};$('h-fa').onclick=()=>{ponAj({foco:''});const d=D.ajustes[dia().id];if(d)guardaDia({...d,fo:focoAuto().id});trasSes()};
$('j-cc').onclick=$('j-aq').onclick=$('j-ya').onclick=$('j-no').onclick=e=>{const k=e.currentTarget.id;$('d-jug').close();if(k==='j-aq')ve('jugar');if(k==='j-ya'){cuenta_('par');pinta()}};
/* cursos */
/* el nivel: del 2 al 8, como las filas que recorre un peón, según las etapas dominadas */
const nivel_=()=>{const T=ETAPAS.length,n=ETAPAS.filter(domina).length,p=Math.min(6,Math.floor(n*6/T));return {n:p+2,fa:p<6?Math.ceil((p+1)*T/6)-n:0}};
let Q=null;const tEt=new Tablero($('t-et'));
async function abreEt(e,vuelve){Q={e,vuelve,k:0,L:null};if(!etD(e).vista)guarda('ajustes',{...etD(e),vista:1});
  if(e.cu)return abreCurso(cursoE(e),()=>{const f=vuelve;Q=null;f()});
  ve('eta');pintaEt();if(e.pi){const q=Q;try{q.L=(await Plan.carga())[e.id]||[]}catch(x){aviso('No he podido abrir los ejercicios. Prueba con conexión.');return}if(Q===q&&vista==='eta')pintaEt()}}
/* los tres primeros de cada etapa son los ejemplos de la explicación */
const EJ=3,util=L=>L.slice(EJ);
const explicaE=(e,x)=>pun(porque(x.fen,{cp:x.cp,mate:x.mate?x.ms:null,pv:x.pvx,best:x.pv[0]},{prev:null}))||e.idea;
function pintaEt(){const {e,L,k}=Q,o=etD(e),l=lote(e);$('q-tit').textContent=e.n;$('q-sub').textContent=e.tema.n;$('q-tip').textContent=e.tip;
  const x=L?.[k%EJ],j=e.jue&&(!e.pi||!x)?e.jue[0]:null,f=x?x.fen:j?j[1]:INI,m=x?juega(x.fen,x.pv,1)[0]:null;tEt.pon({fen:f,gir:turno(f)==='b',ult:x?.ult,fle:m?[{u:x.pv[0],c:FL.m}]:[],quieto:true});
  $('q-ej').innerHTML=m?`<b>Ejemplo: ${esc(san(m.san))}</b><p>${esc(explicaE(e,x))}</p>`:'';$('q-ot').hidden=!m;
  const n=e.pi?(L?util(L).length:0):0,a=avance(e);$('q-es').textContent=a>=.999?'Etapa dominada. Seguirá saliendo mezclada con las demás.':e.pi&&l.n?`Para dominarla: ${[`${NEC_T} de las últimas 20 a la primera (llevas ${bien_(o)})`,`en 3 días distintos (${nDias(o)})`,(o.p??0)<DIF?'y con ejercicios más difíciles, que irán llegando':''].filter(Boolean).join(', ')}.`:'';
  $('q-ch').hidden=!e.not;$('q-re').hidden=e.not!=='cas';$('q-re').textContent=o.rec?`Reto de 1 minuto (récord: ${o.rec})`:'Reto de 1 minuto';if(e.not&&o.u)$('q-es').textContent=`${a>=.999?'Etapa dominada. ':''}${textoN(o)}${a>=.999?'':` Llevas ${nDias(o)} de 3 días. Con ${Notacion.NEC} rápidas de las últimas 20 (menos de ${e.seg} s) la dominas.`}`;
  if(e.ame&&o.u)$('q-es').textContent=`${a>=.999?'Etapa dominada. ':''}${bienA(o)} de las últimas ${o.u.length} bien.${a>=.999?'':` Con ${NEC_A} de 20 y en 3 días distintos (llevas ${nDias(o)}) la dominas.`}`;$('q-go').hidden=!e.pi&&!e.not&&!e.ame;$('q-go').disabled=!L&&!e.not&&!e.ame;$('q-go').textContent=l.n||o.u?'Seguir practicando':'Practicar';$('q-te').hidden=!e.pi||a>=.999;$('q-te').disabled=!L;$('q-fa').hidden=elegida()===e||a>=.999;
  const mi=misC(e).length;$('q-mi').hidden=!mi;$('q-mi').textContent=`Con tus partidas (${mi})`;
  $('q-jt').hidden=!e.jue;pon_($('q-ju'),(e.jue||[]).map(([t,f,meta],i)=>`<button class="cub" data-j="${i}">${mini(f,{g:turno(f)==='b',c:colE(e)})}<b>${esc(t)}</b>${nJue(o,i)?nJue(o,i)===3?'Dominado':`${nJue(o,i)} de 3 días`:{mate:'Da mate',corona:'Corona',tablas:'Saca tablas'}[meta]}</button>`).join(''))}
const misC=e=>cartas().filter(c=>c.pid&&e.mis?.includes(c.tema)).sort((a,b)=>a.prox-b.prox);
async function practica(e,n,vuelve,test){if(e.not)return practicaN(e,n*2,vuelve);if(e.ame)return practicaA(e,n,vuelve);let L,M;try{M=await Plan.carga();L=util(M[e.id]||[])}catch(x){return aviso('No he podido abrir los ejercicios. Prueba con conexión.')}
  const o=etD(e),otras=test||lote(e).n<8?[]:ETAPAS.filter(x=>x.pi&&x!==e&&lote(x).n>=5),nm=otras.length?Math.round(n*.35):0;
  let X=test?Plan.elige(L,o,10,.6):Plan.elige(L,o,n-nm);if(!test&&!X.length&&L.length)X=[...L.keys()].sort(()=>Math.random()-.5).slice(0,n-nm).map(i=>({x:L[i],i}));
  X=X.map(y=>({...y,e}));for(let i=0;i<nm;i++){const x=otras[Math.floor(Math.random()*otras.length)],y=Plan.elige(util(M[x.id]||[]),etD(x),4).filter(y=>!X.some(z=>z.e===x&&z.i===y.i));if(y.length)X.push({...y[Math.floor(Math.random()*y.length)],e:x})}
  const mez=X.some(y=>y.e!==e);if(mez||test)X.sort(()=>Math.random()-.5);if(!X.length){aviso('No quedan ejercicios en esta etapa.');return abreEt(e,vuelve)}
  entrena(X.map(({x,i,e})=>({...x,id:'x'+e.id+i,cu:e.id,ce:i,ocu:mez||test?1:0,tema:e.n,pista:e.pi,texto:(mez||test?e.n+'. ':'')+explicaE(e,x),ok:0,mal:0,caja:0,prox:0})),r=>{if(!r)return vuelve();
    if(test){if(r.bien>=9&&X.length===10){guarda('ajustes',{...etD(e),ex:1});aviso(`${r.bien} de 10 en el examen: etapa dominada.`)}else aviso(`${r.bien} de ${X.length}. Hacen falta 9 de 10: a practicar.`)}vuelve()})}
function notaCurso(c,ok){const e=ETAPAS.find(e=>e.id===c.cu),o=conDia(etD(e));o.u=((ok?'1':'0')+ult_(o)).slice(0,20);o['e'+c.ce]=ok?1:0;o.p=Math.max(0,Math.min(1,(o.p??.2)+(ok?.05:-.06)));guarda('ajustes',o);
  if(!ok){const id='k'+hash(c.fen);if(!D.cartas[id]||D.cartas[id].borrada)guarda('cartas',{id,fen:c.fen,ult:c.ult,pv:c.pv,col:c.col,mate:c.mate,bw:c.bw,pasos:c.pasos,tema:'Curso: '+e.n,pista:c.pista,texto:c.texto,pid:'',caja:0,ok:0,mal:1,prox:Date.now()+DIA/2})}
  cuenta_('eta')}
const alEt=e=>{const v=Q?.vuelve||(()=>ve('aprender'));return ()=>abreEt(e,v)};
$('v-eta').querySelector('[data-atras]').onclick=()=>{const f=Q?.vuelve;Q=null;f?f():ve(base)};$('q-ot').onclick=()=>{Q.k++;pintaEt()};
$('q-go').onclick=()=>practica(Q.e,8,alEt(Q.e));$('q-te').onclick=()=>practica(Q.e,10,alEt(Q.e),true);$('q-mi').onclick=()=>entrena(misC(Q.e).slice(0,12),alEt(Q.e));
$('q-re').onclick=()=>practicaN(Q.e,1e9,alEt(Q.e),true);$('q-ch').onclick=()=>chuleta();
$('q-fa').onclick=()=>{ponAj({foco:Q.e.id});const d=D.ajustes[dia().id];if(d&&!d.fin)guardaDia({...d,fo:Q.e.id});aviso('Hecho: tus próximas sesiones van de esto.');pintaEt()};
$('q-ju').onclick=e=>{const i=e.target.closest('button')?.dataset.j;if(i==null)return;const x=Q.e,[t,fen,meta]=x.jue[i];entrena([{id:'j',jue:meta,n:t,cu:x.id,ji:+i,fen,col:turno(fen),pv:[],ult:null,pista:x.tip,texto:''}],alEt(x))};
/* leer y escribir jugadas (reglas y textos en notacion.js) */
let K=null;const tNot=new Tablero($('t-not'),u=>leida(u));
const comaN=n=>n.toFixed(1).replace('.',',');
const textoN=o=>{const u=o.u||'',b=[...u].filter(x=>x!=='0').length;return `Últimas ${u.length}: ${b} bien, a unos ${comaN(Notacion.media(o.s||[]))} s cada una.`};
function chuleta(){$('d-chl').innerHTML=Notacion.CHU.map(([t,L])=>`<h3 class="gr">${esc(t)}</h3><dl class="chu">${L.map(([es,en,p])=>`<dt>${esc(NOTA==='es'?es:en)}</dt><dd>${esc(p)}</dd>`).join('')}</dl>`).join('')+(NOTA==='es'?'<p class="mu" style="margin-top:12px">En inglés las piezas son N (caballo), B (alfil), R (torre), Q (dama) y K (rey).</p>':'');$('d-chu').showModal();$('d-chu').scrollTop=0}
$('d-chc').onclick=()=>$('d-chu').close();
function practicaN(e,n,vuelve,reto){const G=vivas().filter(d=>d.jug?.length>12).map(d=>({jug:d.jug,fen0:d.fen0}));if(G.length<8)G.push(...LINEAS.map(l=>({jug:l.j})));
  K={e,n,vuelve,reto,G,i:0,bien:0,rep:[],s:[],r:Math.floor(Math.random()*8),av:Notacion.avance(etD(e))};ve('not');preguntaN();
  if(reto){const k=K;k.fin0=Date.now()+60000;const tic=()=>{if(K!==k)return;const q=Math.max(0,k.fin0-Date.now());$('n-pr').style.transform=`scaleX(${q/60000})`;if(q)return setTimeout(tic,200);const o=etD(e),m=k.bien>(o.rec||0);if(m)guarda('ajustes',{...o,rec:k.bien});K=null;vuelve();aviso(`${k.bien} ${k.bien===1?'casilla':'casillas'} en un minuto.${m?' ¡Nuevo récord!':` Tu récord es ${o.rec||0}.`}`)};tic()}}
function preguntaN(){const k=K,t=k.e.not,A=Notacion.azar;let q;
  if(k.i>=k.n){q=k.rep.shift();if(!q){const m=Notacion.media(k.s);K=null;k.vuelve();return aviso(`${k.bien} de ${k.n} a la primera, a unos ${comaN(m)} s cada una.`)}q={...q,otra:true}}
  else if(t==='cas'){if(k.i%5===0){k.gir=k.i?!k.gir:Math.random()<.4;let x=null;for(let j=0;j<9&&!x;j++)x=Notacion.saca(k.G,/^[NBRQ]/);k.fen=x.fb}
    const f=etD(k.e).f||[];let sq;do sq=f.length&&Math.random()<.35?A(f):A([...'abcdefgh'])+A([1,2,3,4,5,6,7,8]);while(sq===k.ant);k.ant=sq;q={t:!k.reto&&Math.floor(k.i/5)%2?'nombra':'toca',sq,fb:k.fen,gir:k.gir}}
  else if(t==='ver'){const c=Notacion.cabeza(k.G,k.av<.35?2:k.av<.7?3:4);q={t:'cabeza',...c,gir:turno(c.fb)==='b'}}
  else{const L=t==='esp'?Notacion.RARO:Notacion.NOR.filter(r=>t!=='ing'||!/a-h\]x|\^\[a-h\]\[/.test(r.source)),x=Notacion.saca(k.G,L[(k.i+k.r)%L.length]);q={t:t==='esc'||t==='esp'&&k.i%2?'escribe':'lee',...x,en:t==='ing',gir:turno(x.fb)==='b'}}
  k.q=q;k.txt='';k.fin=null;k.t0=performance.now();k.fen_=q.fb;k.ult=null;pintaK();if(q.t==='escribe')mueveN()}
const jugN=(q,m=q.m)=>{const p=q.fb.split(' ');return p[5]+(p[1]==='w'?'.':'…')+(q.en?m.san:san(m.san))};
/* enseña la jugada que hay que escribir; el tiempo cuenta desde que acaba de moverse */
function mueveN(){const k=K,q=k.q;k.fen_=q.fb;k.ult=null;pintaTN();setTimeout(()=>{if(K!==k||k.q!==q||k.fin)return;k.fen_=q.m.fen;k.ult=[q.m.from,q.m.to];pintaTN();if(!k.vista_)k.t0=performance.now();k.vista_=q},700)}
function pintaTN(){const k=K,q=k.q,f=k.fin;$('t-not').classList.toggle('sinco',k.e.not==='cas'&&!k.co&&!(f&&!f.ok));
  tNot.pon({fen:k.fen_,gir:q.gir,quieto:!f&&!k.ult,ult:q.t==='nombra'||f&&q.t==='toca'?[q.sq]:k.ult,marca:q.t==='cabeza'&&f?[q.sq]:null,ins:f?.ins||null,fle:f?.fle||[],mover:q.t==='lee'&&!f?turno(q.fb):'',toca:q.t==='toca'&&!f?tocada:null})}
function pintaK(){const k=K,q=k.q,f=k.fin,bl=q.fb&&turno(q.fb)==='w'?'blancas':'negras';let t,p='',tec='';
  $('n-tit').textContent=k.reto?'Reto de 1 minuto':k.e.n;$('n-sub').textContent=k.reto?`${k.bien} ${k.bien===1?'acierto':'aciertos'}`:q.otra?'Otra vez, para que se quede':`${Math.min(k.i+1,k.n)} de ${k.n}`;if(!k.reto)$('n-pr').style.transform=`scaleX(${Math.min(1,k.i/k.n)})`;
  if(q.t==='toca'){t=q.sq;p=q.gir?'Toca esa casilla. Juegas con negras.':'Toca esa casilla.'}
  if(q.t==='nombra'){t=k.txt||'¿Qué casilla es?';p='La que está en amarillo: letra y número.';tec='cas'}
  if(q.t==='lee'){t=jugN(q);p=`Haz esa jugada. Mueven las ${bl}.`}
  if(q.t==='escribe'){t=k.txt||'¿Cómo se escribe?';p=`Han movido las ${bl}.`;tec='todo'}
  if(q.t==='cabeza'){const pr=q.fb.split(' ');let n=+pr[5],w=pr[1]==='w';t=q.ms.map((m,i)=>{const s=(w?n+'.':i?'':n+'…')+san(m.san);if(!w)n++;w=!w;return s}).join(' ');p=`Sin mover nada: después de esas jugadas, ¿qué hay en ${q.sq}?`}
  if(f){t=f.t||t;p=f.p||''}
  $('n-co').innerHTML=`<h3 class="gor${q.t==='cabeza'?' lar':''}${!f&&(q.t==='nombra'||q.t==='escribe')&&!k.txt?' vac':''}" style="color:${f?f.ok?'var(--bien)':'var(--grave)':'inherit'}">${esc(t)}</h3><p${f?'':' class="mu"'}>${esc(p)}</p>`;
  const tk=(v,c='')=>`<button data-t="${v}"${c?` class="${c}"`:''}>${v}</button>`,F=[...'abcdefgh'].map(x=>tk(x)).join(''),N8=[...'12345678'].map(x=>tk(x)).join('');
  const h=f||!tec?'':tec==='cas'?F+N8:Notacion.PZ.map(x=>tk(x[NOTA==='es'?1:2],'pz_')).join('')+tk('x')+tk('+')+tk('#')+F+N8+tk('=')+tk('O-O','d2')+tk('O-O-O','d2')+`<button data-t="⌫" aria-label="Borrar">⌫</button><button data-t="ok" class="pri d2">Listo</button>`;
  if($('n-te').dataset.h!==h){$('n-te').innerHTML=h;$('n-te').dataset.h=h}$('n-te').hidden=!h;$('n-co').style.minHeight=tec==='todo'&&!f?'66px':'';
  $('n-ch').innerHTML=f?(f.auto?'':chip('sig','Seguir',1)):q.t==='cabeza'?q.op.map((o,i)=>chip('o'+i,esc(o))).join(''):k.reto?'':(q.t==='escribe'?chip('rep','Verla otra vez'):'')+(k.e.not==='cas'?chip('co',k.co?'Quitar las letras':'Enseñar letras y números'):chip('chu','Chuleta'))+(q.t==='cabeza'?'':chip('nose','No lo sé'));
  pintaTN()}
function respondeN(ok,{per=true,...x}={}){const k=K,q=k.q,seg=(performance.now()-k.t0)/1000;if(k.fin)return;k.vista_=null;
  Sonido.da(ok?'bien':'mal');if(!q.otra){k.i++;if(ok)k.bien++;k.s.push(seg);if(!ok&&!k.reto)k.rep.push(q);
    guarda('ajustes',Notacion.apunta(conDia(etD(k.e)),!ok?0:per&&!k.co&&seg<=k.e.seg?2:1,seg,q.t==='toca'||q.t==='nombra'?q.sq:''));if(k.i%2===0&&!k.reto)cuenta_('eta')}
  else if(!ok)k.rep.push({...q,otra:false});
  const auto=k.reto?(ok?250:1100):ok&&per?q.t==='toca'||q.t==='nombra'?500:1100:0;k.fin={ok,auto,...x};pintaK();if(auto)setTimeout(()=>{if(K===k&&k.q===q)preguntaN()},auto)}
function tocada(sq){const q=K.q,ok=sq===q.sq;respondeN(ok,{t:ok?q.sq:`Esa es ${sq}`,p:ok?'':Notacion.donde(q.sq,q.gir),ins:{sq,cls:ok?'best':'grave'}})}
function leida(u){const k=K,q=k?.q;if(!q||k.fin||q.t!=='lee')return;const m=juega(q.fb,[u])[0];if(!m)return;const ok=u===q.m.from+q.m.to+(q.m.promotion||'');k.fen_=m.fen;k.ult=[m.from,m.to];
  if(!ok)setTimeout(()=>{if(K===k&&k.q===q){k.fen_=q.fb;k.ult=null;k.fin.ins=null;k.fin.fle=[{u:q.m.from+q.m.to,c:FL.m}];pintaTN()}},1100);
  respondeN(ok,{t:ok?jugN(q):`Eso es ${q.en?m.san:san(m.san)}`,p:(ok?'':`Era ${jugN(q)}. `)+Notacion.habla(q.m),ins:{sq:m.to,cls:ok?'best':'grave'}})}
function escritaN(){const k=K,q=k.q;if(!k.txt||k.fin)return;
  if(q.t==='nombra'){const ok=k.txt===q.sq;return respondeN(ok,{t:ok?q.sq:`Es ${q.sq}, no ${k.txt}`,p:ok?'':Notacion.donde(q.sq,q.gir)})}
  const r=Notacion.examina(q.fb,q.m,Notacion.aIng(k.txt,NOTA));k.fen_=q.m.fen;k.ult=[q.m.from,q.m.to];respondeN(r.ok,{per:r.per,t:r.per?jugN(q):`${r.ok?'Casi: ':''}${jugN(q)}`,p:(r.p?r.p+' ':'')+Notacion.habla(q.m)})}
function teclaN(t){const k=K,q=k?.q;if(!q||k.fin||!['nombra','escribe'].includes(q.t))return;
  if(t==='ok')return escritaN();if(t==='⌫')k.txt=/O$/.test(k.txt)?'':k.txt.slice(0,-1);
  else if(q.t==='nombra'){if(/^[a-h]$/.test(t))k.txt=t;else if(/^[1-8]$/.test(t)&&k.txt)k.txt+=t;if(k.txt.length===2)return escritaN()}
  else if(t[0]==='O')k.txt=t;else if(k.txt.length<9)k.txt+=t;pintaK()}
$('n-te').onclick=e=>{const b=e.target.closest('button');if(b)teclaN(b.dataset.t)};
$('n-ch').onclick=e=>{const c=e.target.closest('button')?.dataset.c,k=K,q=k?.q;if(!c||!q)return;
  if(c==='sig')return preguntaN();if(c==='chu')return chuleta();if(c==='co'){k.co=!k.co;return pintaK()}if(c==='rep')return mueveN();
  if(c==='nose'){k.fen_=q.fb;k.ult=null;if(q.t==='toca'||q.t==='nombra')return respondeN(false,{t:q.sq,p:Notacion.donde(q.sq,q.gir)});return respondeN(false,{t:jugN(q),p:Notacion.habla(q.m),fle:[{u:q.m.from+q.m.to,c:FL.m}]})}
  if(c[0]==='o'){const o=q.op[+c.slice(1)],ok=o===q.b;respondeN(ok,{t:ok?'Eso es':'No exactamente',p:/^Nada/.test(q.b)?`${q.sq} queda vacía.`:`En ${q.sq} queda ${q.b[0].toLowerCase()+q.b.slice(1)}.`});if(!ok){let i=0;const tic=()=>{if(K!==k||k.q!==q||i>=q.ms.length)return;const m=q.ms[i++];k.fen_=m.fen;k.ult=[m.from,m.to];pintaTN();setTimeout(tic,800)};setTimeout(tic,500)}}};
addEventListener('keydown',e=>{if(vista!=='not'||!K||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;const t=e.key;
  if(K.fin){if(t==='Enter'&&!K.fin.auto){e.preventDefault();preguntaN()}return}
  if(t==='Enter'){if(K.txt){e.preventDefault();teclaN('ok')}}else if(t==='Backspace'){e.preventDefault();teclaN('⌫')}
  else if(/^[oO0]$/.test(t)&&K.q.t==='escribe'){K.txt=/^O-O/.test(K.txt)?'O-O-O':'O-O';pintaK()}
  else if(/^[a-h1-8x+#=]$/.test(t)||Notacion.PZ.some(x=>x[NOTA==='es'?1:2]===t))teclaN(t)});
/* finales que se juegan enteros contra Stockfish: se vigila que no se escape el resultado */
const META_={mate:['Da mate','Stockfish se defiende lo mejor que puede.'],corona:['Corona el peón','Tienes que llegar a dama sin que te la capturen.'],tablas:['Saca tablas','Aguanta sin perder.']};
async function intentaJ(u,arr){const s=S,k=s.k,c=s.c,f=s.fen,m=juega(f,[u])[0];if(!m)return;const C=()=>S===s&&s.k===k,g=new Chess(m.fen);s.marca=null;s.fle=[];s.ult=[m.from,m.to];s.fen=m.fen;s.oc=true;s.msg={t:'Piensa el rival…'};
  const gana=p=>{s.fin=true;s.ins={sq:m.to,cls:'best'};s.msg={t:'¡Conseguido!',c:'var(--bien)',p};const o=etD({id:c.cu});const hoy=Plan.iso(new Date());if(!s.pistas){if(o['jd'+c.ji]!==hoy)guarda('ajustes',{...o,['j'+c.ji]:nJue(o,c.ji)+1,['jd'+c.ji]:hoy});if(nJue(o,c.ji)<2)s.msg.q='Repítelo otro día: cuenta como dominado cuando sale tres días distintos.'}else s.msg.q='Has usado ayuda: repítelo sin ella para que cuente.';cuenta_('eta',4);pintaS(arr)};
  const mal=(t,p)=>{s.fallos++;s.ins={sq:m.to,cls:'grave'};s.msg={t,c:'var(--grave)',p};pintaS(arr);setTimeout(()=>{if(!C()||s.fin)return;s.fen=f;s.ult=s.ultR||null;s.ins=null;s.oc=false;s.msg={t:'Prueba otra jugada',p:META_[c.jue][1]};pintaS()},2600)};
  if(g.in_checkmate())return gana(`Mate en ${s.njug+1} jugadas.`);
  if(g.in_stalemate())return c.jue==='tablas'?gana('Ahogado: tablas.'):mal('Ahogado: son tablas','El rey se queda sin jugadas y no está en jaque. Déjale siempre una casilla hasta el final.');
  if(g.insufficient_material())return c.jue==='tablas'?gana('No queda material para dar mate.'):mal('Así es tablas','Ya no queda material para ganar.');
  if(m.promotion&&c.jue==='corona'&&!legales(m.fen).some(x=>x.to===m.to))return gana('Peón coronado y a salvo.');
  pintaS(arr);const e=await Motor.busca(m.fen,{depth:18,ms:450,ya:true});if(!C()||!e)return;const w=Wde(e,c.col);
  if(c.jue==='tablas'?w<18:w<80)return mal(c.jue==='tablas'?'Con esa pierdes':'Con esa se escapa la victoria',e.pv?.length?`El rival contesta ${numera(m.fen,juega(m.fen,e.pv,3))}.`:'');
  s.njug++;const r=juega(m.fen,e.pv,1)[0];await new Promise(x=>setTimeout(x,350));if(!C()||!r)return;s.fen=r.fen;s.ult=s.ultR=[r.from,r.to];s.ins=null;const h=new Chess(r.fen);
  if(h.game_over()){if(c.jue==='tablas'&&!h.in_checkmate())return gana('Tablas.');return mal('Se acabó','Prueba otra vez.')}
  if(c.jue==='tablas'&&s.njug>=12)return gana('Has aguantado 12 jugadas sin fallar: eso ya son tablas.');
  if(s.njug>=60)return mal('Demasiadas jugadas','Con 50 jugadas sin avanzar son tablas. Vuelve a leer la explicación y repítelo.');
  s.oc=false;s.msg={t:'Te toca',p:`Ha jugado ${san(r.san)}.`};pintaS()}
async function pistaJ(sol){const s=S,k=s.k,f=s.fen;if(s.oc)return;s.pistas=1;const e=await Motor.busca(f,{depth:18,ms:500,ya:true});if(S!==s||s.k!==k||s.fen!==f||!e)return;const b=juega(f,[e.best])[0];s.marca=sol?null:[b.from];s.fle=sol?[{u:e.best,c:FL.m}]:[];s.msg=sol?{t:`Mejor: ${san(b.san)}`,p:'Muévela tú y sigue.'}:{t:'Pista',p:'Mueve la pieza marcada.'};pintaS()}
/* una partida cuenta como revisada cuando has pasado por tus errores (o por cuatro de ellos) */
function miraRev(){if(!R)return;const g=G_(R.id);if(!g.d.lista||!g.d.yo||D.ajustes.vistas?.[R.id])return;const L=g.mv.map((m,i)=>i).filter(i=>esErr(g,i));R.vis=R.vis||new Set();if(R.ply)R.vis.add(R.ply-1);const n=L.filter(i=>R.vis.has(i)).length;
  if(n<Math.min(4,L.length))return;guarda('ajustes',{...(D.ajustes.vistas||{}),id:'vistas',[R.id]:1});if(dia().ts.some(t=>t[0]==='rev')){const y=hecho(dia(),'rev');cuenta_('rev');if(!y&&!dia().fin)aviso(L.length?'Partida revisada. Ya la tienes tachada en Hoy.':'Sin errores tuyos: queda como revisada.')}}

/* ---------- aperturas ---------- */
let N=null,curV=null,curA=null;const tLin=new Tablero($('t-lin'),(u,a)=>jugLin(u,a));
const COLN=c=>c==='w'?'blancas':'negras';
/* a igualdad, la apertura que has elegido */
const mia=l=>miRep().some(c=>c.n===l.cu);
function cursoDe(d){let m=d.yo==='w'?3:1,r=null;for(const l of LINEAS)if(l.c===d.yo){let k=0;while(k<l.j.length&&l.j[k]===d.jug[k])k++;if(k>m||k===m&&r&&mia(l)&&!mia(r)){m=k;r=l}}return r&&CURSOS.find(c=>c.l.includes(r))}
/* si ninguna partida llega a una línea del curso, el curso que mejor le va a esa apertura */
const CUAPE={w:{Italiana:'ita','Apertura del alfil':'ita','Española':'ita',Vienesa:'vie',Siciliana:'cs','Peón de dama':'gdd'},b:{Italiana:'e5'}};
/* una línea se sabe cuando ha salido cuatro veces con días de por medio (1, 3 y 7) */
const NIV_L=4,nivL=l=>Math.min(NIV_L,D.lineas[l.id]?.caja||0),sabe=l=>nivL(l)>=NIV_L,apD=c=>D.ajustes['ap-'+c.id]||{id:'ap-'+c.id},NEC_V=4;
/* de una apertura cuentan cuatro cosas: recordar las líneas, entender el porqué, apañarse cuando el rival cambia y usarla en partidas de verdad */
const NEC_R=6,iniC=c=>{const i=apD(c).ini;if(i)return i;const t=c.l.map(l=>D.lineas[l.id]?.t).filter(Boolean);return t.length?Plan.iso(new Date(Math.min(...t))):''};
/* dónde te saliste tú de la línea: null si fue el rival, si acabó la línea o si tu jugada también es de libro */
function salida(c,d){let k=0,L=[];for(const l of c.l){let j=0;while(j<l.j.length&&j<d.jug.length&&l.j[j]===d.jug[j])j++;if(j>k){k=j;L=[l]}else if(j===k)L.push(l)}
  if(L.some(l=>l.j.length===k)||k>=d.jug.length||(k%2===0)!==(c.c==='w')||d.lista&&!(d.fallos||[]).some(f=>f[0]===k))return null;const g=new Chess();for(let i=0;i<=k;i++)if(!g.move(d.jug[i],{sloppy:true}))return null;return enLibro(g.fen())?null:{d,k,jugo:d.jug[k],era:L[0].j[k]}}
const partC=c=>{const i=iniC(c);return i?vivas().filter(d=>d.yo===c.c&&!d.fen0&&!d.de&&String(d.fecha||'').replace(/\./g,'-')>=i&&cursoDe(d)===c).slice(0,10):[]};
/* jugadas del rival que se salen de la línea (desvios.js): clave de cada una y cuántos días te ha salido */
const desv=c=>{const L=DESV[c.id]||[];if(L.length&&!L[0].k)L.forEach(x=>x.k=hash(x[0]+' '+x[1]));return L},nDes=(o,x)=>Math.min(2,o['x'+x.k]||0);
/* solo se pregunta lo que sale de una línea que ya has visto: las demás aún no te suenan */
const deLin=(c,x)=>{const p=x[0].split(' ');return c.l.find(l=>D.lineas[l.id]&&p.every((s,i)=>l.j[i]===s))},desvV=c=>desv(c).filter(x=>deLin(c,x));
function avCurso(c){const o=apD(c),q=desv(c),l=c.l.reduce((s,x)=>s+nivL(x),0)/c.l.length/NIV_L,i=q.length?q.reduce((s,x)=>s+nDes(o,x),0)/q.length/2:1,v=Math.min(1,(o.v?.length||0)/NEC_V),r=Math.min(1,partC(c).filter(d=>!salida(c,d)).length/NEC_R),P=MEDIO[c.id],m=P?P.reduce((s,x)=>s+nMed(o,x),0)/P.length/2:1;return {l,i,v,r,m,t:P?.35*l+.1*i+.2*v+.15*m+.2*r:.4*l+.15*i+.25*v+.2*r}}
const pc_=x=>Math.floor(x*100+1e-6)+' %';
/* ---------- tus dos aperturas ---------- */
const curso=i=>CURSOS.find(c=>c.id===i),/* con el Dragón acelerado va la siciliana básica: es la misma defensa, vista entera */
  miRep=()=>{const r=aj().rep||{};return [curso(r.w),curso(r.b),r.b==='acel'&&curso('sic'),curso(r.d)].filter(Boolean)};
/* ---------- el camino: cada línea del curso es un paso, y cada paso tiene las mismas partes ---------- */
const nPaso=(c,l)=>c.l.indexOf(l)+1,prC=c=>c.l.reduce((s,l)=>s+nivL(l),0)/c.l.length/NIV_L,domC=c=>c.l.filter(sabe).length;
/* el paso a medias o, si no hay, el primero que no has visto */
const nuevaL=c=>{const f=apD(c).fs||{};return c.l.find(l=>f[l.id])||c.l.find(l=>!D.lineas[l.id])};
const tocanL=c=>c.l.filter(l=>D.lineas[l.id]&&D.lineas[l.id].prox<=Date.now()).sort((a,b)=>D.lineas[a.id].prox-D.lineas[b.id].prox);
const estC=c=>{const l=nuevaL(c),n=c.l.length,d=domC(c);return d===n?'Dominada':!l?`${d} de ${n} pasos dominados`:!vistasL(c).length&&!apD(c).fs?.[l.id]?`Sin empezar, ${n} pasos`:`Paso ${nPaso(c,l)} de ${n}`};
/* cada jugada rara es del primer paso que pasa por ahí, para no repetirla en varios */
const desvL=(c,l)=>desv(c).filter(x=>{const p=x[0].split(' ');return c.l.find(y=>p.every((s,i)=>y.j[i]===s))===l});
const NFAS={mira:'Míralo',guia:'Con ayuda',examen:'Tú',desv:'Se desvía'},fasesL=(c,l)=>['mira','guia','examen',...(desvL(c,l).length?['desv']:[])];
const fasH=(cam,f)=>{if(!cam)return '';const F=fasesL(cam.c,cam.l),k=F.indexOf(f);return F.map((x,i)=>`<span class="${i<k?'h':i===k?'a':''}"${i===k?' aria-current="step"':''}>${i+1} ${NFAS[x]}</span>`).join('')};
function marcaF(cam,f){const o=apD(cam.c),fs={...(o.fs||{})};if((fs[cam.l.id]||'')===f)return;if(f)fs[cam.l.id]=f;else delete fs[cam.l.id];guarda('ajustes',{...o,fs})}
function camino(c,l,vu,f){f=f||apD(c).fs?.[l.id]||'mira';const cam={c,l};if(f==='desv'&&desvL(c,l).length){marcaF(cam,f);return ideas(c,vu,cam)}return linEmp(l,f==='desv'?'examen':f,[],vu,cam)}
function finCam(cam,vu){marcaF(cam,'');const x=D.lineas[cam.l.id];vu();aviso(x?.caja?`Paso ${nPaso(cam.c,cam.l)} hecho. Volverá otro día para que se te quede.`:`Paso ${nPaso(cam.c,cam.l)} visto. Mañana lo repasas.`)}
/* por dónde empezar a enseñar: si la línea arranca igual que otra que ya has visto, justo antes de separarse */
function corteL(c,l){let k=0,de=null;for(const o of c.l){if(o===l||!D.lineas[o.id])continue;let i=0;while(i<l.j.length&&l.j[i]===o.j[i])i++;if(i>k&&i<l.j.length){k=i;de=o}}return k>=6?{i:k-2,k,de}:{i:0,k:0,de:null}}
/* chuleta: el montaje, lo que buscas y las jugadas del rival que te cambian el plan */
function chuletaA(c){const l=c.l[0],mio=i=>(i%2===0)===(c.c==='w'),M=l.j.filter((_,i)=>mio(i)),V=new Set(),O=[];for(const o of c.l.slice(1)){let k=0;while(k<o.j.length&&o.j[k]===l.j[k])k++;const a=o.j[k],b=o.j[k+1];if(mio(k)||!b||M.includes(b)||V.has(a+b))continue;V.add(a+b);O.push([(c.c==='w'?'…':'')+san(a),san(b),porqL(o,k+1)])}
  $('d-cht').textContent=c.n;$('d-chb').innerHTML=`<div class="cht">${miniL(l,0,{c:'azul'})}</div>${IDEAS[c.id]?.f?`<h3>Las familias</h3><ul class="pla">${IDEAS[c.id].f.map(([a,b])=>`<li><b>${esc(a)}</b>: ${esc(b)}</li>`).join('')}</ul>`:`<h3>Tu orden</h3><p><b>${esc(M.map(san).join(', '))}</b></p>`}<h3>Qué buscas</h3><ul class="pla">${(IDEAS[c.id]?.p||[c.idea]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>${O.length?`<h3>Ojo, aquí cambias</h3><ul class="pla">${O.slice(0,6).map(([a,b,p])=>`<li>Si juega <b>${esc(a)}</b>, tú <b>${esc(b)}</b>. ${esc(p)}</li>`).join('')}</ul>`:''}`;$('d-cta').showModal();minis($('d-chb'))}
/* cada día toca una */
function apeHoy(){const R=miRep().filter(c=>avCurso(c).t<.999);if(!R.length)return null;const c=R[Math.floor((inicioHoy()+DIA/2)/DIA)%R.length];return {c,p:pasoCurso(c,true)}}
function eligeRep(){const R=Object.values(aj().rep||{});$('d-rel').innerHTML=[['w',['gdd','colle','zuk','ita','lon','vie'],'Con blancas'],['b',['acel','sic','e5','car'],'Con negras, contra 1.e4'],['d',['d4','indr'],'Con negras, contra 1.d4']].map(([c,L,t])=>`<h3>${t}</h3>`+L.map((i,j)=>`<button data-rc="${c}" data-ri="${i}" aria-pressed="${R.includes(i)}">${mini(finL(curso(i).l[0]),{g:c!=='w',c:KC[j%5]})}<span><b>${esc(curso(i).n)}</b><small>${esc(curso(i).idea)}</small></span></button>`).join('')).join('');$('d-rep').showModal();minis($('d-rel'))}
$('d-rel').onclick=e=>{const b=e.target.closest('[data-ri]');if(!b)return;ponAj({rep:{...(aj().rep||{}),[b.dataset.rc]:b.dataset.ri}});$('d-rel').querySelectorAll(`[data-rc="${b.dataset.rc}"]`).forEach(x=>x.setAttribute('aria-pressed',x===b))};
$('d-rek').onclick=()=>{$('d-rep').close();pinta()};
function hazAp(c,k,vu){if(k==='rep'){const L=tocanL(c);if(L.length)return linEmp(L[0],'examen',L.slice(1),vu)}if(k==='ver')return camino(c,nuevaL(c),vu);if(k==='ide')return ideas(c,vu);if(k==='med'){const x=planM(c)||(MEDIO[c.id]||[]).find(x=>D.lineas[medL(c,x).id]);return x?empiezaM(c,x,vu):aviso('Antes, aprende el primer paso.')}if(k==='jug')return $('d-jug').showModal();if(k==='mis')return misFallos(c,vu);return varia(c,vu)}
/* las aperturas que ya juegas en tus partidas, y dónde te sales */
function miasH(){const G={};for(const d of vivas())if(d.yo&&d.ape){const k=d.yo+d.ape.split(':')[0];(G[k]=G[k]||[]).push(d)}
  return ['w','b'].map(c=>{const h=Object.entries(G).filter(([k])=>k[0]===c).sort((a,b)=>b[1].length-a[1].length).slice(0,5).map(([k,L],i)=>{const v=L.filter(d=>gano(d)==='g').length,q=L.filter(d=>Number.isFinite(d.lib)),m=q.length?Math.round(q.reduce((a,d)=>a+Math.ceil((d.lib+1)/2),0)/q.length):0,n=k.slice(1),cu=CURSOS.find(x=>x.id===CUAPE[c][n])||L.map(cursoDe).find(Boolean);
    const w=Math.round(v/L.length*100);return `<button class="cosa" ${cu?`data-cu="${cu.id}"`:'disabled'}>${mini(corre(L[0].jug.slice(0,8))?.pos.at(-1)||INI,{g:c==='b',c:KC[i%5]})}<span><b>${esc(corta_(n))}</b>${L.length===1?'1 partida':L.length+' partidas'}${m?`<br>Te sales del libro en la ${m}`:''}${cu?`<u>Curso: ${esc(cu.n)}</u>`:''}</span><em class="${w>=50?'g':'p'}">${w} %</em></button>`}).join('');return h&&`<h2 class="gr">Lo que juegas con ${COLN(c)}<span>ganadas</span></h2>`+h}).join('')}
function abreCurso(c,v){const otro=curA!==c;curA=c;curV=v||null;ve('cur');if(otro)linA=-1;pintaCur()}
let linA=-1;
function pintaCur(){const c=curA,n=c.l.length,p=pasoCurso(c),aq=p[0]==='ver'?nuevaL(c):p[0]==='rep'?tocanL(c)[0]:null,fs=apD(c).fs||{};$('c-tit').textContent=c.n;$('c-sub').textContent=`${domC(c)} de ${n} pasos dominados`;$('c-ba').style.width=Math.round(prC(c)*100)+'%';
  $('c-l').innerHTML=c.l.map((l,i)=>{const x=D.lineas[l.id],s=sabe(l),ab=i===linA&&!!x,d=x&&Math.max(1,Math.round((x.prox-Date.now())/DIA)),e=fs[l.id]?`Vas por «${NFAS[fs[l.id]]}»`:!x?l===aq?'Sigues por aquí':'':x.prox<=Date.now()?'Toca repasar':(s?'Dominado':x.caja?`Te ha salido ${nivL(l)} de ${NIV_L} días`:'Aún no te sale')+`. Repaso ${d===1?'mañana':`en ${d} días`}`;
    return `<li class="paso${l===aq?' aq':''}${s?' do':x?' vi':''}${ab?' ab':''}"><button data-i="${i}"${x?` aria-expanded="${ab}"`:''}><em>${s?'<svg class="ic"><use href="#i-ok"/></svg>':i+1}</em>${miniL(l,0,{c:s?'verde':x||l===aq?'azul':'mesa'})}<span><b>${esc(l.n)}</b>${e?`<small>${e}</small>`:''}</span></button>${ab?`<div class="mas-p"><div class="tres_"><button class="go" data-ir="examen">Repasarlo</button><button data-ir="mira">Verlo otra vez</button>${desvL(c,l).length?'<button data-ir="desv">Cuando se desvía</button>':''}</div>${porques(l)}</div>`:''}</li>`}).join('');
  const a=avCurso(c),o=apD(c),f=fallosC(c).length,sal=[],fila=(k,t,q,col)=>`<button class="cosa" data-p="${k}"><i class="mini letra" data-ok="1" style="background:repeating-conic-gradient(${COLP.mesa[1]} 0 25%,${COLP.mesa[0]} 0 50%) 0 0/50% 50%"></i><span><b>${t}</b>${q}</span></button>`;for(const d of vivas()){if(sal.length>=3)break;if(d.yo!==c.c||d.fen0||d.de||cursoDe(d)!==c)continue;const x=salida(c,d);if(x&&!sal.some(y=>y.jugo===x.jugo&&y.k===x.k))sal.push(x)}
  $('c-pa').innerHTML=`<h2 class="gr">Ponla a prueba</h2>${fila('var','Partida sorpresa',`Diez jugadas sin saber qué viene. ${Math.min(NEC_V,o.v?.length||0)} de ${NEC_V} días sin fallos`,'ocre')}${desvV(c).length?fila('ide','Cuando el rival se desvía','Jugadas raras contra los pasos que ya has visto','verde'):''}${MEDIO[c.id]?fila('med','Medio juego',`Qué hacer cuando acaba la apertura. ${MEDIO[c.id].filter(x=>nMed(o,x)>1).length} de ${MEDIO[c.id].length} planes`,'rosa'):''}${f?fila('mis','Tus fallos en esta apertura',`${f===1?'1 posición':f+' posiciones'} de tus partidas, de 5 en 5`,'rojo'):''}${partC(c).length?`<h2 class="gr">En tus partidas<span>${Math.round(a.r*NEC_R)} de ${NEC_R} sin salirte</span></h2>`:sal.length?'<h2 class="gr">En tus partidas</h2>':''}${sal.map(x=>`<button class="ape" data-s="${x.d.id}" data-k="${x.k+1}"><b>Jugada ${Math.floor(x.k/2)+1}: ${esc(san(x.jugo))} y no ${esc(san(x.era))}</b><span class="mu pq">${esc(`Contra ${x.d.yo==='w'?x.d.ne:x.d.bl}. Toca para verla.`)}</span></button>`).join('')}`;
  minis($('c-l'));$('c-go').innerHTML=`<button class="pri" data-p="${p[0]}">${esc(p[0]==='ver'?`${fs[nuevaL(c).id]||vistasL(c).length?'Seguir con':'Empezar por'} el paso ${nPaso(c,nuevaL(c))}`:p[1])}</button>`}
$('c-l').onclick=e=>{const c=curA,v=curV,vu=()=>abreCurso(c,v),g=e.target.closest('[data-ir]');if(g){const l=c.l[linA],k=g.dataset.ir;return k==='examen'?linEmp(l,k,[],vu):camino(c,l,vu,k)}if(e.target.closest('.pqs'))return;const b=e.target.closest('[data-i]');if(!b)return;const i=+b.dataset.i,l=c.l[i];if(!D.lineas[l.id])return camino(c,l,vu);linA=linA===i?-1:i;pintaCur();if(linA>=0)$('c-l').querySelector('.ab').scrollIntoView({block:'nearest'})};
$('c-pa').onclick=$('c-go').onclick=e=>{const sb=e.target.closest('[data-s]');if(sb)return abre(sb.dataset.s,+sb.dataset.k);const k=e.target.closest('[data-p]')?.dataset.p,c=curA,v=curV;if(k)hazAp(c,k,()=>abreCurso(c,v))};
$('c-ch').onclick=()=>chuletaA(curA);$('d-chk').onclick=()=>$('d-cta').close();
/* el porqué de una jugada: el de esta línea o el de otra del curso que llega ahí con las mismas jugadas */
function porqL(l,i){if(l.k[i])return l.k[i];const p=l.j.slice(0,i+1).join(' '),c=CURSOS.find(c=>c.l.includes(l));for(const o of c?.l||[])if(o.k[i]&&o.j.slice(0,i+1).join(' ')===p)return o.k[i];return ''}
const vistasL=c=>c.l.filter(l=>D.lineas[l.id]).sort((a,b)=>nivL(a)-nivL(b)||D.lineas[a.id].t-D.lineas[b.id].t);
/* tus jugadas con su motivo, para leerlas de un vistazo */
const porques=l=>`<details class="pqs"><summary>Tus jugadas y su porqué</summary><ol>${l.j.map((s,i)=>(i%2===0)===(l.c==='w')?`<li><b>${esc(numera(INI,l.j.slice(0,i+1)).split(' ').at(-1).replace(/^\d+(\.|…)/,''))}</b><span>${esc(porqL(l,i))}</span></li>`:'').join('')}</ol></details>`;
function linEmp(l,modo,cola=[],vuelve=null,cam=null){N={l,modo,cola,vuelve,cam,i:0,ms:[],fallos:0,av:0,k:0};if(cam){marcaF(cam,modo);if(modo!=='examen'){N.co=corteL(cam.c,l);for(;N.i<N.co.i;N.i++)N.ms.push(juega_(fenN(),l.j[N.i]))}}N.i0=N.i;ve('lin');paso()}
const fenN=()=>N.ms.length?N.ms.at(-1).fen:INI;
function pintaN(arr){const n=N,l=n.l,u=n.ms.at(-1),fin=n.i>=l.j.length,mira=n.modo==='mira',guia=n.modo==='guia',cam=n.cam,mio=!fin&&!mira&&turno(fenN())===l.c;
  $('l-tit').textContent=l.n;$('l-sub').textContent=cam?`${l.cu}, paso ${nPaso(cam.c,l)} de ${cam.c.l.length}`:`${l.cu}${n.cola.length?`. ${n.cola.length===1?'Queda 1':`Quedan ${n.cola.length}`} más`:', repaso'}`;$('l-pr').style.transform=`scaleX(${n.i/l.j.length})`;$('l-fa').hidden=!cam;$('l-fa').innerHTML=fasH(cam,n.modo);
  const sig=mio?juega_(fenN(),l.j[n.i]):null;
  tLin.pon({fen:n.mal?n.mal.fen:fenN(),gir:l.c==='b',ult:n.mal?[n.mal.from,n.mal.to]:u?[u.from,u.to]:null,fle:sig&&!n.mal&&n.av?[{u:sig.from+sig.to,c:FL.m}]:[],ins:n.mal&&!n.otraL?{sq:n.mal.to,cls:'grave'}:null,marca:sig&&!n.mal&&!n.av&&guia&&(n.pz===n.i||!porqL(l,n.i))?[sig.from]:[],mover:mio&&!n.mal?l.c:'',quieto:arr});
  let t,p='',q='',ch='',c='';const com=l.k[n.i-1];
  if(n.mal){t=`${san(n.mal.san)} no es la de esta línea`;c=n.otraL?'':'var(--grave)';const o=n.otraC;p=o?`Es de ${o}. Aquí toca «${l.n}», de ${l.cu}. No cuenta como fallo.`:n.otraL?`También es buena, así que no cuenta como fallo. Aquí toca «${l.n}», de ${l.cu}.`:''}
  else if(mira){const co=n.co;if(n.i===n.i0&&!fin){t=l.n;p=co?.de?`Hasta aquí es igual que «${co.de.n}». Mira qué cambia ahora.`:`${l.cu}, con ${COLN(l.c)}. Mira el orden y por qué va cada pieza ahí.`;ch=chip('ava','Empezar',1)+chip('gui','Saltar')}
    else{const suya=u.color!==l.c;t=suya?`El rival juega ${san(u.san)}`:`Juegas ${san(u.san)}`;p=porqL(l,n.i-1)||(co?.k&&co.k===n.i-1&&suya?'Aquí es donde cambia.':'');ch=fin?chip('gui','Ahora tú, con ayuda',1)+chip('rep','Verlo otra vez'):chip('ava','Siguiente',1)+chip('ret','Atrás')+(suya?'':chip('porqm',`Por qué ${san(u.san)}`))}}
  else if(fin){if(guia){t=n.fallos?`Hecha, con ${n.fallos} ${n.fallos===1?'ayuda':'ayudas'}`:'Hecha a la primera';c=n.fallos?'':'var(--bien)';p=com||'';q=cam?'Ahora la línea entera, sin pistas.':'';ch=chip('exa',cam?'Ahora sin ayuda':'De memoria',1)+chip('rep','Repetir')}
    else{const ds=cam&&desvL(cam.c,l).length;t=n.fallos?`Terminada con ${n.fallos} ${n.fallos===1?'fallo':'fallos'}`:'Perfecta';c=n.fallos?'':'var(--bien)';p=com||'';q=n.info||'';ch=(cam?ds?chip('des','Y si se desvía',1):chip('fca','Terminar el paso',1):n.cola.length?chip('sig','Siguiente',1):chip('otra',n.vuelve?'Terminar':'Seguir',1))+chip('rep','Repetir')+chip('jug','Jugar desde aquí')}}
  else if(mio){const L=sig;if(guia){const w=porqL(l,n.i);t=n.av?`Es ${san(L.san)}`:'¿Qué juegas?';p=w||(n.av?'':'Mueve la pieza marcada.');q=u?`El rival ha jugado ${san(u.san)}.`:''}else{t=n.av?`Era ${san(L.san)}`:'¿Qué juegas?';p=n.av?(l.k[n.i]||''):u?`El rival ha jugado ${san(u.san)}.`:'Empiezas tú.'}ch=guia?(n.av?'':chip('ayu',n.pz===n.i||!porqL(l,n.i)?'Ver la jugada':'¿Qué pieza es?'))+chip('exa','Sin ayuda'):chip('ayu','No me acuerdo')+chip('gui','Con ayuda')}
  else{t=u?san(u.san):'Empieza el rival'}
  /* al empezar se dice qué línea toca; luego sigue escrito arriba */
  if(!mira&&!fin&&!n.mal&&!n.av&&n.i<n.i0+2){if(n.i0){if(mio)q=`Seguimos desde donde cambia. ${q}`}else{q=mio?[p,q].filter(Boolean).join(' '):'';p=`${l.cu}, con ${COLN(l.c)}. ${mio?'¿Qué juegas?':'Empieza el rival.'}`;t=l.n}}
  $('l-co').innerHTML=`<h3 style="color:${c||'inherit'}">${esc(t)}</h3>${p?`<p>${esc(p)}</p>`:''}${q?`<p class="mu">${esc(q)}</p>`:''}`;$('l-ch').innerHTML=ch+(sig&&!n.mal&&n.av?chip('porq',`Por qué ${san(sig.san)}`):'')}
/* «Míralo»: una jugada por toque; las que no llevan explicación pasan solas */
function miraN(){const n=N;if(!n||n.i>=n.l.j.length)return;const k=++n.k;n.ms.push(juega_(fenN(),n.l.j[n.i]));n.i++;pintaN();if(n.i<n.l.j.length&&!porqL(n.l,n.i-1))setTimeout(()=>{if(N===n&&n.k===k)miraN()},750)}
const juega_=(f,s)=>{const c=new Chess(f),m=c.move(s);return {...m,fen:c.fen()}};
function paso(arr){const n=N,k=++n.k,l=n.l;if(n.i>=l.j.length&&n.modo==='examen'&&!n.hecho){n.hecho=true;const x={id:l.id,caja:0,ok:0,mal:0,...(D.lineas[l.id]||{})},ya=x.caja>0&&x.prox>Date.now();
    if(n.fallos){x.mal++;x.caja=Math.max(0,x.caja-2);x.prox=Date.now()+.6*DIA;n.info='Baja de nivel y vuelve mañana. Repítela ahora si quieres.'}
    else{x.ok++;if(ya)n.info='Bien. Para subir de nivel tiene que salirte cuando toque el repaso, no el mismo día.';else{x.caja=Math.min(6,x.caja+1);x.prox=Date.now()+(INTER[x.caja]-.3)*DIA;n.info=x.caja>=NIV_L?`La sabes. Te la preguntaré dentro de ${INTER[x.caja]} días.`:`Nivel ${x.caja} de ${NIV_L}. Vuelve ${INTER[x.caja]===1?'mañana':`en ${INTER[x.caja]} días`}: si entonces te acuerdas, sube.`}}
    const cu=CURSOS.find(z=>z.l.includes(l)),nue=x.ok+x.mal===1;if(!apD(cu).ini)guarda('ajustes',{...apD(cu),ini:iniC(cu)||Plan.iso(new Date())});guarda('lineas',x);cuenta_(nue?'ape':'lin');cuenta_('eta',3);Sonido.da(n.fallos?'mal':'bien')}
  pintaN(arr);if(n.i>=l.j.length||n.modo==='mira')return;
 
  if(turno(fenN())!==l.c)setTimeout(()=>{if(N!==n||n.k!==k)return;n.ms.push(juega_(fenN(),l.j[n.i]));n.i++;n.av=0;paso()},n.i?650:500)}
function jugLin(u,arr){const n=N,s=juega_(fenN(),n.l.j[n.i]),m=juega(fenN(),[u])[0];if(!m)return;
  if(m.san===s.san){n.ms.push(m);n.i++;n.av=0;return paso(arr)}
  n.otraC=[...LINEAS].sort((a,b)=>mia(b)-mia(a)).find(x=>x.c===n.l.c&&x.cu!==n.l.cu&&x.j[n.i]===m.san&&n.ms.every((y,i)=>x.j[i]===y.san))?.cu;n.otraL=!!n.otraC||!!enLibro(m.fen);if(!n.otraL)Sonido.da('mal');n.fallos+=!n.av&&!n.otraL?1:0;n.mal=m;pintaN(arr);const k=++n.k;setTimeout(()=>{if(N!==n||n.k!==k)return;n.mal=null;n.t=(n.t===n.i)?(n.av=1,n.i):n.i;pintaN()},1300)}
$('l-ch').onclick=e=>{const b=e.target.closest('button')?.dataset.c;if(!b||!N)return;const n=N;
  if(b==='porq'){const s=juega_(fenN(),n.l.j[n.i]);return porDlg({fen:fenN(),u:detU(s),prev:n.ms.at(-1)},`${san(s.san)}, a fondo`)}
  if(b==='porqm'){const m=n.ms.at(-1);return porDlg({fen:n.ms.at(-2)?.fen||INI,u:detU(m),prev:n.ms.at(-2)},`${san(m.san)}, a fondo`)}
  if(b==='ava')return miraN();if(b==='ret'){n.k++;do{n.ms.pop();n.i--}while(n.i>n.i0&&!porqL(n.l,n.i-1));return pintaN()}
  if(b==='des')return camino(n.cam.c,n.l,n.vuelve,'desv');if(b==='fca'){N=null;return finCam(n.cam,n.vuelve)}
  if(b==='exa')linEmp(n.l,'examen',n.cola,n.vuelve,n.cam);if(b==='rep')linEmp(n.l,n.modo,n.cola,n.vuelve,n.cam);if(b==='gui')return linEmp(n.l,'guia',n.cola,n.vuelve,n.cam);if(b==='sig')linEmp(n.cola[0],n.modo==='guia'?'guia':'examen',n.cola.slice(1),n.vuelve);
  if(b==='otra'){if(n.vuelve){N=null;return n.vuelve()}const c=CURSOS.find(x=>x.l.includes(n.l));N=null;abreCurso(c,curV)}
  if(b==='ayu'&&n.modo==='guia'&&n.pz!==n.i&&porqL(n.l,n.i)){n.pz=n.i;return pintaN()}
  if(b==='ayu'&&!n.av){n.av=1;n.fallos++;pintaN()}
  if(b==='jug'){const c=cfg();N=null;empieza({jug:[...n.l.j],c:n.l.c,n:c.n,a:c.a})}};
/* ---------- apertura: siguiente paso, ideas y partida contra un rival que cambia ---------- */
let V_=null;const tVar=new Tablero($('t-var'),(u,a)=>juegaV(u,a));
/* el plan que toca: de una línea que ya has visto y que no hayas cumplido dos días */
const planM=c=>{const o=apD(c),h=Plan.iso(new Date());return o.mh===h?null:(MEDIO[c.id]||[]).filter(x=>D.lineas[medL(c,x).id]&&nMed(o,x)<2).sort((a,b)=>nMed(o,a)-nMed(o,b))[0]||null};
function pasoCurso(c,dia_){const h=Plan.iso(new Date()),o=apD(c),toca=tocanL(c),nueva=nuevaL(c),hoyN=c.l.filter(l=>{const x=D.lineas[l.id];return x&&Plan.iso(new Date(x.t))===h}).length,vis=c.l.some(l=>D.lineas[l.id]),q=o.xh!==h&&desvV(c).some(x=>nDes(o,x)<2),pm=planM(c),md=pm&&['med',`Medio juego: ${pm[1]}`,'Acabada la apertura, tres objetivos y doce jugadas contra un rival humano.'];
  if(dia_&&md&&Math.floor((inicioHoy()+DIA/2)/DIA)%4===1)return md;
  if(toca.length&&!dia_)return ['rep',`Repasar ${toca.length===1?'1 paso':toca.length+' pasos'}`,'Toca hoy: es cuando más se fija.'];
  if(nueva&&(!dia_||hoyN<2||o.fs?.[nueva.id]))return ['ver',`Paso ${nPaso(c,nueva)}: ${nueva.n}`,'Uno o dos pasos nuevos al día. Más, y se olvidan.'];
  if(vis&&q)return ['ide','Cuando el rival se desvía','El rival juega algo que no esperas. Unas veces hay castigo y otras no.'];
  if(md)return md;
  if(!dia_&&avCurso(c).v>=1&&avCurso(c).r<1)return ['jug','Jugarla en una partida','Ya te sale aquí. Ahora toca usarla de verdad.'];
  return ['var','Partida sorpresa','No sabrás qué línea sale. Mezcla las del curso, lo que te juegan tus rivales y otras de libro.']}
/* errores de tus partidas en las doce primeras jugadas de esta apertura (los encuentra el repaso rápido) */
function fallosC(c){const r=[];for(const d of vivas()){if(!d.yo||d.yo!==c.c||d.fen0||d.de)continue;const x=Informe.lee(infDe(d));if(!x)continue;const f=x.f.filter(e=>e.i<24&&e.i>3);if(f.length&&cursoDe(d)===c)for(const e of f)r.push({d,i:e.i})}return r}
async function misFallos(c,vuelve){const L=fallosC(c),X=[];if(Motor.estado!=='listo')return aviso('El motor aún no está listo.');aviso('Preparando tus posiciones…');
  for(const {d,i} of L.sort(()=>Math.random()-.5)){if(X.length>=5)break;const g=new Chess();let u=null;for(let j=0;j<i;j++)u=g.move(d.jug[j],{sloppy:true});const fen=g.fen(),id='c'+hash(fen.split(' ').slice(0,4).join(' ')),ya=D.cartas[id];if(X.some(x=>x.id===id))continue;if(ya&&!ya.borrada){X.push(ya);continue}
    const m0=g.move(d.jug[i],{sloppy:true});if(!m0)continue;const m={...m0,fen:g.fen()},[a,b]=await Promise.all([Motor.busca(fen,{depth:16,ms:900,ya:true}),Motor.busca(m.fen,{depth:16,ms:900,ya:true})]);if(vista!=='cur')return;if(!a?.best||!b)continue;const q=clasUna(Wde(a,c.c),Wde(b,c.c),a.best===m.from+m.to);if(q.drop<8)continue;const x=motivo({fen,mv:m,a,b,prev:u});
    X.push({id,fen,pv:a.pv.slice(0,8),bw:Math.round(Wde(a,c.c)*10)/10,mate:a.mate!=null&&(a.mate>0)===(c.c==='w')?Math.abs(a.mate):0,jugo:m.san,ult:u?[u.from,u.to]:null,tema:x.tema,pista:x.pista,texto:x.mejor+' '+x.que,col:c.c,pid:d.id,ply:i+1,caja:0,prox:0,ok:0,mal:0})}
  X.length?entrena(X,vuelve):aviso('Mirados con calma, esos fallos no eran para tanto.')}
/* el rival se sale de la línea con una jugada que parece normal: a veces se puede castigar y a veces hay que seguir a lo tuyo.
   DESV = [jugadas previas, jugada rara, c (hay castigo) o n (no lo hay), jugadas buenas, la que tienta] */
function ideas(c,vuelve,cam=null){const o=apD(c),h=Plan.iso(new Date()),L=(cam?desvL(c,cam.l):desvV(c)).map(x=>({x,p:nDes(o,x)+(o['xd'+x.k]===h?5:0)+Math.random()*.9})).sort((a,b)=>a.p-b.p).slice(0,cam?3:6).sort(()=>Math.random()-.5);
  if(!L.length)return aviso(desv(c).length?'Primero aprende un paso más: solo te pregunto por los que ya has visto.':'Aquí todavía no hay jugadas raras preparadas.');V_={c,vuelve,cam,q:L.map(z=>z.x),n:L.length,i:0,bien:0,h,k:0};ve('var');pregV()}
function pregV(){const v=V_,x=v.q[v.i];if(!x){const o={...apD(v.c),xh:v.h};guarda('ajustes',o);V_=null;if(v.cam)return finCam(v.cam,v.vuelve);cuenta_('ape');v.vuelve();return aviso(`${v.bien} de ${v.n} a la primera.${v.bien<v.n?' Las otras volverán.':''}`)}
  let f=INI,m=null;const H=[];for(const s of x[0].split(' ')){m=juega_(f,s);f=m.fen;H.push(m)}v.has=numera(INI,H);const r=juega_(f,x[1]),k=++v.k;Object.assign(v,{x,det:'',ya:null,ant:{fen:f,m},r,f:r.fen,fa:0,mal:null,ins:null,fle:[],fase:'rival',msg:{t:'Mueve el rival…',p:`${v.c.n}, con ${COLN(v.c.c)}.`,q:`Hasta aquí: ${v.has}.`}});pintaX(true);
  v.pev=Motor.estado==='listo'?Motor.busca(r.fen,{depth:16,ms:900,ya:true}):Promise.resolve(null);
  setTimeout(()=>{if(V_!==v||v.k!==k)return;v.fase='yo';v.msg={t:`Juega ${san(r.san)}`,p:`Ibas por «${v.cam?.l.n||deLin(v.c,x)?.n||v.c.n}» y el rival se desvía en la jugada ${Math.floor(H.length/2)+1}. ¿Qué haces?`,q:`Hasta aquí: ${v.has}.`};pintaX()},900)}
function pintaX(arr){const v=V_,u=v.mal||v.ya||(v.fase==='rival'?v.ant.m:v.r),m=v.msg;$('v-fa').hidden=!v.cam;$('v-fa').innerHTML=fasH(v.cam,'desv');$('v-tit').textContent=v.cam?v.cam.l.n:v.c.n;$('v-sub').textContent=`El rival se desvía, ${Math.min(v.i+1,v.q.length)} de ${v.q.length}`;
  tVar.pon({fen:v.mal||v.ya?u.fen:v.fase==='rival'?v.ant.fen:v.f,gir:v.c.c==='b',ult:u?[u.from,u.to]:null,ins:v.ins,fle:v.fle,mover:v.fase==='yo'&&!v.mal?v.c.c:'',quieto:arr});
  $('v-co').innerHTML=`<h3 style="color:${m.c||'inherit'}">${esc(m.t)}</h3>${m.p?`<p>${esc(m.p)}</p>`:''}${v.fase==='fin'&&v.det?'':m.q?`<p class="mu">${esc(m.q)}</p>`:''}${v.fase==='fin'?v.det||'':''}`;
  $('v-ch').innerHTML=v.fase==='fin'?chip('sigq',v.i<v.q.length-1?'Siguiente':'Terminar',1):v.fase==='yo'&&!v.mal?chip('nox','No lo sé'):''}
/* el resultado del primer intento es el que cuenta; si fallas, la misma posición vuelve al final */
function apuntaX(ok){const v=V_,x=v.x,o={...apD(v.c)};if(v.fa||x.vuelta)return;v.fa=1;if(ok){v.bien++;if(o['xd'+x.k]!==v.h)o['x'+x.k]=nDes(o,x)+1}else{o['x'+x.k]=0;v.q.push(Object.assign([...x],{k:x.k,vuelta:1}))}o['xd'+x.k]=v.h;guarda('ajustes',o);cuenta_('eta')}
/* el porqué completo cuando ya se ha resuelto */
function detX(m){const v=V_,k=v.k,x={fen:v.f,u:detU(m),prev:v.r,mia:true};if(Motor.estado!=='listo')return;v.det=detH(detC.get(detK(x)))||detE;aFondo(x).then(r=>{if(V_!==v||v.k!==k||v.fase!=='fin')return;v.det=detH(r);pintaX()})}
/* por qué es buena y, si la frase no trae ya la línea, cómo podría seguir */
const razonX=(f,ev,r)=>{const t=frase(porque(f,ev,{prev:r})),L=juega(f,ev.pv,5);return {p:t,q:/\d\.+\S/.test(t)||L.length<3?'':`Por ejemplo: ${numera(f,L)}.`}};
async function juegaX(u,arr){const v=V_,x=v.x,k=++v.k,f=v.f,m=juega(f,[u])[0];if(!m)return;v.fase='piensa';v.mal=m;v.fle=[];v.msg={t:'Comprobando…'};pintaX(arr);
  const a=await v.pev,b=a?.best===u?a:Motor.estado==='listo'?await Motor.busca(m.fen,{depth:14,ms:600,ya:true}):null;if(V_!==v||v.k!==k)return;
  const q=a&&b?a.best===u?{drop:0,cls:'best'}:clasUna(Wde(a,v.c.c),Wde(b,v.c.c),false):null,ok=x[3].includes(u)||!!q&&q.drop<(x[2]==='c'?3:5);v.mal=null;
  if(ok){apuntaX(true);v.ya=m;v.fase='fin';v.ins={sq:m.to,cls:'best'};Sonido.da('bien');const ev=a?.best===u?a:b&&{...b,best:u,pv:[u,...(b.pv||[])]};
    v.msg={t:x[2]==='c'?'Eso es: había castigo':'Eso es: aquí no había castigo',c:'var(--bien)',...(ev?razonX(f,ev,v.r):{p:`${san(m.san)} es la buena.`})};
    if(x[4]&&x[4]!==m.san&&a&&Motor.estado==='listo'){const t=juega_(f,x[4]);Motor.busca(t.fen,{depth:14,ms:500,ya:true}).then(e=>{if(V_!==v||v.k!==k||!e)return;v.msg.q=`${v.msg.q?v.msg.q+' ':''}${san(t.san)} tentaba, pero falla. ${motivo({fen:f,mv:t,a,b:e,prev:v.r}).que}`;pintaX()})}
    detX(m);return pintaX(arr)}
  apuntaX(false);v.no=(v.no||0)+1;v.mal=m;v.ins={sq:m.to,cls:q?.cls&&MAL.includes(q.cls)?q.cls:'error'};Sonido.da('mal');v.msg={t:`${san(m.san)} no`,c:'var(--grave)',p:a&&b?motivo({fen:f,mv:m,a,b,prev:v.r}).que:'Hay algo mejor.'};pintaX(arr);
  setTimeout(()=>{if(V_!==v||v.k!==k)return;v.mal=null;v.ins=null;v.fase='yo';v.msg={t:'Prueba otra',p:v.msg.p,q:`Hasta aquí: ${v.has}. Ha jugado ${san(v.r.san)}.`};pintaX()},3400)}
function noseX(){const v=V_,x=v.x,k=++v.k;apuntaX(false);const m=juega(v.f,[x[3][0]])[0];v.fase='fin';v.ya=m;v.ins={sq:m.to,cls:'best'};v.msg={t:`Era ${san(m.san)}`,p:x[2]==='c'?'Había castigo.':'No había castigo: bastaba una jugada sana.'};detX(m);pintaX();
  v.pev.then(a=>{if(V_!==v||v.k!==k||!a)return;if(a.best===x[3][0]){const z=razonX(v.f,a,v.r);v.msg.p+=' '+z.p;v.msg.q=z.q}pintaX()})}
/* partida de apertura: diez jugadas tuyas. El rival elige entre las líneas del curso, lo que te han jugado de verdad y el libro */
const TOPE_V=10;let arbolV=null;
function arbol(c){const n=vivas().length;if(arbolV?.c===c.c&&arbolV.n===n)return arbolV.m;const m=new Map();for(const d of vivas()){if(d.yo!==c.c||d.fen0||d.de)continue;let p='';for(let i=0;i<Math.min(20,d.jug.length);i++){if((i%2===0)!==(c.c==='w')){const x=m.get(p)||m.set(p,{}).get(p);x[d.jug[i]]=(x[d.jug[i]]||0)+1}p+=d.jug[i]+' '}}arbolV={c:c.c,n,m};return m}
/* cómo sigue el curso desde esta posición, aunque se haya llegado con las jugadas en otro orden */
const posF=f=>f.split(' ').slice(0,3).join(' '),mapaC=new Map();
function sigC(v,todas){let M=mapaC.get(v.c.id);if(!M){M=new Map();for(const l of v.c.l){let f=INI;l.j.forEach((s,i)=>{const k=posF(f);(M.get(k)||M.set(k,[]).get(k)).push({s,co:l.k[i],l});f=juega_(f,s).fen})}mapaC.set(v.c.id,M)}
  /* cuentan las líneas que ya has visto; si no has visto ninguna, todas */
  const n=v.ms.length,al=!todas&&v.c.l.some(l=>D.lineas[l.id]);return (M.get(posF(fenV(v)))||[]).filter(x=>!al||D.lineas[x.l.id]).map(x=>({j:{[n]:x.s},k:{[n]:x.co},l:x.l}))}
const fenV=v=>v.ms.length?v.ms.at(-1).fen:INI;
function varia(c,vuelve){V_={c,vuelve,ms:[],mias:0,fallos:0,k:0,no:0,msg:null};ve('var');turnoV()}
const pesa=L=>{let s=L.reduce((a,x)=>a+x[1],0)*Math.random();for(const x of L)if((s-=x[1])<=0)return x[0];return L[0]?.[0]};
async function rivalV(v){const f=fenV(v),C=[...new Set(sigC(v).map(l=>l.j[v.ms.length]))],P=Object.entries(arbol(v.c).get(v.ms.map(m=>m.san+' ').join(''))||{}).filter(x=>x[1]>=2),B=sigueLibro(f).slice(0,6).map(x=>[x.san,Math.sqrt(x.w)]),r=Math.random();
  const s=C.length&&(v.ms.length<(v.c.id==='ita'?5:v.c.c==='w'?3:2)||r<.45||!P.length&&!B.length)?C[Math.floor(Math.random()*C.length)]:P.length&&(r<.8||!B.length)?pesa(P):B.length?pesa(B):null;if(s){v.org=C.includes(s)?'':P.some(x=>x[0]===s)?'Esto te lo juegan tus rivales.':'';return s}
  v.org='';const u=await rival(f,2,[...v.ms.map(m=>m.fen).reverse(),INI]);return juega(f,[u])[0].san}
async function turnoV(arr){const v=V_,k=++v.k,f=fenV(v),g=new Chess(f);v.ins=null;v.fle=[];
  if(g.game_over()||v.mias>=TOPE_V)return finV();
  if(turno(f)!==v.c.c){v.fase='rival';pintaV(arr);const t=Date.now(),s=await rivalV(v);await new Promise(r=>setTimeout(r,Math.max(0,(v.ms.length?750:350)-(Date.now()-t))));if(V_!==v||v.k!==k)return;v.ms.push(juega_(f,s));return turnoV()}
  v.fase='yo';v.no=0;v.av=0;v.pev=Motor.estado==='listo'?Motor.busca(f,{depth:14,ms:500,ya:true}):Promise.resolve(null);pintaV(arr)}
function pintaV(arr){const v=V_,u=v.mal||v.ms.at(-1),yo=v.fase==='yo'&&!v.mal;$('v-fa').hidden=true;$('v-tit').textContent=v.c.n;$('v-sub').textContent=v.fase==='fin'?'Terminada':`Jugada ${Math.min(TOPE_V,v.mias+1)} de ${TOPE_V}${v.fallos?`, ${v.fallos} ${v.fallos===1?'fallo':'fallos'}`:''}`;
  tVar.pon({fen:u?u.fen:INI,gir:v.c.c==='b',ult:u?[u.from,u.to]:null,ins:v.ins,fle:v.fle,mover:yo?v.c.c:'',quieto:arr});
  const m=v.msg||{t:yo?'¿Qué juegas?':'Mueve el rival…',p:v.ms.length<2?`Vas con ${v.c.n}, con ${COLN(v.c.c)}.${yo&&!v.ms.length?' Empiezas tú.':''}`:''};$('v-co').innerHTML=`<h3 style="color:${m.c||'inherit'}">${esc(m.t)}</h3>${m.p?`<p>${esc(m.p)}</p>`:''}${m.q?`<p class="mu">${esc(m.q)}</p>`:''}${yo&&v.ms.length&&v.org&&!v.mal?`<p class="mu">${esc(v.org)}</p>`:''}`;
  $('v-ch').innerHTML=v.fase==='fin'?chip('otrav','Jugar otra vez',1)+chip('segv','Seguir la partida')+chip('finv','Terminar'):yo?chip('nov','No me acuerdo')+(v.exp?chip('porq',v.exp.t):''):''}
async function juegaV(u,arr){const v=V_;if(!v||v.fase!=='yo')return;if(v.q)return juegaX(u,arr);const k=++v.k,f=fenV(v),m=juega(f,[u])[0];if(!m)return;const S_=sigC(v),n=v.ms.length,E=[...new Set(S_.map(l=>l.j[n]))],vuelta=(t,p,q,c,ms=2600)=>{v.mal=m;v.msg={t,p,q,c};pintaV(arr);setTimeout(()=>{if(V_!==v||v.k!==k)return;v.mal=null;v.ins=null;v.msg={t:'Prueba otra vez',p,q};pintaV()},ms)};
  const vale=(t,p,q,x)=>{v.exp={fen:f,mv:m,prev:v.ms.at(-1),t:`Por qué ${san(m.san)}`,...(x||{u})};v.ms.push(m);v.mias++;v.mal=null;v.msg={t,p,q,c:'var(--bien)'};turnoV(arr)};
  if(E.includes(m.san))return vale(san(m.san),S_.map(l=>l.j[n]===m.san&&l.k[n]).find(Boolean)||'');
  const nue=sigC(v,true).find(l=>l.j[n]===m.san);if(nue&&!E.length)return vale(san(m.san),`Muy bien: es de «${nue.l.n}», un paso que aún no has visto. ${nue.k[n]||''}`.trim());
  const lib=enLibro(m.fen);
  if(!lib||E.length&&n<8){v.fase='piensa';v.mal=m;v.msg={t:'Comprobando…'};pintaV(arr)}
  const a=lib?null:await v.pev,b=lib?null:await Motor.busca(m.fen,{depth:14,ms:500,ya:true});if(V_!==v||v.k!==k)return;v.fase='yo';v.mal=null;
  const q=a&&b?clasUna(Wde(a,v.c.c),Wde(b,v.c.c),a.best===u):{drop:0,cls:'ok'};
  if(q.drop>=10){v.fallos+=v.no?0:1;v.no++;v.ins={sq:m.to,cls:q.cls};Sonido.da('mal');const x=motivo({fen:f,mv:m,a,b,prev:v.ms.at(-1)});if(v.no>1)v.fle=[{u:E.length?(y=>y.from+y.to)(juega_(f,E[0])):a.best,c:FL.m}];v.exp={fen:f,a,b,mv:m,prev:v.ms.at(-1),t:'Por qué falla'};return vuelta(`${san(m.san)} falla`,x.que,v.no>1?'':x.pista,'var(--grave)',3200)}
  if(E.length&&n<8){if((v.ot=(v.otn===n?v.ot:0)+1)>1)v.fle=[{u:(y=>y.from+y.to)(juega_(f,E[0])),c:FL.m}];v.otn=n;return vuelta('Se puede jugar, pero no es esta apertura',`Aquí practicas ${v.c.n.toLowerCase()}. No cuenta como fallo.`,'','',2200)}
  vale(san(m.san),lib?'También es de libro.':q.drop>=5?`Se puede jugar, pero era mejor ${conPq(san(juega(f,[a.best])[0].san),porque(f,a,{prev:v.ms.at(-1)}))}.`:'Buena, aunque no sea la del curso.','',a&&b?{a,b}:null)}
function finV(){const v=V_,o={...apD(v.c)},h=Plan.iso(new Date()),ok=!v.fallos&&v.mias>=6;v.fase='fin';if(ok&&!(o.v||[]).includes(h)){o.v=[...(o.v||[]),h].slice(-12);guarda('ajustes',o)}cuenta_('ape');cuenta_('eta',4);Sonido.da(ok?'fin':'mal');
  const p=IDEAS[v.c.id]?.p||[];v.msg={t:ok?'Sin fallos':`${v.fallos} ${v.fallos===1?'fallo':'fallos'}`,c:ok?'var(--bien)':'',p:p.length?`A partir de aquí: ${p[Math.floor(Math.random()*p.length)]}`:'',q:ok?(o.v.length<NEC_V?`Llevas ${o.v.length} de ${NEC_V} días. Vuelve otro día: el rival cambiará.`:'Ya te apañas con esta apertura.'):'Juégala otra vez: solo cuenta si sale entera sin fallos.'};pintaV()}
$('v-ch').onclick=async e=>{const b=e.target.closest('button')?.dataset.c,v=V_;if(!b||!v)return;if(b==='porq')return v.exp&&porDlg(v.exp,v.exp.mv?`${san(v.exp.mv.san)}, a fondo`:'Por qué');if(b==='sigq'){v.i++;return pregV()}if(b==='nox')return v.fase==='yo'&&noseX();if(b==='finv'){V_=null;return v.vuelve()}if(b==='otrav')return varia(v.c,v.vuelve);
  if(b==='segv'){const c=cfg();V_=null;return empieza({jug:v.ms.map(m=>m.san),c:v.c.c,n:c.n,a:c.a})}
  if(b==='nov'&&v.fase==='yo'){const k=v.k,f=fenV(v),n=v.ms.length,L=sigC(v),s=L[0]?.j[n];const a=s?null:await v.pev;if(V_!==v||v.k!==k||!s&&!a)return;const m=s?juega_(f,s):juega(f,[a.best])[0];if(!v.no)v.fallos++;v.no++;v.exp={fen:f,u:detU(m),prev:v.ms.at(-1),t:'Por qué'};v.fle=[{u:m.from+m.to,c:FL.m}];v.msg={t:`Era ${san(m.san)}`,p:s?L[0].k[n]||'':frase(porque(f,a,{prev:v.ms.at(-1)}))};pintaV()}};
/* al cargar el libro se actualizan las partidas ya guardadas */
async function ponLibro(){try{await cargaLibro()}catch(e){return}cache.clear();viv_=null;verD++;await repasaLib();if(R)pintaRev();pinta()}
async function repasaLib(){if(!LIB)return;for(const d of vivas())if(d.lv!==2){const a=apertura(d.jug,d.fen0);d.ape=a.n;d.lib=a.k;d.lv=2;cache.delete(d.id);if(d.lista)resume(G_(d.id));guarda('partidas',d);await new Promise(r=>setTimeout(r))}}

/* ---------- chess.com (solo en la app instalada: el visor de Claude no deja conectar) ---------- */
let trayendo=false,paraCC=false,espCC=0,espera_=false;
const botCC=t=>{for(const b of document.querySelectorAll('.b-cc'))b.textContent=t||(trayendo?'Buscando…':espera_?'Esperando a chess.com…':'Buscar nuevas')};
/* chess.com da una foto de tu lista: se hace cuando alguien la pide y se repite 5 minutos justos. Pedirla sin necesidad la gasta: si acabas de
   jugar, te toca esperar a la siguiente. Por eso, mientras no hay motivo, solo se miran las estadísticas (stats), que tienen su propia foto y dicen
   a qué hora acabó tu última partida puntuada. Las dos listas (json y pgn) se guardan para cuando hay algo que traer.
   copia_ = cuándo se hizo la última foto que hemos visto de cada una. */
const DURA=303e3,copia_=(()=>{try{return JSON.parse(localStorage.getItem('aj2-copias'))||{}}catch(e){return {}}})(),otra_={},fallo_={},rev_={};let nAn=0,ultCC=0;
/* diario corto de las últimas consultas: se guarda en ajustes solo cuando una búsqueda pedida a mano acaba sin nada */
const diario=(()=>{try{return JSON.parse(localStorage.getItem('aj2-cclog'))||[]}catch(e){return []}})();
const apuntaCC=(...x)=>{diario.push([Math.round(Date.now()/1000),...x]);diario.splice(0,diario.length-60);try{localStorage.setItem('aj2-cclog',JSON.stringify(diario))}catch(e){}};
/* cuándo se hizo la foto que nos acaban de dar. Al caducar, la primera petición aún recibe la vieja y la renueva por detrás: hay que mirar otra vez a los 4 s (otra_).
   Si nada ha cambiado conserva su fecha antigua, así que una fecha vieja no significa que haya caducado. La edad exacta (Age) solo la ve la app de Android. */
function anota(k,r){nAn++;fallo_[k]=!r;const h=Date.now(),pre=copia_[k]||0,H=x=>r.headers.get(x),ed=r&&H('age')!=null?+H('age'):NaN,f=r?Date.parse(H('last-modified')||''):0;let t=h;otra_[k]=0;
  /* las copias van en cadena: puede hacer falta mirar varias veces hasta que llega la nueva, cada vez con más calma */
  const vieja=max=>{const n=rev_[k]||0;if(n>=max){rev_[k]=0;return}rev_[k]=n+1;otra_[k]=h+[4,6,10,20,40][Math.min(n,4)]*1e3},buena=x=>{rev_[k]=0;t=x};
  if(!r)buena(h-DURA+15e3);else if(ed>=0){if(ed<300)buena(h-ed*1000);else vieja(8)}else if(f>h-3e5)buena(Math.min(f,h));else if(!rev_[k]&&pre>h-3e5&&pre<=h)t=pre;else vieja(3);
  copia_[k]=t;apuntaCC(k,r?r.status||200:'fallo',Math.round((h-t)/1000),otra_[k]?1:0);try{localStorage.setItem('aj2-copias',JSON.stringify(copia_))}catch(e){}}
/* cuándo merece la pena pedir cada lista: al caducar su foto y nunca pegada a una recién hecha de la otra, que diría lo mismo */
const caduca=k=>otra_[k]||(copia_[k]||0)+DURA,tocaCC=k=>otra_[k]||Math.max(caduca(k),(copia_[k==='pgn'?'json':'pgn']||0)+4e4);
const usuCC=()=>(aj().usuario||'').trim().toLowerCase(),basesCC=()=>NATIVA?['cc/']:['https://api.chess.com/pub/player/'];
/* una petición con dos reintentos cortos: al volver de otra app la conexión tarda un momento en despertar */
async function red_(p){let u;for(let i=0;i<3;i++){for(const b of basesCC()){try{const r=await fetch(b+p,{cache:'no-store'});if(r.status<500)return r;u=r}catch(e){u=null}}if(i<2)await new Promise(r=>setTimeout(r,900*(i+1)))}return u}
/* fin de la última partida puntuada, según las estadísticas */
const TIPOS={chess_rapid:'rapid',chess_blitz:'blitz',chess_bullet:'bullet',chess_daily:'daily'};let statU=0,statV=0;
const ultima_=()=>Object.values(D.partidas).reduce((m,d)=>(d.tc||d.borrada)&&d.alta>m?d.alta:m,0),debe=()=>statU>ultima_()+5e3;
async function miraStats(){const u=usuCC();if(!u)return;try{const r=await red_(encodeURIComponent(u)+'/stats');if(!r?.ok)throw 0;const j=await r.json(),no=aj().ccno||[];statU=Math.max(0,...Object.entries(TIPOS).filter(([,t])=>!no.includes(t)).map(([k])=>(j[k]?.last?.date||0)*1000));anota('stats',r)}catch(e){anota('stats')}}
/* mete en la app las partidas de un mes (json de chess.com). Devuelve las nuevas */
async function entraCC(J){const no=aj().ccno||[],ids=[];
  for(let i=0;i<J.length&&!paraCC;i++){const j=J[i];if(j.rules!=='chess'||!j.pgn||no.includes(j.time_class))continue;if(i%5===0)await new Promise(r=>setTimeout(r));
    const url=/^https:\/\/www\.chess\.com\//.test(j.url||'')?j.url:'';if(url&&urls_().has(url))continue;
    const p=lee(j.pgn);if(!p)continue;const r=nueva(p,{auto:true,alta:(j.end_time||0)*1000||Date.now(),tc:j.time_class,url});if(!r.rep)ids.push(r.id);else{const d=D.partidas[r.id];if(d&&!d.borrada&&url&&d.url&&d.url!==url)guarda('partidas',{...d,url})}}
  return ids}
/* las que ya están no hace falta leerlas otra vez: un mes con muchas partidas tardaba segundos */
const urls_=()=>{const n=Object.keys(D.partidas).length;if(urls_.n!==n){urls_.n=n;urls_.s=new Set(Object.values(D.partidas).filter(d=>d.url&&d.ck).map(d=>d.url))}return urls_.s};
const avisaCC=n=>aviso(n===1?'1 partida nueva de chess.com':`${n} partidas nuevas de chess.com`);
async function pgnCC(){
  const u=usuCC(),q=encodeURIComponent(u)+mesCC()+'/pgn',no=aj().ccno||[],ids=[];if(!u)return ids;let t='';
  const r0=await red_(q);if(r0?.ok){t=await r0.text();anota('pgn',r0)}else anota('pgn');
  const V=new Set(Object.values(D.partidas).map(d=>d.alta)),H=(x,k)=>new RegExp(`\\[${k} "([^"]*)"\\]`).exec(x)?.[1]||'';
  for(const x of t.replace(/\r/g,'').split(/\n(?=\[Event ")/)){const alta=Date.parse(`${H(x,'EndDate').replace(/\./g,'-')}T${H(x,'EndTime')}Z`);if(alta>ultCC)ultCC=alta;if(!(alta>0)||V.has(alta)||H(x,'Variant'))continue;
    const c=H(x,'TimeControl'),[s,m]=c.split('+').map(Number),tc=c.includes('/')?'daily':s+40*(m||0)<180?'bullet':s+40*(m||0)<600?'blitz':'rapid';if(no.includes(tc))continue;
    const p=lee(x),l=H(x,'Link');if(!p)continue;const r=nueva(p,{auto:true,alta,tc,url:/^https:\/\/www\.chess\.com\//.test(l)?l:''});if(!r.rep)ids.push(r.id)}
  if(ids.length){pinta();cuentaFondo();avisaCC(ids.length)}return ids}
/* la tarea de fondo de Android deja aquí las partidas que encontró con la app cerrada */
async function guardadasCC(){if(!NATIVA||!usuCC())return;try{const r=await fetch('cc/guardado',{cache:'no-store'});if(!r.ok)return;const j=await r.json();if(j.u!==usuCC())return;const ids=await entraCC(j.games||[]);if(ids.length){apuntaCC('fondo',ids.length);pinta();cuentaFondo();avisaCC(ids.length);repasaNuevas(ids)}}catch(e){}}
const repasaNuevas=async ids=>{for(const id of ids.sort((a,b)=>D.partidas[b].alta-D.partidas[a].alta).slice(0,5))await analiza(id)};
/* la verdad de lo que pasa: si no deja conectar, si la partida consta pero aún no está en la lista, o si estás al día */
const hora_=t=>{const d=new Date(t),h=d.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});return t>=inicioHoy()?`hoy a las ${h}`:`el ${d.getDate()}/${d.getMonth()+1} a las ${h}`},de_h=t=>hora_(t).replace(/^el /,'');
const estadoCC=()=>fallo_.json&&fallo_.pgn!==false?`No consigo conectar con chess.com.${NATIVA?' También puedes compartir la partida desde chess.com con «Ajedrez».':''}`:debe()?`chess.com ya cuenta tu partida de ${de_h(statU)}, pero todavía no la da en su lista.`:ultCC||ultima_()?`Estás al día: la última que da chess.com es la de ${de_h(Math.max(ultCC,ultima_()))}.`:'chess.com no da ninguna partida.';
/* mira cada lista justo cuando puede traer algo nuevo. a: lo ha pedido la persona; hasta: qué se espera, si es algo concreto; muda: sin analizar después */
async function esperaCC({a=false,hasta=null,muda=false}={}){
  if(!SOLO||!usuCC())return false;const k=++espCC,V=new Set(vivas().map(d=>d.id)),hay=hasta||(()=>vivas().some(d=>d.url&&!V.has(d.id))),t0=Date.now(),fin=t0+(a||debe()?11:6)*6e4;let dicho=!a,ult=0;if(a){espera_=true;botCC()}
  /* una foto hecha después de empezar a buscar ya dice la verdad: si no trae nada, no hay nada, y se deja de gastar la otra */
  const f=q=>!otra_[q]&&fallo_[q]===false&&(copia_[q]||0)>t0-8e3;
  while(!hay()){if(!hasta&&!debe()&&(a?f('json')&&(f('pgn')||f('stats')):f('json')||f('pgn')))break;
    if(a&&!hasta&&f('json')&&tocaCC('stats')<=Date.now()&&!f('stats')&&caduca('stats')<=Date.now()){await miraStats();if(espCC!==k)return hay();continue}
    const q=tocaCC('json')<=tocaCC('pgn')?'json':'pgn',t=tocaCC(q)-Date.now();
    if(t>1500){if(Date.now()+t>fin)break;if(!dicho&&!otra_[q]){dicho=true;const T=new Date(tocaCC(q)+3e3).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit',second:'2-digit'});aviso(fallo_[q]?`${estadoCC()} Sigo probando.`:`chess.com solo renueva su lista cada 5 minutos. La siguiente sale a las ${T} y la miro yo sola.`,6000)}}
    await new Promise(r=>setTimeout(r,Math.max(trayendo?500:ult&&Date.now()-ult<3e3?3e3:0,Math.min(t,5000))));if(espCC!==k)return hay();if(document.visibilityState!=='visible')break;
    if(trayendo||tocaCC(q)>Date.now())continue;ult=Date.now();
    if(q==='json')await traeCC({muda});else{const L=await pgnCC();if(!muda)repasaNuevas(L)}
    if(espCC!==k)return hay()}
  espera_=false;botCC();if(a&&!hasta&&!hay()&&document.visibilityState==='visible'){aviso(estadoCC(),6000);guarda('ajustes',{id:'ccdiag',l:diario.slice(-40),dice:estadoCC(),app:NATIVA?NATIVA.version():'web'})}return hay()}
const mesCC=()=>{const h=new Date();return `/games/${h.getUTCFullYear()}/${String(h.getUTCMonth()+1).padStart(2,'0')}`};
async function pideCC(p){const r=await red_(p);if(r?.status===404)throw new Error('nousu');if(r?.status===429)throw new Error('muchas');
  if(r?.ok&&/json/.test(r.headers.get('content-type')||'')){const j=await r.json();if(p.endsWith(mesCC()))anota('json',r);return j}
  if(p.endsWith(mesCC()))anota('json');throw new Error('red')}
const FALLOCC={nousu:'chess.com no encuentra ese usuario.',muchas:'chess.com pide esperar un poco. Prueba en un minuto.',red:'No consigo conectar con chess.com. En Añadir puedes descargar el mes en un archivo.'};
/* a: lo ha pedido la persona. todo: el historial completo; si no, desde el último mes traído (o los 3 últimos la primera vez) */
async function traeCC({a=false,todo=false,muda=false}={}){
  const u=usuCC();if(!SOLO)return;if(trayendo){if(a)paraCC=true;return}if(!u){if(a)abreAj();return}
  trayendo=true;paraCC=false;const n0=nAn;botCC();const ids=[];
  try{
    const cc=aj().cc,sig=cc?.u===u?cc.mes:'',este=mesCC().slice(7),dir=!todo&&!!sig&&sig<=este;
    /* con el historial ya traído se va directo a los meses que faltan, sin pedir antes el índice */
    const M=dir?(()=>{const r=[];let [y,m]=sig.split('/').map(Number);for(let i=0;i<240;i++){const x=`${y}/${String(m).padStart(2,'0')}`;r.push(x);if(x>=este)break;if(++m>12){m=1;y++}}return r})():((await pideCC(encodeURIComponent(u)+'/games/archives')).archives||[]).map(m=>/\/games\/(\d{4}\/\d{2})$/.exec(m)?.[1]).filter(Boolean);
    const L=(todo?M:sig?M.filter(m=>m>=sig):M.slice(-3)).reverse();
    for(let k=0;k<L.length&&!paraCC;k++){
      if(L.length>1)botCC(`Mes ${k+1} de ${L.length}. Parar`);
      const J=(await pideCC(encodeURIComponent(u)+'/games/'+L[k]).catch(e=>{if(dir&&e.message==='nousu')return {};throw e})).games||[];if(k===0)ultCC=J.reduce((m,j)=>Math.max(m,(j.end_time||0)*1000),ultCC);
      const x=await entraCC(J);ids.push(...x);if(x.length)pinta()}
    if(!paraCC&&M.length&&(cc?.u!==u||cc.mes!==M.at(-1)))ponAj({cc:{u,mes:M.at(-1)}});
    if(ids.length)avisaCC(ids.length);else if(a)setTimeout(()=>esperaCC({a:true}))
  }catch(e){if(a){if(e.message==='nousu'||e.message==='muchas')aviso(FALLOCC[e.message]);else setTimeout(()=>esperaCC({a:true}))}if(nAn===n0)anota('json')}
  if(nAn===n0)anota('json',{headers:new Headers()});trayendo=false;if(ids.length)espera_=false;botCC();if(ids.length){pinta();cuentaFondo()}
  if(!muda)await repasaNuevas(ids);
}
for(const b of document.querySelectorAll('.b-cc')){b.hidden=!SOLO;b.onclick=()=>traeCC({a:true})}
document.querySelectorAll('[data-solo]').forEach(x=>x.hidden=!SOLO);document.querySelectorAll('[data-visor]').forEach(x=>x.hidden=SOLO);
$('a-todo').onclick=()=>{$('d-aj').close();const t=setInterval(()=>{if(!trayendo){clearInterval(t);traeCC({a:true,todo:true})}},200)};
const pintaRit=()=>document.querySelectorAll('#a-rit button').forEach(b=>b.setAttribute('aria-pressed',!(aj().ccno||[]).includes(b.dataset.k)));
$('a-rit').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(!k)return;const s=new Set(aj().ccno||[]);s.has(k)?s.delete(k):s.add(k);ponAj({ccno:[...s]});pintaRit()};
/* al volver tras un minuto o más fuera puede que hayas jugado: se pide la lista, que estará sin gastar. Con la app delante solo se miran las estadísticas */
if(SOLO){let fuera=0;document.addEventListener('visibilitychange',async()=>{if(document.visibilityState!=='visible'){fuera=Date.now();return}if(Date.now()-fuera>6e4||espera_){await guardadasCC();esperaCC({a:espera_})}});
  setInterval(async()=>{if(document.visibilityState!=='visible'||trayendo||!lista_||!usuCC()||caduca('stats')>Date.now())return;await miraStats();if(debe()&&statV!==statU){statV=statU;esperaCC({hasta:()=>!debe()})}},15e3)}

/* ---------- copia de seguridad: también sirve para pasar los datos del artifact a la app ---------- */
const copia=()=>JSON.stringify({ajedrez:1,...D});
$('a-sal').onclick=async()=>{const h=new Date(),n=`ajedrez-${h.getFullYear()}-${String(h.getMonth()+1).padStart(2,'0')}-${String(h.getDate()).padStart(2,'0')}.json`,b=new Blob([copia()],{type:'application/json'});
  try{if(NATIVA)NATIVA.guarda(n,await b.text());else if(SOLO){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
    else{const d=await window.claude.use('downloads');if(!d)throw 0;await d.save({filename:n,data:b})}}catch(e){if(e?.code!=='cancelled')aviso('No he podido guardar la copia.')}};
$('a-ent').onclick=()=>$('a-inp').click();
$('a-inp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const x=JSON.parse(await f.text());if(x.ajedrez!==1)throw 0;let n=0;
    for(const k in D){const ds=Object.entries(x[k]||{}).filter(([id,d])=>d&&d.id===id&&/^[\w.-]+$/.test(id)&&(k!=='partidas'||Array.isArray(d.jug))&&(d.t||0)>(D[k][id]?.t||0)).map(z=>z[1]);if(ds.length){await graba(k,ds);if(k==='partidas')n=ds.length}}
    cache.clear();viv_=null;verD++;aplicaAj();$('a-usu').value=aj().usuario||'';pintaNot();pintaRit();pinta();aviso(`Copia recuperada: ${n===1?'1 partida':n+' partidas'}.`)}
  catch(x){aviso('Ese archivo no es una copia de esta app.')}};

/* ---------- ¿qué amenaza?: marcar lo que el rival puede ganar y después jugar ---------- */
let AM=null;const NEC_A=16,bienA=o=>[...(o.u||'')].filter(x=>x==='1').length,tAme=new Tablero($('t-ame'),(u,a)=>juegaA(u,a));
/* posición tuya sin jaque: con una a tres piezas que el rival gana (o mate en una), o con todo a salvo */
async function posA(){
  if(AM?.e.pen&&Math.random()<.7){const x=posF_();if(x)return x}
  const L=vivas().filter(d=>d.yo&&d.jug.length>20&&!d.de),al=n=>Math.floor(Math.random()*n),con=Math.random()<.7;let res=null;
  if(L.length<5){const E=(await Plan.carga()).defiende||[];for(let i=0;i<40&&!res;i++){const x=E[al(E.length)];res=mideA(x.fen,x.ult,'','con')}return res}
  for(let i=0;i<120;i++){if(i%8===7)await new Promise(r=>setTimeout(r));const d=L[al(L.length)],k=8+al(d.jug.length-9),c=new Chess(d.fen0||INI);let u=null;for(let j=0;j<k;j++){u=c.move(d.jug[j],{sloppy:true});if(!u)break}
    if(!u||c.turn()!==d.yo||c.game_over())continue;const x=mideA(c.fen(),[u.from,u.to],`De tu partida contra ${d.yo==='w'?d.ne:d.bl}`,i>90?'da igual':con?'con':'sin');if(x)return x}
  return null}
/* pensar antes de mover: la posición justo antes de un error tuyo de verdad. Rotan para que no se repitan */
let errP=null;function posF_(){const V=vivas(),n=V.length+Object.keys(D.ajustes).length;if(errP?.n!==n){const L=[];for(const d of V){if(!d.yo||d.de||d.fen0)continue;const s=d.yo==='w'?0:1,F=d.lista?(d.fallos||[]).filter(f=>f[1]!=='imp').map(f=>f[0]):(Informe.lee(infDe(d))?.f||[]).map(f=>f.i);for(const i of F)if(i%2===s&&i>7)L.push([d,i])}errP={n,L}}
  const u=AM.vis=AM.vis||new Set(),L=errP.L;for(let i=0;i<40&&L.length;i++){const z=L[Math.floor(Math.random()*L.length)],[d,k]=z;if(u.has(d.id+k))continue;u.add(d.id+k);const c=new Chess();let m=null;for(let j=0;j<k;j++){m=c.move(d.jug[j],{sloppy:true});if(!m)break}if(!m)continue;const x=mideA(c.fen(),[m.from,m.to],`De tu partida contra ${d.yo==='w'?d.ne:d.bl}`,'da igual');if(x){x.jugo=d.jug[k];return x}}return null}
function mideA(fen,ult,de,tipo){if(jaque(fen))return null;const c=turno(fen),riv=otro(c),C=colgadas(fen,riv),m1=mate1(fen,riv),T=tabl(fen),obj=C.filter(x=>x.v>=2).map(x=>x.sq);if(Math.abs(mater(fen))>12)return null;
  const rey=Object.keys(T).find(q=>T[q].t==='k'&&T[q].c===c);if(m1)obj.push(rey);if(obj.length>3)return null;if(tipo==='con'&&!obj.length)return null;
  if(tipo==='sin'){if(C.length||m1)return null;if(!Object.keys(T).some(q=>T[q].c===riv&&T[q].t!=='k'&&ataca(T,q).some(s=>T[s]?.c===c&&T[s].t!=='p')))return null}
  return {fen,ult,de,c,riv,C,m1,obj,rey,T}}
function practicaA(e,n,vuelve){AM={e,n,i:0,bien:0,vuelve};ve('ame');sigA()}
async function sigA(){const a=AM;if(a.i>=a.n){AM=null;a.vuelve();return aviso(`${a.bien} de ${a.n} del todo bien.`)}
  Object.assign(a,{x:null,det:'',marL:[],rev:0,sel:new Set(),fase:'marca',msg:null,k:(a.k||0)+1});const k=a.k;$('m-tit').textContent=a.e.n;$('m-co').innerHTML='<h3>Buscando una posición tuya…</h3>';$('m-ch').innerHTML='';
  let x=null,ev=null;for(let t=0;t<6;t++){x=await posA().catch(()=>null);if(AM!==a||a.k!==k)return;if(!x)break;ev=Motor.estado==='listo'?await Motor.busca(x.fen,{depth:14,ms:450,ya:true}):null;if(AM!==a||a.k!==k)return;if(!ev)break;const w=Wde(ev,x.c);if(w>12&&w<93)break}
  if(!x){AM=null;a.vuelve();return aviso('Necesito alguna partida tuya para este ejercicio.')}a.x=x;a.ev=ev;pintaA()}
function pintaA(arr){const a=AM,x=a.x;if(!x)return;const f=a.fase;$('m-sub').textContent=`${a.i+1} de ${a.n}${a.e.pen?`. Paso ${f==='marca'?1:f==='revisa'?3:f==='fin'?3:2} de 3`:''}${x.de?'. '+x.de:''}`;
  tAme.pon({fen:a.mv?a.mv.fen:x.fen,gir:x.c==='b',ult:a.mv?[a.mv.from,a.mv.to]:x.ult,marca:f==='marca'?[...a.sel]:f==='revisa'?[...a.sel2]:[],fle:a.fle||[],ins:a.ins,mover:f==='mueve'?x.c:'',toca:f==='marca'||f==='revisa'?tocaA:null,quieto:arr});
  const m=a.msg||{t:'¿Qué te puede ganar el rival?',p:`Juegas con ${COLN(x.c)}. Toca tus piezas en peligro. Si te amenaza mate, toca tu rey. Puede que no haya nada.`};
  $('m-co').innerHTML=`<h3 style="--c:${m.c||'inherit'};color:var(--c)">${esc(m.t)}</h3>${(m.L||[]).map(t=>`<p>${esc(t)}</p>`).join('')}${m.p?`<p>${esc(m.p)}</p>`:''}${f==='fin'?a.det||'':''}`;
  $('m-ch').innerHTML=f==='marca'?chip('ok',a.sel.size?`Comprobar (${a.sel.size})`:'No hay nada en peligro',1):f==='revisa'?chip('ok2',a.sel2.size?`Comprobar (${a.sel2.size})`:'Es segura, la juego',1)+chip('otraj','Cambiar de jugada'):f==='fin'?chip('sig',a.i<a.n-1?'Siguiente':'Terminar',1):''}
function tocaA(q){const a=AM,re=a.fase==='revisa',p=(re?tabl(a.mv.fen):a.x.T)[q],S=re?a.sel2:a.sel;if(!p||p.c!==a.x.c)return;S.has(q)?S.delete(q):S.add(q);pintaA()}
/* por qué se pierde esa pieza, comprobado con la captura hecha */
function porA(x,q){if(q===x.rey&&x.m1)return `Tu rey: el rival amenaza ${san(x.m1.san)}, mate.`;const h=x.C.find(y=>y.sq===q),c=new Chess(flipT(x.fen));c.move({from:h.de,to:q,promotion:'q'});const def=legales(c.fen()).some(m=>m.to===q);
  return `${cap(de_(h.t,q))}: ${lo_(h.t)} ataca ${de_(h.por,h.de)}${!def?` y nadie ${lo_(h.t)} defiende`:VAL[h.por]<VAL[h.t]?', que vale menos':' y en el cambio pierdes más de lo que ganas'}.`}
$('m-ch').onclick=e=>{const b=e.target.closest('button')?.dataset.c,a=AM;if(!b||!a?.x)return;if(b==='otraj'){a.mv=null;a.fase='mueve';a.fle=[];a.msg={t:'Elige otra',p:'Mira jaques, capturas y amenazas: primero las tuyas y luego las suyas.'};return pintaA()}if(b==='ok2')return revisaA();if(b==='sig'){a.i++;a.mv=a.ins=null;a.fle=[];return sigA()}
  const x=a.x,fal=x.obj.filter(q=>!a.sel.has(q)),sob=[...a.sel].filter(q=>!x.obj.includes(q)&&!x.C.some(y=>y.sq===q));a.ok1=!fal.length&&!sob.length;Sonido.da(a.ok1?'bien':'mal');
  a.fle=x.obj.map(q=>({u:q===x.rey&&x.m1?x.m1.from+x.m1.to:x.C.find(y=>y.sq===q).de+q,c:FL.r}));
  a.msg={t:a.ok1?x.obj.length?'Lo has visto todo':'Eso es: todo a salvo':fal.length?`Te faltaba${fal.length>1?'n '+fal.length:' una'}`:'Eso no corre peligro',c:a.ok1?'var(--bien)':'var(--grave)',L:[...x.obj.map(q=>porA(x,q)),...sob.slice(0,2).map(q=>q===x.rey?'Tu rey no tiene ningún mate en una en contra.':`${cap(de_(x.T[q].t,q))}: el rival no gana nada capturándol${FEM[x.T[q].t]?'a':'o'}.`)],p:a.ev?x.obj.length?'Ahora juega algo que lo resuelva, o algo mejor.':a.e.pen?'Ahora elige jugada. Todavía no cuenta: luego la repasas.':'Ahora juega tu mejor jugada.':''};
  a.marL=a.ok1?[]:a.msg.L;a.fase=a.ev?'mueve':'fin';if(!a.ev)notaA(a.ok1);pintaA()};
function notaA(ok){const a=AM,o=conDia(etD(a.e));if(ok)a.bien++;o.u=((ok?'1':'0')+(o.u||'')).slice(0,20);guarda('ajustes',o);cuenta_('eta')}
/* paso 3: tu jugada está puesta, pero no soltada. ¿Qué te gana el rival ahora? */
function repasaA(u,arr){const a=AM,x=a.x,m=juega(x.fen,[u])[0];if(!m)return;const c=new Chess(m.fen);a.mv=m;a.fle=[];if(c.game_over())return juegaA(u,arr);
  a.fase='revisa';a.sel2=new Set();a.pb=a.ev.best===u?Promise.resolve(a.ev):Motor.busca(m.fen,{depth:14,ms:600,ya:true});a.msg={t:`Antes de soltarla: ${san(m.san)}`,p:'¿Qué te puede ganar el rival ahora? Toca esas piezas, o tu rey si hay mate. Si no hay nada, juégala.'};pintaA(arr)}
async function revisaA(){const a=AM,x=a.x,m=a.mv,k=a.k,u=m.from+m.to+(m.promotion||'');a.fase='piensa';pintaA();const b=await a.pb;if(AM!==a||a.k!==k||a.mv!==m)return;
  const q=b?clasUna(Wde(a.ev,x.c),Wde(b,x.c),a.ev.best===u):{drop:0},mal=q.drop>=10,gana=m.captured?VAL[m.captured]:0,m1=mate1(m.fen,x.riv),C=colgadas(m.fen,x.riv),T=tabl(m.fen),rey=Object.keys(T).find(z=>T[z].t==='k'&&T[z].c===x.c),pel=C.filter(z=>z.v>=2),dic=[...a.sel2],bien=dic.filter(z=>z===rey?m1:C.some(y=>y.sq===z)),sob=dic.filter(z=>!bien.includes(z));
  if(mal&&(bien.length||dic.length&&!pel.length&&!m1)){const z=bien[0];a.rev++;a.mv=null;a.fase='mueve';Sonido.da('bien');a.msg={t:'Bien visto: no la sueltes',c:'var(--bien)',L:[motivo({fen:x.fen,mv:m,a:a.ev,b}).que],p:a.rev>1?'Busca otra. Fíjate en qué pieza tuya sufre y empieza por ahí.':'Busca otra jugada.'};return pintaA()}
  a.ok3=!mal&&!sob.length;a.no3=mal?`Al repasarla tenías que ver el peligro.`:sob.length?`${sob[0]===rey?'Tu rey':cap(de_(T[sob[0]].t,sob[0]))} no corría peligro.`:pel.length&&!dic.length&&pel[0].v>gana?`Te pueden capturar ${de_(pel[0].t,pel[0].sq)}, pero tienes compensación.`:'';return juegaA(u)}
async function juegaA(u,arr){const a=AM;if(a.e.pen&&a.fase==='mueve')return repasaA(u,arr);const x=a.x,k=a.k,m=juega(x.fen,[u])[0];if(!m)return;a.mv=m;a.fle=[];a.fase='piensa';a.msg={t:'Comprobando…'};pintaA(arr);
  const c=new Chess(m.fen),b=c.game_over()?{term:c.in_checkmate()?(c.turn()==='w'?0:100):50}:a.ev.best===u?a.ev:await Motor.busca(m.fen,{depth:14,ms:600,ya:true});if(AM!==a||a.k!==k)return;
  const q=b?clasUna(Wde(a.ev,x.c),Wde(b,x.c),a.ev.best===u):{drop:0,cls:'ok'},mal=q.drop>=10,B=juega(x.fen,a.ev.pv,1)[0],mj=B&&a.ev.best!==u?`Lo mejor era ${conPq(san(B.san),porque(x.fen,a.ev))}.`:'';
  a.fase='fin';a.ins={sq:m.to,cls:q.cls};if(mj)a.fle=[{u:a.ev.best,c:FL.m}];
  a.msg=mal?{t:`${san(m.san)} no basta`,c:'var(--grave)',L:[motivo({fen:x.fen,mv:m,a:a.ev,b}).que],p:mj}:{t:a.ev.best===u?'La mejor jugada':'Buena jugada',c:'var(--bien)',p:a.ev.best===u?frase(porque(x.fen,a.ev)):mj};
  if(Motor.estado==='listo'){a.msg.L=[];a.msg.p='';const X={fen:x.fen,a:a.ev,mv:m,b,mia:true,ame:true},k_=detK(X);a.det=detH(detC.get(k_))||detE;aFondo(X).then(r=>{if(AM!==a||a.k!==k||a.fase!=='fin')return;a.det=detH(r);if(!a.det)a.msg.p=mj;pintaA()})}
  if(!a.ok1)a.msg.L=[...(a.msg.L||[]),`${mal?'Y al':'La jugada vale, pero al'} marcar fallaste en esto:`,...(a.marL||[])];if(a.e.pen){const jm=a.mv&&c.game_over();if(jm)a.ok3=!mal,a.no3='';if(a.no3)a.msg.L=[...(a.msg.L||[]),a.no3];if(x.jugo&&!mal&&x.jugo!==m.san)a.msg.L=[...(a.msg.L||[]),`En la partida jugaste ${san(x.jugo)}.`]}Sonido.da(mal?'mal':'bien');notaA(a.ok1&&!mal&&(!a.e.pen||a.ok3));pintaA()}

/* ---------- repaso rápido de las partidas antiguas e informe (cuentas en informe.js) ---------- */
/* los resultados van en ajustes, un documento por mes (inf-AAAA-MM), para que móvil y PC se repartan el trabajo */
let repOn=false,repYa=false,repU=0;const sucios=new Set();
const infDe=d=>D.ajustes[Informe.MESD(d)]?.[d.id],faltaRep=d=>{const r=infDe(d);return !r||r[0]!==Informe.V||d.lista&&!r[6]};
const RANGO={rapid:0,daily:1,blitz:2,bullet:3};
const colaRep=()=>vivas().filter(d=>Informe.vale(d)&&faltaRep(d)).sort((a,b)=>!!b.lista-!!a.lista||(RANGO[a.tc]??1)-(RANGO[b.tc]??1));
/* aparte de aj().rep, que son las aperturas elegidas */
const paradoR=()=>aj().parado??aj().rep===false;
const puedeRep=()=>lista_&&Motor.estado==='listo'&&Motor.kind==='rapido'&&document.visibilityState==='visible'&&!analizando.size&&!revisando&&!trayendo&&(repYa||!paradoR()&&!['play','sol','ame'].includes(vista));
/* mientras tocas la pantalla espera, para no quitarle fuerza a lo que se mueve */
let tocado=performance.now();for(const e of ['pointerdown','keydown','scroll'])addEventListener(e,()=>tocado=performance.now(),{capture:true,passive:true});
const calma=async()=>{while(!repYa&&performance.now()-tocado<2000)await new Promise(r=>setTimeout(r,300))};
function guardaRep(){for(const k of sucios)guarda('ajustes',{...D.ajustes[k]});sucios.clear()}
async function unaRep(d){const F=await Fondo.haz('faltan',d),evs=[],b=async(f,i)=>{if(f){const e=await Motor.busca(f,{depth:10,ms:90,grupo:'fondo'});if(e)evs[i]=e}};
  if(repYa)await Promise.all(F.map(b));else for(let i=0;i<F.length;i++)if(F[i]){await calma();if(!puedeRep())return false;await b(F[i],i)}
  if(F.some((f,i)=>f&&!evs[i])||D.partidas[d.id]?.borrada)return false;const r=await Fondo.haz('corta',{id:d.id,evs});if(!r)return false;const k=Informe.MESD(d);(D.ajustes[k]=D.ajustes[k]||{id:k,t:1})[d.id]=[...r,d.lista?1:0];sucios.add(k);return true}
async function repasa(){if(repOn||!puedeRep())return;repOn=true;let n=0;
  try{const L=colaRep();for(const d of L){if(!puedeRep())break;if(D.partidas[d.id]!==d||!faltaRep(d))continue;if(!await unaRep(d))break;if(++n%15===0)guardaRep();if(vista==='progreso'&&Date.now()-repU>2500)pintaInf();await new Promise(r=>setTimeout(r,repYa?0:d.lista?30:500))}}catch(e){console.error(e)}
  repOn=false;guardaRep();if(repYa&&(!colaRep().length||document.visibilityState!=='visible'))paraRep();if(n&&vista==='progreso')pintaInf()}
function paraRep(){repYa=false;Motor.cancela('fondo');NATIVA?.despierta(false);luzR?.release?.();luzR=null;if(vista==='progreso')pintaInf()}
let luzR=null;setInterval(repasa,12000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&sucios.size)guardaRep()});
let infR='';
function pintaInf(){repU=Date.now();const T=vivas().filter(Informe.vale),box=$('p-inf');box.hidden=T.length<10;$('p-apv').hidden=!box.hidden;ponSec();if(box.hidden)return;
  const nr=k=>k==='todas'?T.length:T.filter(d=>d.tc===k).length;if(!infR)infR=nr('rapid')>=15?'rapid':'todas';
  $('p-inr').innerHTML=[['rapid','Rápidas'],['blitz','Blitz'],['bullet','Bala'],['todas','Todas']].filter(([k])=>nr(k)>=10).map(([k,t])=>`<button data-k="${k}" aria-pressed="${k===infR}">${t}</button>`).join('');
  const I=Informe.haz(T.filter(d=>infR==='todas'||d.tc===infR),d=>Informe.lee(infDe(d)));
  $('p-inl').innerHTML=I.S.map((s,i)=>`<div class="hal"><b style="background:repeating-conic-gradient(${COLP[KC[i%5]][1]} 0 25%,${COLP[KC[i%5]][0]} 0 50%) 0 0/50% 50%">${esc(s.n)}</b><div><h3>${esc(s.t)}</h3><p>${esc(s.p)}</p>${s.tr?`<div class="tram" role="img" aria-label="${esc(s.tr.filter(x=>x.n>=20).map(x=>`${x.t}: ${Math.round(x.r*100)} errores por cada 100 jugadas`).join('. '))}">${(M=>s.tr.map((x,i)=>`<span${x.r===M&&x.n>=60?' class="max"':''}><i style="height:${x.n>=20?Math.max(6,x.r/M*100):0}%"></i>${['1-10','11-20','21-30','31-40','41+'][i]}</span>`).join(''))(Math.max(.001,...s.tr.filter(x=>x.n>=60).map(x=>x.r)))}</div>`:''}${s.ir==='rem'?'<button data-ir="rem">Terminar una de esas</button>':s.ir?`<button data-ir="${s.ir}">Ir al curso</button>`:''}</div></div>`).join('')||`<p class="mu">${I.c<8?'Cuando haya unas cuantas repasadas te diré dónde fallas más.':'Nada destaca todavía con estas partidas.'}</p>`;
  $('p-ina').innerHTML=I.F.length>=2?`<h3 class="gr">Tus aperturas<span>puntos que sacas</span></h3>`+(I.F.length>8?[...I.F.slice(0,4),...I.F.slice(-4)]:I.F).map(f=>`<div class="bar" style="--w:${f.p}%;--c:${COLP[f.p>=50?'verde':'rojo'][1]}"><span>${esc(f.n)} <span class="mu pq">con ${f.c==='w'?'blancas':'negras'}, ${f.k} partidas</span></span><b>${f.p} %</b><i></i></div>`).join(''):'';
  const q=T.filter(faltaRep).length;$('p-ine').textContent=q?`Repaso rápido de tus partidas antiguas: ${T.length-q} de ${T.length}. ${repYa?'Voy a toda máquina; deja esta pantalla abierta.':paradoR()?'En pausa.':'Avanza solo mientras usas la app.'}`:`Las ${T.length} partidas están repasadas. Es un repaso rápido: para verlas jugada a jugada, ábrelas.`;
  $('p-inb').hidden=!q;$('p-inb').textContent=repYa?'Parar':'Ir más deprisa';$('p-inp').hidden=!q||repYa;$('p-inp').textContent=paradoR()?'Seguir mientras uso la app':'Pausar'}
$('p-inr').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(k){infR=k;pintaInf()}};
$('p-inl').onclick=e=>{const k=e.target.closest('button')?.dataset.ir;if(!k)return;if(k==='rem'){ve('jugar');return $('j-rem').scrollIntoView({behavior:anima_()?'smooth':'auto'})}abreCurso(CURSOS.find(c=>c.id===k),()=>ve('progreso'))};
$('p-inb').onclick=async()=>{if(repYa)return paraRep();if(Motor.estado!=='listo'||Motor.kind!=='rapido')return aviso('El motor aún no está listo.');repYa=true;NATIVA?.despierta(true);try{luzR=await navigator.wakeLock?.request('screen')}catch(e){}pintaInf();const t=setInterval(()=>{if(!repYa)return clearInterval(t);repasa()},500)};
$('p-inp').onclick=()=>{ponAj({parado:!paradoR(),...(typeof aj().rep==='boolean'?{rep:{}}:{})});pintaInf();repasa()};
/* las explicaciones cambian de versión sin volver a analizar: los temas y ejercicios guardados se ponen al día */
async function renueva(){let n=0;for(const d of vivas())if(d.lista&&d.vt!==VEX&&d.ev&&!analizando.has(d.id)){try{const x=await Fondo.haz('explica',{d,nota:NOTA});await calma();if(!x||D.partidas[d.id]!==d||analizando.has(d.id))continue;Object.assign(d,x.r);if(d.vx>=3)d.vx=VEX;d.vt=VEX;guarda('partidas',d);fichas({d},x.f);n++}catch(e){console.error(e)}await new Promise(r=>setTimeout(r))}if(n){if(R)pintaRev();pinta()}}
/* los relojes de las partidas que se trajeron antes de guardarlos: una consulta por mes, una sola vez */
let relOn=false;
async function ponRelojes(){const u=(aj().usuario||'').trim().toLowerCase();if(!SOLO||!u||relOn)return;relOn=true;
  try{const h=D.ajustes._ck?.u===u?D.ajustes._ck.m:[],F=()=>vivas().filter(d=>d.tc&&d.tc!=='daily'&&!d.ck),ME=d=>new Date(d.alta).toISOString().slice(0,7).replace('-','/');
    for(const m of [...new Set(F().map(ME))].sort().reverse()){if(h.includes(m))continue;const J=(await pideCC(encodeURIComponent(u)+'/games/'+m)).games||[],P=new Map(J.map(j=>[(j.end_time||0)*1000,j])),ds=[];
      for(const d of F()){const j=P.get(d.alta),x=j?.pgn&&relojes(j.pgn,j.time_control,d.jug.length);if(x?.ck)ds.push(Object.assign(d,x,{t:Date.now()}))}
      if(ds.length){await graba('partidas',ds);nubePronto()}h.push(m);await graba('ajustes',[{id:'_ck',t:1,u,m:h}]);await new Promise(r=>setTimeout(r,350))}
    if(vista==='progreso')pintaInf()}catch(e){}relOn=false}

/* ---------- la semana ---------- */
let semId='';
const joyas=new Map();try{for(const [k,x] of JSON.parse(localStorage.getItem('aj2-joya')||'[]'))joyas.set(k,x)}catch(e){}
function htmlSem(w,t,otra){const d=w.top&&D.partidas[w.top.id],k=d&&d.id+NOTA+d.vt,m=k&&joyas.get(k);if(d&&!joyas.has(k)){joyas.set(k,null);Fondo.haz('joya',{d,nota:NOTA}).then(x=>{if(x){joyas.set(k,x);try{localStorage.setItem('aj2-joya',JSON.stringify([...joyas].filter(z=>z[1]).slice(-4)))}catch(e){}otra()}}).catch(()=>{})}
  const Q=[],caja=(t,n,a,bien)=>`<div class="${bien==null?'ne':bien?'':'no'}"><span>${t}</span><strong>${n}</strong>${a}</div>`,co=x=>x.toFixed(1).replace('.',',');
  if(w.pre){const n=Math.round(w.pre[0]),a=w.pre[1]==null?null:Math.round(w.pre[1]);Q.push(caja('Precisión',n+' %',a==null?'de media':a===n?'igual que antes':`antes, ${a} %`,a==null||Math.abs(n-a)<2?null:n>a))}
  if(w.gra){const [n,a]=w.gra;Q.push(caja('Errores graves',co(n),`por partida${a==null?'':`<br>antes, ${co(a)}`}`,a==null||Math.abs(n-a)<.4?null:n<a))}
  const an=[w.v?anillo(w.g/w.v,COLP.verde[1],`${w.g} de ${w.v}`,'ganadas'):'',w.ses||w.ej?anillo(w.ses/7,COLP.azul[1],w.ses===1?'1 sesión':w.ses+' sesiones',w.ej===1?'1 ejercicio':w.ej+' ejercicios'):''].filter(Boolean),ct=w.tema&&cartas().filter(c=>c.tema===w.tema[0]).sort((a,b)=>a.prox-b.prox)[0];
  return `<div class="h2"><h2>${t}</h2>${w.vale?`<button class="pil" data-vale aria-expanded="${!w.pleg}">${w.pleg?'Ver todo':'Plegar'}</button>`:''}</div>${m?`<button class="joya" data-ver="${esc(d.id)}" data-ply="${m.i+1}">${mini(m.f,{g:d.yo==='b',a:m.u,c:'azul',n:5})}<span>Tu jugada de la semana<strong>${esc(m.t)}</strong>${CLS[m.cls].n}, contra ${esc(rival_(d))}</span></button>`:''}${w.pleg?'':`${an.length?`<div class="anis">${an.join('')}</div>`:''}${Q.length?`<div class="duo">${Q.join('')}</div>`:''}${w.tema?`<${ct?`button data-tema="${esc(w.tema[0])}"`:'div'} class="cosa">${ct?mini(ct.fen,{g:ct.col==='b',c:'rojo',n:4}):''}<span><b>${esc(w.tema[0])}</b>Lo que más se repite: ${w.tema[1]} veces en ${w.tema[2]===1?'1 partida':w.tema[2]+' partidas'}</span>${ct?'<svg class="ic"><use href="#i-de"/></svg>':''}</${ct?'button':'div'}>`:''}${w.sin?`<div class="cosa ya">${marca_('verde')}<span><b>${esc(w.sin)}</b>Antes te salía a menudo; esta semana, ni una vez</span></div>`:''}`}`}
/* cuadro de color con el visto */
const marca_=c=>{const [l,d]=COLP.mesa;return `<i class="mini letra" data-ok="1" style="background:repeating-conic-gradient(${d} 0 25%,${l} 0 50%) 0 0/50% 50%"><svg class="ic"><use href="#i-ok"/></svg></i>`};
const semana_=k=>Informe.semana(Informe.lunes(Date.now(),k),dias(),vivas());
function pintaSemH(){const b=$('i-sem');if(!lista_)return;const w=semana_(-1);semId=w.id;b.hidden=!(w.ses||w.Q.length);if(!b.hidden)pon_(b,htmlSem({...w,vale:1,pleg:aj().semv===w.id},'Tu semana pasada',pintaSemH))}
function pintaSemP(){let w=semana_(0),t='Esta semana';if(!w.hay){w=semana_(-1);t='La semana pasada'}$('p-sem').hidden=!w.hay;if(w.hay)pon_($('p-sem'),htmlSem(w,t,pintaSemP))}
$('i-sem').onclick=$('p-sem').onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=vista;if('vale' in b.dataset){ponAj({semv:aj().semv===semId?'':semId});return pinta()}if(b.dataset.ver)return abre(b.dataset.ver,+b.dataset.ply);entrena(cartas().filter(c=>c.tema===b.dataset.tema).sort((a,b)=>a.prox-b.prox).slice(0,8),()=>ve(v))};

const pintaAni=()=>document.querySelectorAll('#a-ani button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.k==='1')===anima_()));
$('a-ani').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(!k)return;document.documentElement.classList.toggle('quieta',k==='0');try{localStorage.setItem('aj2-ani',k)}catch(x){}pintaAni()};


/* ---------- sonido y vibración ---------- */
const temaD=()=>document.documentElement.dataset.theme||'auto',pintaTem=()=>document.querySelectorAll('#a-tem button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===temaD()));
$('a-tem').onclick=e=>{const b=e.target.closest('button');if(!b)return;ponTema(b.dataset.k);marco?.contentWindow.tema?.();try{localStorage.setItem('aj2-tema',b.dataset.k)}catch(x){}pintaTem()};
function pintaSon(){const o=Sonido.o,p=(i,v)=>document.querySelectorAll(`#${i} button`).forEach(b=>b.setAttribute('aria-pressed',+b.dataset.k===v));p('a-son',o.s);p('a-vib',o.v);$('a-vib_').hidden=!Sonido.vibra();document.querySelectorAll('#a-cua button').forEach(b=>b.setAttribute('aria-pressed',o[b.dataset.k]));$('a-cua_').hidden=!o.s&&(!o.v||!Sonido.vibra())}
$('a-son').onclick=$('a-vib').onclick=e=>{const b=e.target.closest('button');if(!b)return;const s=e.currentTarget.id==='a-son';Sonido.pon({[s?'s':'v']:+b.dataset.k});pintaSon();Sonido.da('captura',s?'s':'v')};
$('a-cua').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(!k)return;const n=!Sonido.o[k];Sonido.pon({[k]:n});pintaSon();if(n)Sonido.da(k==='m'?'mueve':'bien')};

/* ---------- progreso ---------- */
function stats(){const L=vivas().filter(d=>d.lista&&d.yo&&!d.de).sort((a,b)=>a.alta-b.alta),tem={},fas={apertura:0,medio:0,final:0};let gr=0;
  for(const d of L){const s0=d.fen0?turno(d.fen0):'w';for(const [i,cl,t,f] of d.fallos||[]){if(((i%2===0)===(s0===d.yo))&&cl!=='imp'){tem[t]=(tem[t]||0)+1;fas[f]++;if(cl==='grave')gr++}}}
  return {L,tem,fas,gr,pre:L.map(d=>d.yo==='w'?d.pw:d.pb).filter(Number.isFinite)}}
const barras=(o,n)=>{const e=Object.entries(o).sort((a,b)=>b[1]-a[1]),M=Math.max(1,...e.map(x=>x[1]));const f=([k,v],i)=>{const t=!n&&cartas().some(c=>c.tema===k);return `<${t?`button data-tema="${esc(k)}"`:'div'} class="bar" style="--w:${v/M*100}%;--c:${COLP[KC[(i+1)%5]][1]}"><span>${esc(n?n[k]:k)}</span><b>${v}</b><i></i></${t?'button':'div'}>`};return e.slice(0,5).map(f).join('')+(e.length>5?`<details class="mas"><summary>Ver los otros ${e.length-5}</summary>${e.slice(5).map(f).join('')}</details>`:'')||'<p class="mu">Ningún error registrado.</p>'};
const anillo=(x,c,t,p)=>`<p class="res_"><b>${t}</b>${p}</p>`;
let secP='res',perP='todo';
function ponSec(){document.querySelectorAll('#p-tab button').forEach(b=>b.setAttribute('aria-selected',b.dataset.s===secP));document.querySelectorAll('#v-progreso [data-de]').forEach(x=>x.classList.toggle('fuera',!x.dataset.de.split(' ').includes(secP)))}
$('p-tab').onclick=e=>{const b=e.target.closest('button');if(b){secP=b.dataset.s;ponSec();scrollTo(0,0);pintaPro()}};$('p-per').onclick=e=>{const b=e.target.closest('button');if(b){perP=b.dataset.k;pintaNum()}};
/* los números salen del resultado de todas las partidas; los que dependen del análisis dicen sobre cuántas se han contado */
function pintaNum(){const h=new Date(),t0=perP==='mes'?+new Date(h.getFullYear(),h.getMonth(),1):perP==='ano'?+new Date(h.getFullYear(),0,1):0;document.querySelectorAll('#p-per button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===perP));
  const L=vivas().filter(d=>d.yo&&!d.de&&gano(d)&&d.alta>=t0),pj=(n,t)=>n+' '+(n===1?'partida':'partidas'),fila=(t,F)=>{const n=F.length;if(!n)return '';const g=F.filter(d=>gano(d)==='g').length,x=F.filter(d=>gano(d)==='t').length,p=Math.round(g/n*100);return `<div class="nfi"><p><b>${t}</b><span>ganas el ${p} %</span></p><div class="npi" role="img" aria-label="${g} ganadas, ${x} tablas, ${n-g-x} perdidas"><i class="g" style="flex:${g}"></i><i class="t" style="flex:${x}"></i><i class="p" style="flex:${n-g-x}"></i></div><small>${pj(n)}: ${g} ganadas, ${x} tablas, ${n-g-x} perdidas</small></div>`};
  const A=L.filter(d=>d.ev?.length>6),ext=d=>{let a=100,b=0;d.ev.forEach((e,i)=>{if(!e||i<6)return;let w=W({cp:e[0],mate:e[1],...e[4]});if(d.yo==='b')w=100-w;a=Math.min(a,w);b=Math.max(b,w)});return [a,b]};let re=0,es=0;for(const d of A){const [a,b]=ext(d);if(gano(d)==='g'&&a<=20)re++;if(gano(d)==='p'&&b>=80)es++}
  pon_($('p-num'),L.length?[fila('En total',L),fila('Con blancas',L.filter(d=>d.yo==='w')),fila('Con negras',L.filter(d=>d.yo==='b')),fila('Rápidas',L.filter(d=>d.tc==='rapid')),fila('Blitz',L.filter(d=>d.tc==='blitz')),fila('Bala',L.filter(d=>d.tc==='bullet'))].join('')+(A.length?`<div class="ndo"><p><b>${re}</b>Ibas perdiendo y ganaste</p><p><b>${es}</b>Ibas ganando y perdiste</p></div><small class="mu">Contado en ${A.length===1?'la partida revisada':`las ${A.length} partidas revisadas`} de ${perP==='todo'?'siempre':perP==='ano'?'este año':'este mes'}.</small>`:''):`<p class="mu">No hay partidas tuyas ${perP==='mes'?'este mes':perP==='ano'?'este año':'todavía'}.</p>`)}
function pintaPro(){ponSec();pintaNum();pintaSemP();const s=stats(),n=s.L.length;$('p-vac').hidden=!!n;$('p-con').hidden=!n;requestAnimationFrame(()=>setTimeout(()=>{if(vista==='progreso')pintaInf()}));if(!n)return;
  const u=s.pre.slice(-10),v=s.L.filter(d=>gano(d)==='g').length,z=nivel_();$('p-cif').innerHTML=u.length?`<b>${Math.round(u.reduce((a,b)=>a+b,0)/u.length)}<small> %</small></b><span class="mu">Precisión media, ${u.length>1?`últimas ${u.length} partidas`:'una partida'}</span>`:'';
  $('p-ani').innerHTML=`<p class="res_"><b>${(s.gr/n).toFixed(1).replace('.',',')}</b>errores graves por partida</p><p class="res_"><b>${ETAPAS.filter(domina).length}</b>temas dominados, de ${ETAPAS.length}</p>`;
  $('p-tem').innerHTML=barras(s.tem);$('p-fas').innerHTML=barras(s.fas,{apertura:'Apertura (10 primeras jugadas)',medio:'Medio juego',final:'Final'});
  const g=$('g-prec'),w=g.clientWidth||340,p=s.pre.slice(-20);g.style.display=p.length<2?'none':'';if(p.length>1){const lo=Math.max(0,Math.floor((Math.min(...p)-8)/10)*10),X=i=>20+i*(w-64)/(p.length-1),Yy=q=>136-(q-lo)/(100-lo)*112,L=p.map((q,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Yy(q).toFixed(1)).join('');
  g.setAttribute('viewBox',`0 0 ${w} 150`);g.innerHTML=`<path d="${L}L${X(p.length-1)} 150L20 150Z" fill="var(--sup)"/>`+[lo,100].map(q=>`<path d="M20 ${Yy(q)}H${w-20}" stroke="var(--line)"/><text x="${w-20}" y="${Yy(q)-4}" text-anchor="end" font-size="13" fill="var(--mute)">${q}</text>`).join('')+`<path d="${L}" fill="none" stroke="var(--pri)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(p.length-1)}" cy="${Yy(p.at(-1))}" r="6" fill="var(--pri)"/>`}
  const pl=aj().plan;if(pl){$('p-plan').innerHTML=rico(pl);$('p-plan').classList.remove('mu')}$('p-pide').hidden=!sample&&!SOLO;if(!pideP)$('p-pide').textContent=sample?(pl?'Actualizar plan':'Pedir plan'):'Pedir plan en la app de Claude'}
$('p-tem').onclick=e=>{const k=e.target.closest('[data-tema]')?.dataset.tema;if(k)entrena(cartas().filter(c=>c.tema===k).sort((a,b)=>a.prox-b.prox).slice(0,8),()=>ve('progreso'))};
let pideP=false;$('p-pide').onclick=async()=>{if(pideP)return;const s=stats(),C=cartas().filter(c=>c.caja<2).slice(0,14),pet=`Eres entrenador de ajedrez. ${nivel()} Con estos datos reales de sus partidas, escribe un plan para esta semana: primero una frase con el problema principal, y luego 3 viñetas con ejercicios u hábitos concretos y cuánto tiempo dedicar. Máximo 130 palabras. Si hay pocas partidas, dilo. No inventes datos.
Partidas revisadas: ${s.L.length}. Precisión por partida: ${s.pre.join(', ')}. Errores por tema: ${JSON.stringify(s.tem)}. Por fase: ${JSON.stringify(s.fas)}. Aperturas: ${s.L.slice(-10).map(d=>d.ape).join('; ')}. Ejemplos: ${JSON.stringify(C.map(c=>[c.tema,c.texto]))}`;
  if(!sample)return comparte(pet);pideP=true;const b=$('p-pide');b.disabled=true;b.textContent='Pensando…';
  try{const r=await sample(pet,{cache:false,onText:({text})=>{$('p-plan').innerHTML=rico(text)}});ponAj({plan:r.text})}
  catch(e){$('p-plan').textContent=fallo(e)}pideP=false;b.disabled=false;pintaPro()};

/* ---------- app Android: botón atrás y lo que se comparte desde la app de chess.com (PGN o enlace) ---------- */
window.atrasApp=()=>{const d=document.querySelector('dialog[open]');if(d){d.close();return true}if(vista==='libros'&&marco?.contentWindow.atras?.())return true;if(FULL.includes(vista)){history.back();return true}if(vista!=='hoy'){ve('hoy');return true}return false};
function recogeCompartido(){
  const t=NATIVA?.compartido();if(!t)return false;
  if(t==='ir:entrenar'){alHoy();return false}
  const id=/chess\.com\/(?:[a-z]{2}\/)?(?:analysis\/)?game\/(?:(?:live|daily|rapid|blitz|bullet)\/)?(\d+)/.exec(t)?.[1],mia=()=>vivas().find(d=>d.url&&d.url.split('/').pop()===id);
  if(!id||/\n\s*1\.\s*\S/.test(t)){enlaceMes();$('d-err').textContent='';$('d-pgn').value=t;$('d-add').showModal();mete(t);return true}
  (async()=>{if(!mia()){aviso('Buscando esa partida en chess.com…');await guardadasCC();if(!mia())await traeCC({muda:true});if(!mia()){aviso(`${estadoCC()} Sigo mirando unos minutos.`);await esperaCC({a:true,hasta:()=>!!mia(),muda:true})}}const d=mia();d?abre(d.id):aviso('No encuentro esa partida entre las tuyas de estos meses.')})();return true;
}
window.alCompartir=()=>{if(lista_)recogeCompartido()};

/* ---------- app Android: avisos, copia automática y versiones nuevas ---------- */
const hoy_=()=>{const h=new Date();return `${h.getFullYear()}-${h.getMonth()+1}-${h.getDate()}`};
const av_=()=>({nuevas:true,dia:true,...aj().avisos});
/* lo que necesita la tarea de fondo para avisar sin abrir la página */
/* sesión de hoy para el recordatorio; si mañana no abres la app, vale el texto general */
function planFondo(){const d=dia(),r=Plan.racha(dias()).n;return {hecho:d.fin?d.id.slice(4):'',dia:d.id.slice(4),hora:Plan.hora(dias()),racha:r,quedan:d.fin?'':resumenDia(d)}}
function cuentaFondo(){if(!NATIVA||!lista_)return;const a=av_(),T=Object.values(D.partidas).filter(d=>d.tc).map(d=>d.alta);
  NATIVA.fondo(JSON.stringify({usuario:(aj().usuario||'').trim().toLowerCase(),visto:Math.floor((T.length?T.reduce((x,y)=>Math.max(x,y),0):Date.now())/1000),no:aj().ccno||[],nuevas:a.nuevas,dia:a.dia,plan:planFondo(),nube:claveN()&&estadoN.repo?{c:claveN(),r:estadoN.repo}:null}))}
function copiaDiaria(ya){if(!NATIVA||!lista_||!NATIVA.hayCopia()||!vivas().length)return;let u='';try{u=localStorage.getItem('aj2-copia')}catch(e){}if(!ya&&u===hoy_())return;
  if(NATIVA.copiaEn(copia())){try{localStorage.setItem('aj2-copia',hoy_())}catch(e){}if(ya)aviso('Copia automática activada.')}else aviso('No he podido hacer la copia automática. Elige otro sitio en Ajustes.')}
window.copiaElegida=()=>{copiaDiaria(true);pintaNat()};
const pintaNat=()=>{if(!NATIVA)return;const a=av_();document.querySelectorAll('#a-avi button').forEach(b=>b.setAttribute('aria-pressed',!!a[b.dataset.k]));$('a-auto').textContent=NATIVA.hayCopia()?'Quitar copia automática':'Copia automática diaria'};
$('a-avi').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(!k)return;const a=av_();a[k]=!a[k];ponAj({avisos:a});pintaNat();if(a[k])NATIVA.permiso();cuentaFondo()};
if(NATIVA){const x=/xiaomi|redmi|poco/i.test(NATIVA.marca?.()||'');$('a-bat').textContent=x?'Tu móvil retrasa los avisos para ahorrar batería. Para que lleguen a su hora, en la pantalla que se abre activa «Inicio automático» y, en «Ahorro de batería», elige «Sin restricciones».':'Si los avisos llegan tarde, abre los permisos y, en Batería, elige «Sin restricciones».';$('a-batb').onclick=()=>NATIVA.permisos?.()}
$('a-auto').onclick=()=>{if(NATIVA.hayCopia()){NATIVA.dejaCopia();pintaNat()}else NATIVA.eligeCopia('ajedrez-copia.json')};
document.querySelectorAll('[data-nat]').forEach(x=>x.hidden=!NATIVA);
if(NATIVA)document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){cuentaFondo();copiaDiaria()}});
const DESCARGA='https://raw.githubusercontent.com/marcosnp0212/Personal/claude/eloquent-albattani-px5ij9/entrenador-ajedrez/descarga/';
async function miraVersion(){if(!NATIVA)return;try{const v=await (await fetch(DESCARGA+'version.json',{cache:'no-store'})).json();
  if(Number.isInteger(v.codigo)&&v.codigo>NATIVA.version()){$('nueva-t').textContent=`Hay una versión nueva (${v.nombre}). ${v.novedades||''}`;$('nueva-a').href=DESCARGA+'ajedrez.apk';$('nueva').hidden=false}}catch(e){}}

/* ---------- progreso compartido (nube.js) ---------- */
/* la clave de GitHub y el estado de la sincronización son de cada dispositivo: no van en las copias ni en la nube */
/* Qué versión de cada archivo tiene este dispositivo. Se lee una sola vez, ANTES que los datos, y luego vive en memoria:
   así otra pestaña o un navegador que haya borrado datos nunca hace creer que aquí está todo y que se puede subir encima */
const leeN=k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},ponN=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}};
const estadoN=(()=>{try{return JSON.parse(leeN('aj2-nubee'))||{}}catch(e){return {}}})();
let nubeP=null,nubeT=0,nubeU=0,nubeOtra=false,nubeE='';
const claveN=()=>SOLO?leeN('aj2-nube'):'';
function nubePronto(){if(!lista_||!claveN())return;if(nubeP){nubeOtra=true;return}clearTimeout(nubeT);nubeT=setTimeout(nube,Math.max(6000,45000-(Date.now()-nubeU)))}
function nube(){
  if(!claveN())return Promise.resolve(false);if(nubeP)return nubeP;clearTimeout(nubeT);nubeOtra=false;nubeE='Sincronizando…';pintaNube();
  return nubeP=(async()=>{const clave=claveN(),e=estadoN;let bien=false;
    if(!D.ajustes._gen)await graba('ajustes',[{id:'_gen',t:1,g:Math.random().toString(36).slice(2)}]);
    const de=D.ajustes._gen.g+hash(clave);if(e.de!==de){for(const k in e)delete e[k];e.de=de}
    try{const r=await Nube.sincroniza({clave,e,D,aplica:(c,ds)=>graba(c,ds)});bien=true;
      if(clave===claveN())ponN('aj2-nubee',JSON.stringify(e));sinc='en este dispositivo y en tu GitHub privado';const np=vivas().length,nc=cartas().length;nubeE=`Sincronizado a las ${new Date().toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})}: ${np===1?'1 partida':np+' partidas'} y ${nc===1?'1 ejercicio':nc+' ejercicios'}.${aj().usuario?'':' Falta tu usuario de chess.com: escríbelo arriba.'}`;
      if(r.llega){aplicaAj();if(R&&!D.partidas[R.id]?.borrada)pintaRev();pinta();cuentaFondo()}
    }catch(x){nubeE=Nube.explica(x);nubeE=nubeE[0].toUpperCase()+nubeE.slice(1);sinc='en este dispositivo, sin sincronizar por ahora'}
    nubeU=Date.now();nubeP=null;pintaNube();if(nubeOtra)nubePronto();return bien})();
}
function pintaNube(){const c=claveN();$('a-nue').textContent=c?nubeE||'Conectado':'';$('a-nuc').hidden=!!c;$('a-nus').hidden=!c}
$('a-nuok').onclick=async()=>{const k=$('a-nub').value.trim();if(!/^(github_pat_|ghp_)\w+$/.test(k)){$('a-nue').textContent='Eso no parece una clave de GitHub: empieza por github_pat_.';return}
  if(nubeP)await nubeP;ponN('aj2-nube',k);const b=$('a-nuok');b.disabled=true;const ok=await nube();b.disabled=false;
  if(ok){$('a-nub').value='';aviso('Conectado. Tu progreso ya se comparte.');$('a-usu').value=aj().usuario||'';pintaRit();pintaNot()}else{const t=nubeE;ponN('aj2-nube','');pintaNube();$('a-nue').textContent=t}};
$('a-nuya').onclick=()=>nube();
$('a-nuno').onclick=()=>{ponN('aj2-nube','');ponN('aj2-nubee','');delete estadoN.de;nubeE='';sinc='solo en este dispositivo';pintaNube();aviso('Desconectado. Tus datos siguen aquí y en GitHub.')};
if(SOLO)document.addEventListener('visibilitychange',()=>{if(!lista_||!claveN())return;if(document.visibilityState==='hidden'||Date.now()-nubeU>60000)nube()});

/* ---------- arranque ---------- */
const estMotor=()=>Motor.estado==='listo'?(Motor.kind==='rapido'?`Stockfish 18 listo${Motor.workers.length>1?`, ${Motor.workers.length} hilos`:''}`:'Stockfish 18 en modo lento'):Motor.estado==='error'?'no arranca: '+Motor.error:Motor.kind==='pagina'?'cargando la versión lenta…':`cargando ${Motor.pct} %`;
Motor.onestado=()=>{$('mot').textContent=cap(estMotor().replace(/^cargando/,'Cargando el motor,'));$('mot').hidden=Motor.estado==='listo';if(R&&!G_(R.id).d.lista)pintaRev(true)};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({pgn:$('d-pgn').value,dlg:$('d-add').open,rev:R&&{id:R.id,ply:R.ply}}));
const vuelve=d=>{if(d?.pgn){$('d-pgn').value=d.pgn;if(d.dlg)$('d-add').showModal()}if(d?.rev&&D.partidas[d.rev.id]&&!D.partidas[d.rev.id].borrada)abre(d.rev.id,d.rev.ply)};
(async()=>{await cargaBD();aplicaAj();ve('hoy');minis($('v-hoy'));window.listo_=1;if(window.toq_?.isConnected)toq_.click();setTimeout(()=>NATIVA?.listo?.(),40);
  /* el motor arranca con la primera pantalla ya puesta: si no, se pelean */
  setTimeout(()=>Motor.arranca(),500);hot?.ready?hot.ready(vuelve):vuelve(hot?.data);conecta();cargaClaude();await ponLibro();lista_=true;pinta();setTimeout(cargaMEJ,900);setTimeout(()=>{renueva();cuentaFondo();copiaDiaria();miraVersion()},2500);if(claveN())await Promise.race([nube(),new Promise(r=>setTimeout(r,4000))]);await guardadasCC();if(!recogeCompartido())esperaCC();setTimeout(ponRelojes,2500)})();
if(SOLO&&!NATIVA&&'serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
