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
function ve(v){const antes=vista;if(TABS.includes(antes)&&FULL.includes(v))pos_[antes]=scrollY;if(TABS.includes(v))base=v;vista=v;for(const x of [...TABS,...FULL])$('v-'+x).hidden=x!==v;ov_();if(v==='libros')ponLibros();
  document.querySelectorAll('#i-l button').forEach(b=>b.dataset.v===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));if(v!=='rev')R=null;if(SOLO){if(v!=='hoy'){if(!history.state?.f)history.pushState({f:1},'')}else if(history.state?.f){saltaPop=true;history.back()}}
  if(TABS.includes(v)){const k=claveP();if(pint_[v]!==k)pinta()}scrollTo(0,FULL.includes(antes)&&TABS.includes(v)&&pos_[v]||0)}
document.querySelectorAll('[data-atras]').forEach(b=>b.onclick=()=>{if(vista==='sol'&&S?.vuelve){const f=S.vuelve;S=null;return f()}if(vista==='var'&&V_){const f=V_.vuelve;V_=null;return f()}if(vista==='lin'){const c=N.l.cu,f=N.vuelve;N=null;if(f)return f();return abreCurso(CURSOS.find(x=>x.n===c),curV)}if(vista==='not'&&K){const f=K.vuelve;K=null;return f()}if(vista==='ame'&&AM){const f=AM.vuelve;AM=null;return f()}if(vista==='play'&&Y?.med){const f=Y.med.vuelve;Y=null;return f()}if(vista==='cur'&&curV){const f=curV;curV=null;return f()}S=null;ve(base)});
/* una sola navegación en toda la app: el óvalo dice dónde estás y abre el índice. Las flechas salen solo donde hay jugadas que pasar */
const numY=F=>F.length?Math.ceil(F.length/2):1;
const LEC_=()=>vista==='libros'&&marco?.contentWindow.lector?.()||null;
const OVA={libros:()=>LEC_()?.pag,rev:()=>R?.vari?'Variante':R?.ply?`Jugada ${G_(R.id).mv[R.ply-1].num}`:'La partida',play:()=>Y?`Jugada ${Y.ch.fen().split(' ')[5]}`:'',sol:()=>S?`${Math.min(S.i+1,S.L.length)} de ${S.L.length}`:'',not:()=>K?K.reto?'1 minuto':`${Math.min(K.i+1,K.n)} de ${K.n}`:'',ame:()=>AM?`${AM.i+1} de ${AM.n}`:'',var:()=>V_?V_.q?`${Math.min(V_.i+1,V_.q.length)} de ${V_.q.length}`:`${Math.min(TOPE_V,V_.mias+1)} de ${TOPE_V}`:'',lin:()=>N?N.cam?`Paso ${nPaso(N.cam.c,N.l)} de ${N.cam.c.l.length}`:'Repaso':''};
function ov_(){const t=OVA[vista]?.()||SECC[vista]||SECC[base];if($('ovalo').textContent!==t)$('ovalo').textContent=t;const lc=LEC_(),r=vista==='rev'||!!lc;$('pb-a').hidden=vista==='hoy';$('pb').classList.toggle('pb-l',!!lc);$('pb-s').hidden=!r;$('pb-a').setAttribute('aria-label',lc?'Página anterior':r?'Jugada anterior':'Volver');$('pb-s').setAttribute('aria-label',lc?'Página siguiente':'Jugada siguiente');if(vista!=='rev')$('pb-a').disabled=$('pb-s').disabled=false}
const SECC={hoy:'Hoy',libros:'Libros',partidas:'Partidas',aprender:'Ejercicios',jugar:'Jugar',progreso:'Progreso'},atrasOk=()=>history.pushState({f:1},''),indice_=()=>{const r=vista==='rev',y=vista==='play'&&Y?.ms.length,lc=LEC_();$('i-c').hidden=!r&&!y&&!lc;$('d-ind').classList.toggle('con',!!(r||y||lc));$('i-cap').replaceChildren();$('r-jug').replaceChildren();$('i-rev').hidden=!r;$('i-ct').textContent=lc?lc.titulo:'Jugadas';let aq=null;if(lc)aq=lc.indice(document,$('i-cap'),()=>$('d-ind').close());if(r)indiceR();if(y)pintaJug({mv:Y.ms},1);pintaInd();$('d-ind').showModal();$('d-ind').scrollTop=0;aq||=$('r-jug').querySelector('.on');if(aq){const c=aq.closest('.jug')||$('i-c');c.scrollTop+=aq.getBoundingClientRect().top-c.getBoundingClientRect().top-c.clientHeight/2}};
$('ovalo').onclick=indice_;$('i-l').onclick=e=>{const b=e.target.closest('button');if(!b)return;$('d-ind').close();if(b.dataset.l)return b.dataset.l[0]==='c'?abreCurso(curso(b.dataset.l.slice(2)),()=>ve(base)):leeL(b.dataset.l.slice(2));if(b.dataset.v==='ajustes')return abreAj();b.dataset.v===vista?scrollTo(0,0):ve(b.dataset.v)};
/* los libros viven en su propia base de datos; aquí solo se leen el título y la página */
let LIB=[];const LB_='ajedrez-libros';
async function leeLib(){try{if(!(await indexedDB.databases()).some(d=>d.name===LB_))return LIB;const db=await new Promise((ok,ko)=>{const r=indexedDB.open(LB_);r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
  try{LIB=await new Promise((ok,ko)=>{const r=db.transaction('ficha').objectStore('ficha').getAll();r.onsuccess=()=>ok(r.result.filter(f=>!f.prep).sort((a,b)=>(b.leido||0)-(a.leido||0)||b.alta-a.alta));r.onerror=()=>ko(r.error)})}finally{db.close()}}catch(e){}return LIB}
const leyendo=()=>LIB.find(f=>f.leido&&f.sitio);
function leeL(id){ve('libros');const t=()=>{const f=marco.contentWindow?.abreLibro;f?f(id):setTimeout(t,80)};t()}
const punt=(t,d,l)=>`<button class="punt" data-l="${esc(l)}"><span>${esc(t)}</span><small>${esc(d)}</small></button>`;
function pintaInd(){const ne=toca().length,np=vivas().filter(d=>d.lista&&!d.vista).length,f=()=>pon_($('i-lib'),LIB.slice(0,3).map(f=>punt(f.titulo,f.sitio?`pág. ${f.sitio.pag}`:'','l:'+f.id)).join('')+miRep().map(c=>punt(c.n,domC(c)||vistasL(c).length?`${domC(c)} de ${c.l.length}`:'','c:'+c.id)).join(''));
  $('n-eje').textContent=ne?`${ne} por repasar`:'';const s=vivas().filter(d=>!d.lista).length;$('n-par').textContent=s?`${s} sin revisar`:'';f();leeLib().then(f)}
/* Libros: una página aparte (libros.html), que se crea la primera vez y se queda viva para no perder el sitio */
let marco=null;const TAP=['#2f5d56','#8e4a37','#3a4a6d','#56624a'];
window.Libros_={pasa:()=>{if(vista==='libros')ov_()},cursos:()=>miRep().map((c,i)=>{const n=tocanL(c).length;return {titulo:c.n,color:TAP[i%4],fen:finL(c.l[0]).split(' ')[0],negras:c.c==='b',avance:prC(c),detalle:estC(c)+(n?`. ${n} por repasar`:''),abre:()=>abreCurso(c,()=>ve('libros'))}})};
function ponLibros(){if(marco)return marco.contentWindow.repinta?.();marco=document.createElement('iframe');marco.title='Libros';marco.src='libros.html';$('v-libros').append(marco)}
document.querySelectorAll('[data-cierra]').forEach(b=>b.onclick=()=>b.closest('dialog').close());for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target===d)d.close()});
const gano=d=>d.res==='1/2-1/2'?'t':!d.yo||d.res==='*'?'':(d.res==='1-0')===(d.yo==='w')?'g':'p';
let tope=30;
function filtra(L){const q=$('q-txt').value.trim().toLowerCase(),r=$('q-res').value;return L.filter(d=>(!q||[d.bl,d.ne,d.ape,d.fecha].some(x=>String(x||'').toLowerCase().includes(q)))&&(!r||(r==='n'?!d.lista:gano(d)===r)))}
$('q-txt').oninput=$('q-res').onchange=()=>{tope=30;pinta()};$('b-mas').onclick=()=>{tope+=60;pinta()};
/* qué datos y qué día había cuando se pintó cada sección */
const pint_={},claveP=()=>[verD,lista_,NOTA,Math.floor(Date.now()/3e5)].join();let pideT=0;
function pinta(){const nd=dia().fin?0:falta_(dia()).length;$('n-due').textContent=nd?`${nd} por hacer`:'Hecho';if(!TABS.includes(vista))return;if(lista_)miraDia();pint_[vista]=claveP();({libros:()=>{},hoy:pintaHoy,partidas:pintaPar,aprender:pintaApr,jugar:pintaJ,progreso:pintaPro})[vista]()}
const finP=new WeakMap(),finD=d=>{let f=finP.get(d.jug);if(!f)finP.set(d.jug,f=finalDe(d));return f},rival_=d=>d.yo==='w'?d.ne:d.yo==='b'?d.bl:d.bl+' – '+d.ne;
const RESU={g:['Ganada','g'],p:['Perdida','p'],t:['Tablas','']},corta_=a=>String(a||'').split(':')[0].replace(/^(Sistema|Defensa|Apertura) (?!del? )/,'').replace(/^./,x=>x.toUpperCase());
const FD=[{weekday:'long',day:'numeric'},{day:'numeric',month:'long'},{day:'numeric',month:'long',year:'numeric'}].map(o=>new Intl.DateTimeFormat('es-ES',o));
function diaT(t){const d=new Date(t),h=inicioHoy(),n=Math.ceil((h-t)/DIA);if(t>=h)return 'Hoy';if(n<=1)return 'Ayer';return cap(FD[n<7?0:d.getFullYear()===new Date().getFullYear()?1:2].format(d).replace(',',''))}
const RES_L={g:'Ganaste',p:'Perdiste',t:'Tablas'};
/* la partida en una línea: verde donde ibas mejor, gris donde ibas peor */
const curP=new WeakMap();function curva(d){if(!d.ev?.length||d.ev.length<4)return '<i class="cur"></i>';let h=curP.get(d.ev);if(h)return h;const N=d.ev.length,P=d.ev.map((e,i)=>{const w=e?W({cp:e[0],mate:e[1],...e[4]}):50;return [i/(N-1)*72,26-(d.yo==='b'?100-w:w)*.24-1]}),l=P.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L');
  const k='c'+(++nCur),a=`M0 13L${l}L72 13Z`;h=`<svg class="cur" viewBox="0 0 72 26" aria-hidden="true"><clipPath id="${k}"><path d="${a}"/></clipPath><g clip-path="url(#${k})"><path d="M0 0H72V13H0Z" class="su"/><path d="M0 13H72V26H0Z" class="ba"/></g><path d="M${l}" class="li"/></svg>`;curP.set(d.ev,h);return h}let nCur=0;
function pintaPar(){const L=vivas(),F=filtra(L),pe=L.filter(d=>!d.lista).length;if(!revisando){$('b-pend').hidden=pe<2;$('b-pend').textContent=`Revisar las ${pe} pendientes`}
  $('b-mas').hidden=F.length<=tope;if(!F.length)return pon_($('lista'),`<p class="mu">${L.length?'Ninguna partida coincide.':'Aquí se guardan tus partidas: las de chess.com, las que pegues y las que juegues aquí.'}</p>`);
  const Q=[];for(const d of F){const h=new Date(d.alta),k=h.getFullYear()*400+h.getMonth()*32+h.getDate();if(Q.at(-1)?.k!==k)Q.push({k,L:[]});Q.at(-1).L.push(d)}
  if(APA.matches&&!F.some(d=>d.id===selP))selP=F[0].id;const u=!APA.matches&&(F===L||F.length===L.length)?F[0]:null,ho=u&&new Date(u.alta);if(u&&GRA.matches)selP=u.id;let n=0,h=u&&GRA.matches?`<section id="p-ver">${verP(u)}</section>`:u?`<section class="ulti"><div class="dia_ sl"><b>La última</b><span>${diaT(u.alta)}${u.url?`, ${ho.getHours()}:${String(ho.getMinutes()).padStart(2,0)}`:''}</span></div><div class="ud"><button class="port" data-id="${esc(u.id)}" aria-hidden="true" tabindex="-1">${mini(finD(u),{g:u.yo==='b'})}</button><div><h2>${esc(rival_(u))}</h2><p>${esc([[RESU[gano(u)]?.[0],u.yo?'con '+COLN(u.yo):''].filter(Boolean).join(' '),corta_(u.ape)].filter(Boolean).join('\n'))}</p><button class="pri" data-id="${esc(u.id)}">${u.lista?'Repasar':'Revisar'}</button></div></div></section>`:'';
  for(const q of Q){if(n>=tope)break;const X=q.L.filter(d=>d!==u).slice(0,tope-n),J=q.L.filter(d=>gano(d));n+=q.L.length;if(!X.length)continue;h+=`<section class="dgr"><div class="dia_"><b>${diaT(q.L[0].alta)}</b>${J.length?`<span>${J.filter(d=>gano(d)==='g').length} de ${J.length} ${J.length===1?'ganada':'ganadas'}</span>`:''}</div>${X.map(d=>`<button class="par" data-id="${esc(d.id)}"${APA.matches?` aria-current="${d.id===selP}"`:''}><span><b><i class="peon pz ${d.yo==='b'?'b':'w'}p" role="img" aria-label="${d.yo==='b'?'Con negras':d.yo==='w'?'Con blancas':''}"></i>${esc(rival_(d))}</b><i>${esc([corta_(d.ape),d.lista?'':'sin revisar'].filter(Boolean).join(', '))}</i></span>${curva(d)}<em class="${gano(d)}" aria-label="${RES_L[gano(d)]||''}">${{g:'1',p:'0',t:'½'}[gano(d)]??esc(d.res==='*'?'':d.res)}</em></button>`).join('')}</section>`}
  if(APA.matches)h=`<div class="pl">${h}</div><section id="p-ver">${verP(D.partidas[selP])}</section>`;pon_($('lista'),h)}
$('b-bus').onclick=()=>{const b=$('buscar');b.hidden=!b.hidden;if(!b.hidden){scrollTo(0,0);$('q-txt').focus()}else if($('q-txt').value||$('q-res').value){$('q-txt').value='';$('q-res').value='';pintaPar()}};
/* pantalla ancha: la lista a un lado y la partida elegida al otro. Tocar la lista elige; «Repasar» la abre */
let selP='',selF=null;
function verP(d){const mio=d.yo==='b'?1:0,N=i=>{const f0=d.fen0?.split(' '),k=i+(f0?.[1]==='b'?1:0);return `${(+f0?.[5]||1)+(k>>1)}${k%2?'…':'.'}${san(d.jug[i]||'')}`},F=(d.fallos||[]).filter(f=>!d.yo||mioF(d,f[0])),c=!d.fen0&&d.yo&&cursoDe(d),pr=[[d.yo==='b'?d.pb:d.pw,d.yo?'Tu precisión':d.bl],[d.yo==='b'?d.pw:d.pb,d.yo?rival_(d):d.ne]].filter(x=>Number.isFinite(x[0]));
  return `<div class="pt"><button class="port" data-ab="0" aria-hidden="true" tabindex="-1">${mini(finD(d),{g:d.yo==='b'})}</button>${curva(d).replace('<svg ','<svg preserveAspectRatio="none" ')}</div><div class="pi"><h2>${esc(rival_(d))}</h2><p>${esc([comoFue(d),`${Math.ceil(d.jug.length/2)} jugadas`,corta_(d.ape)].filter(Boolean).join('\n'))}</p>${pr.length?`<div class="cif">${pr.map(([n,t])=>`<p><b>${n} %</b>${esc(t)}</p>`).join('')}</div>`:''}<button class="pri gran" data-ab="0">${d.lista?'Repasar':'Revisar'}</button>${d.lista?F.length?`<div class="fll">${F.slice(0,8).map(f=>`<button class="lin_" data-ab="${f[0]+1}"><span>${esc(N(f[0]))}<i style="color:${CLS[f[1]]?.c||''}">${CLS[f[1]]?.s||''}</i></span><small>${esc(f[2]||CLS[f[1]]?.n||'')}</small></button>`).join('')}</div>`:'<p>Sin errores.</p>':''}${c&&miRep().includes(c)?`<button class="lig" data-cu="${c.id}">Estudiar ${esc(c.n)}</button>`:''}</div>`}
$('lista').onclick=e=>{const b=e.target.closest('button'),x=b?.dataset;if(!x)return;if(x.cu)return abreCurso(curso(x.cu),()=>ve('partidas'));if('ab' in x)return abre(selP,+x.ab||undefined);if(!x.id)return;if(!APA.matches)return abre(x.id);if(x.id===selP)return abre(selP);
  selP=x.id;for(const q of document.querySelectorAll('#lista .par'))q.setAttribute('aria-current',q.dataset.id===selP);pon_($('p-ver'),verP(D.partidas[selP]));$('lista').html_=''};
/* mientras no hay ninguna partida revisada, la portada dice cuál es el primer paso */
function primero(){const L=vivas(),c=toca()[0],p=L.find(d=>!d.lista);
  if(!L.length)return {f:INI,t:SOLO?'Trae tus partidas':'Pega tu primera partida',p:SOLO?aj().usuario?'De chess.com, con tu usuario.':'Con tu usuario de chess.com se importan y se revisan con Stockfish.':'Se revisa con Stockfish y tus errores pasan a ejercicios.',ir:()=>SOLO?traeCC({a:true}):$('d-add').showModal()};
  if(c)return {f:c.fen,g:c.col==='b',t:`Juegan ${COLN(c.col)}`,p:'Posición de una partida tuya con un error.',ir:()=>entrena(toca().slice(0,12))};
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
  const g=G_(id);R={id,ply:ply??0,gir:g.d.yo==='b',vari:null,chat:[],pun:null};ve('rev');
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
function pintaEva(){const e=R.vari?R.vari.ev:G_(R.id).pos[R.ply].ev;if(!e&&R.vari){$('r-eva').lastElementChild.textContent='';return}const w=e?W(e):50;$('r-eva').firstElementChild.style.transform=`scaleX(${w/100})`;const n=$('r-eva').lastElementChild;n.textContent=e?evTxt(e):'';n.className=w>=50?'bl':'';$('r-eva').setAttribute('aria-label','Evaluación '+evTxt(e))}
let pend=0;
async function preMot(g){const k=NOTA+g.d.yo+g.paso;if(g.pm===k)return;g.pm=k;const L=g.mv.map((m,i)=>i).filter(i=>MAL.includes(g.mv[i].cls)&&g.mv[i].motk!==k);if(!L.length)return;
  try{for(const [i,y] of await Fondo.haz('mots',{d:g.d,nota:NOTA,L}))if(g.mv[i].motk!==k){g.mv[i].mot=y;g.mv[i].motk=k}}catch(e){console.warn(e.message)}}
function pintaRev(suave,arr){
  if(!R)return;const g=G_(R.id),d=g.d,m=R.vari?R.vari.ms.at(-1):g.mv[R.ply-1];
  $('r-tit').textContent=rival_(d);$('r-sub').textContent=g.paso?`Revisando, ${Math.round((g.pct||0)*100)} %`:[d.yo?cap(COLN(d.yo)):'',{g:'ganada',p:'perdida',t:'tablas'}[gano(d)]].filter(Boolean).join(', ');ov_();
  $('pb-a').disabled=!R.ply&&!R.vari;$('pb-s').disabled=!R.vari&&R.ply>=g.mv.length;
  if(!suave||!tRev.arr&&!tRev.sel)tRev.pon({fen:fenR(),gir:R.gir,ult:m?[m.from,m.to]:null,ins:!R.vari&&m&&m.cls&&m.cls!=='ok'?{sq:m.to,cls:m.cls}:null,mover:'a',quieto:arr});
  if(d.lista)preMot(g);flR();pintaEva();grafR();tiraRev(g);
  /* primero se mueve la pieza; el texto entra en cuanto está dibujada */
  if(R.co)requestAnimationFrame(()=>setTimeout(()=>{if(R)pintaCo()}));else{R.co=1;pintaCo()}
 
  if(d.lista&&!D.ajustes.vistas?.[R.id])miraRev();
  pintaPor(g)}
const erroresR=g=>g.mv.map((m,i)=>i).filter(i=>esErr(g,i)).map(i=>i+1);
/* un error se cuenta en dos frases: qué permite y qué había mejor. Tocar la jugada verde la enseña en el tablero */
const conJ=(t,k)=>{let n=0;return esc(t).replace(detR,(x,m)=>n++?`<b>${m}</b>`:`<button class="j" data-c="${k}">${m}</button>`)};
/* ---------- la explicación a fondo (detalle.js): se calcula al pedirla y se guarda mientras la app esté abierta ---------- */
const detC=new Map(),detU=m=>m.from+m.to+(m.promotion||''),detK=x=>[x.fen,x.u||'',x.mv?detU(x.mv):'',x.mia===false?0:1,x.ame?1:0,NOTA].join('|');let detN=0;
async function aFondo(x){const k=detK(x);if(detC.has(k))return detC.get(k);const cp=e=>e&&{...e};if(Motor.estado!=='listo')return x.a?.pv?.length&&!x.u?Detalle.hazlo({...x,mv:x.b?x.mv:null}):null;
  const n=++detN;Motor.cancela('det');let r=null;try{r=await Detalle.pide({...x,a:cp(x.a),b:cp(x.b)},(f,o)=>n===detN?Motor.busca(f,{depth:14,ms:500,...o,ya:true,grupo:'det'}):Promise.resolve(null),z=>{const lim=m=>m&&{color:m.color,from:m.from,to:m.to,piece:m.piece,captured:m.captured,promotion:m.promotion,san:m.san,flags:m.flags,fen:m.fen};return Fondo.haz('detalle',{fen:z.fen,a:z.a,b:z.b,mv:lim(z.mv),prev:lim(z.prev),mia:z.mia!==false,ame:!!z.ame,nota:NOTA})})}catch(e){console.warn(e.message)}
  if(n!==detN||!r)return null;if(detC.size>300)detC.clear();detC.set(k,r);return r}
const DETC={'Qué quiere':'rojo','Qué quieres':'azul','Qué falla':'rojo','Qué consigue':'verde','A cambio':'ocre','Cómo puede':'azul','Qué pasa':'rosa','Cuánta diferencia':'ocre'},detR=(P=>{const N='(?:\\d+(?:\\.|…))',M=x=>`(?:O-O(?:-O)?|(?:[CATDRNBQK][a-h]?[1-8]?x?|[a-h]x${x})[a-h][1-8](?:=[CATDNBRQ])?)[+#]?`;return new RegExp(`${P}(${N}${M('|')}(?: ${N}?${M('|')}(?![\\wÁ-ú]))*|${M('')})(?![\\wÁ-ú])`,'g')})('(?<![\\wÁ-ú.…])'),detM=t=>esc(t).replace(detR,'<b>$1</b>');
/* quita del porqué lo que ya se ha leído arriba */
const sinRep=(caja,sec)=>{const n=e=>e.textContent.replace(/\s+/g,' ').trim(),ya=[...caja.querySelectorAll('p')].filter(p=>!p.closest('.det')).map(n).join(' ');for(const s of sec.querySelectorAll('.det section')){for(const p of s.querySelectorAll('p'))if(n(p).length>8&&ya.includes(n(p)))p.remove();if(!s.querySelector('p'))s.remove()}};
const detH=(r,sin=[])=>{const S=(r?.S||[]).filter(s=>!sin.some(k=>s.h.startsWith(k)));return S.length?`<div class="det">${S.map(s=>`<section><h4>${esc(s.h)}</h4>${s.L.map(t=>`<p>${detM(t)}</p>`).join('')}</section>`).join('')}</div>`:''};
const detE='<div class="det"><p class="mu">Mirando el porqué…</p></div>';
/* en una ventana, para cuando se está jugando */
function porDlg(x,t){const d=$('d-por'),k=d.k_=detK(x);$('d-pot').textContent=t;$('d-poc').innerHTML=detH(detC.get(k))||detE;if(!d.open)d.showModal();d.scrollTop=0;aFondo(x).then(r=>{if(d.open&&d.k_===k)$('d-poc').innerHTML=detH(r)||'<p class="mu">El análisis no ha terminado. Prueba otra vez en unos segundos.</p>'})}
$('d-pok').onclick=()=>$('d-por').close();
/* la pestaña «Por qué» de la revisión */
let porT=0;function pintaPor(g){const el=$('r-por'),i=R.ply-1,v=R.vari,yo=g.d.yo;let x=null;
  if(v){const f=fenR();if(new Chess(f).game_over()){R.pk='';el.innerHTML='';return}x={fen:f,prev:v.ms.at(-1),mia:!yo||turno(f)===yo}}
  else if(i<0){R.pk='';el.innerHTML='';return}
  else{const m=g.mv[i],a=g.pos[i].ev,b=g.pos[i+1].ev;if(!m.cls||!a||!b){R.pk='';el.innerHTML='';return}
    x={fen:m.fb,a,b,mv:m,prev:g.mv[i-1],mia:!yo||m.color===yo};if(m.cls==='libro'&&a.best!==m.uci){x.u=m.uci;delete x.a;delete x.b}}
  const k=detK(x);if(R.pk===k)return;R.pk=k;clearTimeout(porT);const c=detC.get(k);el.innerHTML=c?detH(c):detE;sinRep($('r-co'),el);if(c)return;const r0=R;
  porT=setTimeout(()=>aFondo(x).then(r=>{if(R!==r0||R.pk!==k)return;if(r){el.innerHTML=detH(r)||'';sinRep($('r-co'),el)}else R.pk=''}),220)}
const esErr=(g,i)=>['grave','error'].includes(g.mv[i].cls)&&(!g.d.yo||g.mv[i].color===g.d.yo);
const chip=(id,t,p)=>`<button data-c="${id}"${p?' class="pri"':''}>${t}</button>`;
const SEL=(m,c)=>`<h3 class="jt" style="--c:${c?.c||'var(--ink)'}">${c&&c.s!=='✓'&&c.s!=='L'?`<i>${c.s}</i>`:''}${esc(numera(m.fb,[m]))}${c&&BUENAS.concat('best').includes(m.cls)?`<small>${c.n}</small>`:''}</h3>`;
const fila_=(k,t,d='')=>`<button class="lin_" data-c="${k}"><span>${t}</span>${d?`<small>${d}</small>`:''}</button>`;
function pintaCo(){
  const g=G_(R.id),d=g.d,ac=[];let h='',pie='';
  if(R.vari){const v=R.vari,e=v.ev;h=`<h3 class="jt">${v.ms.length?esc(numera(v.ms.at(-1).fb||v.ms.at(-2)?.fen||v.fen0,[v.ms.at(-1)])):'Variante'}</h3>${v.ms.length>1?`<p>${esc(numera(v.fen0,v.ms))}</p>`:''}`;
    if(e&&e.best){const p=porque(fenR(),e,{prev:v.ms.at(-1)});h+=`<p>${turno(fenR())==='w'?'Las blancas':'Las negras'} siguen con <b>${esc(san(juega(fenR(),[e.best])[0]?.san))}</b>${p?': '+esc(p):''}.</p>`}else if(e)h+=`<p>${e.term===50?'Tablas.':'Mate.'}</p>`;
    pie=chip('deshaz','Deshacer')+chip('volver','Volver a la partida',1)}
  else if(!R.ply)h=resumenR(g);
  else{const i=R.ply-1,m=g.mv[i],a=g.pos[i].ev,b=g.pos[i+1].ev,c=CLS[m.cls],sale=!m.lib&&i>0&&i===(d.lib||0)&&i<30;h=SEL(m,c);
    if(!c)h+='<p class="mu">Calculando…</p>';
    else if(MAL.includes(m.cls)){const y=mot(g,i);h+=`<p>${conJ(y.que,'castigo')}</p>${y.mejor?`<p>${conJ(y.mejor,'linea')}</p>`:''}${reloj_(g,i)}`}
    else if(m.cls==='libro'){const e=enLibro(m.fen);h+=`<p>${esc(e&&e.n?e.n+'.':'Jugada de libro.')}</p>`}
    else if(BUENAS.includes(m.cls)){const s=a.s2,o=juega(m.fb,s.pv,1)[0],p=frase(porque(m.fb,m.uci===a.best?a:{...b,best:m.uci,pv:[m.uci,...(b.pv||[])]},{prev:g.mv[i-1]})),tu=!d.yo||m.color===d.yo,Z=juega(m.fen,b.pv,2),si=m.cls==='brillante'&&Z[1]&&Z[0].captured&&Z[0].captured!=='p'?` Si ${san(Z[0].san)}, ${tu?'sigues':'sigue'} con ${san(Z[1].san)}.`:'';
      h+=`<p>${m.cls==='brillante'?`${tu?'Entregas':'Entrega'} material a propósito. `:'La única buena. '}${esc(p+si)}</p>${o&&m.desp-Wde(s,m.color)>=5?`<p>La siguiente mejor era ${esc(san(o.san))}, y dejaba la partida en ${evTxt(s)}.</p>`:''}`}
    else if(m.cls==='best')h+=`<p>${esc(b.term!=null?(b.term===50?'Tablas.':'Jaque mate.'):frase(porque(m.fb,a,{prev:g.mv[i-1]})))}</p>`;
    else{const B=juega(m.fb,a.pv,1)[0];h+=`<p>${B?conJ(`También valía ${conPq(san(B.san),porque(m.fb,a,{prev:g.mv[i-1]}))}.`,'linea'):''}</p>`}
    if(sale){const L=sigueLibro(m.fb).slice(0,3);if(L.length)h+=`<p>Aquí acaba la teoría. Lo conocido era ${L.map(x=>`<b>${esc(san(x.san))}</b>`).join(', ').replace(/, ([^,]*)$/,' o $1')}.</p>`}
    if(R.pun)h+=`<p><b>${esc(R.pun.t)}</b></p>`;
    const E=erroresR(g),sg=E.find(p=>p>R.ply),mio=d.yo&&m.color===d.yo&&d.lista&&esErr(g,i);
    if(mio)ac.push(fila_('prac','Practicar esta posición'),fila_('desde','Jugar desde aquí'));
    if(c&&b.term==null)ac.push(fila_('ame','Qué amenaza el rival'));
    if((sale||m.lib)&&d.yo&&cursoDe(d))ac.push(fila_('curso','Estudiar esta apertura',esc(cursoDe(d).n)));
    if(sg)ac.push(fila_('sigerr','Siguiente error',esc(numera(g.mv[sg-1].fb,[g.mv[sg-1]]))))}
  pon_($('r-co'),h);pon_($('r-ac'),ac.join(''));pon_($('r-ch'),pie);$('r-ch').hidden=!pie;$('graf').style.visibility=pie?'hidden':''}
/* lo primero al abrir una partida: cómo jugaste y dónde se torció */
function resumenR(g){const d=g.d,c=CLS;if(!d.yo)return `<h3 class="jt">¿Con qué color jugaste?</h3><div class="fijo">${chip('yo-w','Blancas')}${chip('yo-b','Negras')}</div>`;
  if(!d.lista)return `<h3 class="jt">${esc(corta_(d.ape)||'La partida')}</h3><p class="mu">${Motor.estado==='error'?'El motor no está disponible.':'Revisión en curso.'}</p>`;
  const pr=precision(g),o=d.yo==='w'?'b':'w',T=Informe.tiempos(d),me=c=>{const L=T?T.t.filter((_,i)=>g.mv[i]?.color===c):[];return L.length?Informe.seg(L.reduce((a,b)=>a+b,0)/L.length):''},L=g.mv.map((m,i)=>i).filter(i=>g.mv[i].color===d.yo&&(['grave','error',...BUENAS].includes(g.mv[i].cls)));
  return `<h3 class="jt">${esc(corta_(d.ape)||'La partida')}</h3><div class="cif"><p><b>${pr[d.yo]} %</b>Tu precisión${me(d.yo)?`<br>${me(d.yo)} por jugada`:''}</p><p><b>${pr[o]} %</b>${esc(rival_(d))}${me(o)?`<br>${me(o)} por jugada`:''}</p></div>${L.length?L.map(i=>{const m=g.mv[i],y=MAL.includes(m.cls)?mot(g,i):null;return `<button class="lin_ err" data-ply="${i+1}"><b>${esc(numera(m.fb,[m]))}<i style="color:${c[m.cls].c}">${c[m.cls].s}</i></b><span>${esc(y?y.tema:c[m.cls].n)}</span></button>`}).join(''):'<p>Sin errores.</p>'}${d.coach?`<div class="txt" style="margin-top:18px">${rico(d.coach.resumen)}${d.coach.consejos?.length?'<ul>'+d.coach.consejos.map(x=>`<li>${esc(x)}</li>`).join('')+'</ul>':''}</div>`:''}${g.perr?`<p style="color:var(--grave)">${esc(g.perr)}</p>`:''}`}
function indiceR(){const g=G_(R.id),d=g.d;pintaJug(g);$('r-url').hidden=!d.url;if(d.url)$('r-url').href=d.url;$('r-cla').hidden=!((sample||SOLO)&&d.lista);$('r-cla').disabled=!!g.pide;$('r-cla').textContent=g.pide?'Claude está analizando la partida…':sample?'Que Claude la comente':'Comentarla en la app de Claude'}
/* cuánto se pensó una jugada, si la partida trae los relojes */
function reloj_(g,i){const T=Informe.tiempos(g.d);if(!T)return '';const m=g.mv[i],yo=!g.d.yo||m.color===g.d.yo,p=yo&&['grave','error'].includes(m.cls)?Informe.prisa(T,i):'';
  return `<p class="mu">${yo&&g.d.yo?'Tardaste':'Tardó'} ${Informe.seg(T.t[i])} y ${yo&&g.d.yo?'te':'le'} quedaban ${Informe.seg(g.d.ck[i])}.${p==='prisa'?'':p==='apuro'?' ':''}</p>`}
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
$('v-rev').addEventListener('click',async e=>{const B=e.target.closest('[data-c],[data-ply]');if(!B||!R)return;if(B.dataset.ply)return ir(+B.dataset.ply);const c=B.dataset.c,g=G_(R.id),i=R.ply-1;
  if(c==='volver'){Motor.cancela('vari');R.vari=null;pintaRev()}
  if(c==='deshaz'){R.vari.ms.pop();if(!R.vari.ms.length)R.vari=null;else variEv();pintaRev()}
  if(c==='linea')linea(g.mv[i].fb,g.pos[i].ev.pv,i);if(c==='castigo')linea(g.pos[i+1].fen,g.pos[i+1].ev.pv,i+1);
  if(c==='curso')return abreCurso(cursoDe(g.d),()=>abre(g.d.id,i+1));if(c==='prac')return practicaR();if(c==='sigerr')return sigErr();
  if(c==='desde'){const m=g.mv[i];return desde(m.fb,m.color,{pid:g.d.id,ply:i+1,v:Math.round(m.antes)})}
  if(c==='yo-w'||c==='yo-b')ponYo(R.id,c[3]);
  if(c==='ame'){const f=fenR(),r=await amenaza(f,g.d.yo||undefined);if(R&&!R.vari&&fenR()===f){R.pun=r;pintaRev();arriba_()}}});
function ir(p){const g=G_(R.id);Motor.cancela('vari');R.vari=null;R.pun=null;R.ply=Math.max(0,Math.min(g.mv.length,p));miraRev();pintaRev();$('v-rev').querySelector('.cont').scrollTop=0}
function practicaR(){const g=G_(R.id),i=R.ply-1,id=R.id,p=R.ply;fichas(g);const x=D.cartas['c'+hash(g.mv[i].fb.split(' ').slice(0,4).join(' '))];if(x&&!x.borrada)entrena([x],()=>abre(id,p));else aviso('Este error no da para ejercicio: hay varias jugadas parecidas.')}
function sigErr(){const L=erroresR(G_(R.id));if(!L.length)return;ir(L.find(p=>p>R.ply)??L[0]);arriba_()}
const arriba_=()=>{scrollTo(0,0);$('v-rev').querySelector('.cont').scrollTop=0};
$('pb-a').onclick=()=>{if(LEC_())return LEC_().pasa(-1);if(TABS.includes(vista))return ve('hoy');if(vista!=='rev')return $('v-'+vista).querySelector('[data-atras]').click();if(!R)return;if(R.vari){R.vari.ms.pop();if(!R.vari.ms.length){R.ply=R.vari.desde;R.vari=null}else variEv();return pintaRev()}ir(R.ply-1)};
$('pb-s').onclick=()=>{if(LEC_())return LEC_().pasa(1);if(R)ir(R.vari?R.vari.desde+1:R.ply+1)};
addEventListener('keydown',e=>{if(!R||/INPUT|TEXTAREA/.test(document.activeElement.tagName)||document.querySelector('dialog[open]'))return;if(e.key==='ArrowLeft')ir(R.ply-1);if(e.key==='ArrowRight')ir(R.ply+1)});
$('r-cla').onclick=()=>{$('d-ind').close();coach(R.id)};$('r-pre_').onclick=()=>{$('d-ind').close();pintaChat();$('d-pre').showModal()};
$('r-gir').onclick=()=>{$('d-ind').close();R.gir=!R.gir;pintaRev()};
$('r-bor').onclick=()=>{const b=$('r-bor');if(!b.dataset.s){b.dataset.s=1;aviso('Toca otra vez para borrar la partida y sus ejercicios.');setTimeout(()=>delete b.dataset.s,3600);return}delete b.dataset.s;$('d-ind').close();
  const d=D.partidas[R.id];Motor.cancela('an'+R.id);cartas().filter(c=>c.pid===d.id).forEach(c=>guarda('cartas',{...c,borrada:true}));guarda('partidas',{id:d.id,alta:d.alta,jug:[],borrada:true});cache.delete(d.id);ve('partidas');aviso('Partida borrada')};
/* la partida entera: verde por encima si ibas mejor, rojo por debajo si ibas peor. Círculo hueco, error; lleno, error grave */
function grafR(){
  const g=G_(R.id),s=$('graf'),w=s.clientWidth||320,h=56,n=Math.max(1,g.pos.length-1),yo=g.d.yo||'w',X=k=>(k/n*(w-8)+4).toFixed(1),Yy=p=>{const v=p.ev?W(p.ev):50;return (h-4-(yo==='b'?100-v:v)/100*(h-8)).toFixed(1)};
  const kg=[R.id,w,g.d.yo,g.d.lista,g.pct,g.paso].join();if(s.kg===kg){$('gmar').setAttribute('d',`M${X(R.ply)} 0V${h}`);return}s.kg=kg;
  const P=g.pos.map((p,k)=>X(k)+' '+Yy(p)).join('L'),m=h/2;
  s.setAttribute('viewBox',`0 0 ${w} ${h}`);s.innerHTML=`<clipPath id="gcl"><path d="M4 ${m}L${P}L${X(n)} ${m}Z"/></clipPath><g clip-path="url(#gcl)"><path d="M0 0H${w}V${m}H0Z" class="su"/><path d="M0 ${m}H${w}V${h}H0Z" class="ba"/></g><path d="M0 ${m}H${w}" class="me"/><path d="M${P}" class="li"/><path id="gmar" d="M${X(R.ply)} 0V${h}" class="ma"/>`+g.mv.map((m,i)=>['grave','error'].includes(m.cls)&&(!g.d.yo||m.color===g.d.yo)?`<circle cx="${X(i+1)}" cy="${Yy(g.pos[i+1])}" r="3.600" class="${m.cls}"/>`:'').join('')}
{const f=e=>{const b=$('graf').getBoundingClientRect();ir(Math.round((e.clientX-b.left)/b.width*G_(R.id).mv.length))};let on=0;
 $('graf').addEventListener('pointerdown',e=>{on=1;$('graf').setPointerCapture(e.pointerId);f(e)});$('graf').addEventListener('pointermove',e=>on&&f(e));$('graf').addEventListener('pointerup',()=>on=0);$('graf').addEventListener('pointercancel',()=>on=0)}
const obsGraf=new ResizeObserver(()=>R&&grafR());obsGraf.observe($('graf'));
/* la tira de encima del tablero: dónde estás en la partida. Tocar la jugada en la que ya estás abre la lista entera */
function tiraRev(g){const T=$('r-tira'),k=[R.id,g.mv.length,NOTA,g.mv.map(m=>m.cls||'').join('')].join();if(T.k!==k){T.k=k;T.ply=-1;T.innerHTML=g.mv.map((m,i)=>{const c=MAL.includes(m.cls)||BUENAS.includes(m.cls);return `<button data-p="${i+1}">${m.color==='w'||!i?`<i>${m.num}${m.color==='b'?'…':'.'}</i>`:''}${esc(san(m.san))}${c?`<b style="color:${CLS[m.cls].c}">${CLS[m.cls].s}</b>`:''}</button>`}).join('')}
  if(T.ply!==R.ply){T.children[T.ply-1]?.removeAttribute('aria-current');const q=T.ply;T.ply=R.ply;const b=T.children[R.ply-1];if(b){b.setAttribute('aria-current','true');T.scrollTo({left:b.offsetLeft-(T.clientWidth-b.offsetWidth)/2,behavior:q>=0&&Math.abs(q-R.ply)<3&&anima_()?'smooth':'auto'})}else T.scrollLeft=0}}
$('r-tira').onclick=e=>{const b=e.target.closest('button');if(!b)return;const p=+b.dataset.p;if(p!==R.ply||R.vari)return ir(p);indice_()};
function pintaJug(g,y){let h='';g.mv.forEach((m,i)=>{if(m.color==='w'||!i)h+=`<span>${m.num??Math.ceil((i+1)/2)}</span>`;if(!i&&m.color==='b')h+='<span></span>';const c=MAL.includes(m.cls)||BUENAS.includes(m.cls);h+=`<button data-p="${i+1}" class="${!y&&R.ply===i+1||y&&i===g.mv.length-1?'on':''}"${y?' disabled':''}>${esc(san(m.san))}${c&&!y?`<i style="color:${CLS[m.cls].c}">${CLS[m.cls].s}</i>`:''}</button>`});$('r-jug').innerHTML=h}
$('r-jug').onclick=e=>{const b=e.target.closest('button');if(b&&R){$('d-ind').close();ir(+b.dataset.p)}};
const grT=n=>n===1?'1 error grave':n+' errores graves',graD=d=>(d.fallos||[]).filter(f=>f[1]==='grave'&&(f[0]%2===0)===((d.fen0?d.fen0.split(' ')[1]:'w')===d.yo)).length,graT=n=>n?`<em class="grv">con ${grT(n)}</em>`:'';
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
    const o=await sample([{role:'user',content:reglas},...h],{signal:r.ctl.signal,...(lim?.tools?{tools}:{cache:false}),onText:({text})=>{m.content=text;if(R===r&&$('d-pre').open)$('chat').lastElementChild.innerHTML=rico(text)}});m.content=o.text}
  catch(x){m.content=(x?.text?x.text+'\n\n':'')+(fallo(x)||'Parado.')}
  r.ctl=null;if(R===r&&$('d-pre').open)pintaChat();
}

/* ---------- jugar ---------- */
/* los cuatro primeros son Maia: [red, temperatura]. Los números del medio son para el motor, si Maia no carga */
const NIV=[['Muy fácil','Se despista a menudo',260,.2,5,[1100,1.5]],['Fácil','Como un 1100 de Lichess',170,.1,6,[1100,1]],['Medio','Como un 1500 de Lichess',100,.04,8,[1500,.8]],['Difícil','Como un 1900 de Lichess',50,0,10,[1900,.5]],['Muy difícil','Stockfish suave, casi no falla',18,0,13],['Máximo','Stockfish sin límite',0,0,18]],nomR=n=>(n<4?'Maia':'Stockfish')+` (${NIV[n][0].toLowerCase()})`;
const AYU=[['guia','Guía','Muestra la mejor jugada y el motivo.'],['aviso','Avisos','Aviso antes de cometer un error.'],['nada','Ninguna','Sin avisos. Pistas a petición.']];
const COL=[['w','Blancas'],['b','Negras'],['x','Al azar']];
const cfg=()=>({n:0,c:'w',a:'aviso',...(aj().juego||{})});let Y=null;const tPlay=new Tablero($('t-play'),(u,a)=>mueveY(u,a));
const leeY=()=>{try{return JSON.parse(localStorage.getItem('aj2-juego')||'null')}catch(e){return null}},ponY=()=>{if(Y?.med)return;try{Y&&!Y.fin?localStorage.setItem('aj2-juego',JSON.stringify({jug:Y.jug,c:Y.c,n:Y.n,a:Y.a,fen0:Y.fen0,de:Y.de})):localStorage.removeItem('aj2-juego')}catch(e){}};
const CARA=[['p','El nivel más bajo'],['n','Como un 1100 de Lichess'],['b','Como un 1500 de Lichess'],['r','Como un 1900 de Lichess'],['q','Stockfish limitado'],['k','Stockfish sin límite']];
function pintaJ(){const c=cfg(),b=(k,v,t)=>`<button data-${k}="${v}" aria-pressed="${String(c[k])===String(v)}">${t}</button>`,C=$('j-niv');
  if(!C.children.length)C.innerHTML=NIV.map((n,i)=>`<button class="riv" role="radio" data-n="${i}" aria-label="${n[0]}. ${CARA[i][1]}"><i class="pz w${CARA[i][0]}" aria-hidden="true"></i></button>`).join('');marcaR(c.n);
  $('j-col').innerHTML=COL.map(x=>b('c',x[0],x[1])).join('');$('j-ayu').innerHTML=AYU.map(x=>b('a',x[0],x[1])).join('');$('j-aex').textContent=AYU.find(x=>x[0]===c.a)[2];const y=leeY(),hay=!!y?.jug?.length;$('j-sigue').hidden=!hay;pintaRem();
  if(GRA.matches){let f=INI;if(hay)try{const h=new Chess(y.fen0||INI);for(const s of y.jug)h.move(s);f=h.fen()}catch(e){}pon_($('j-tab'),mini(f,{g:(hay?y.c:c.c)==='b'}))}}
$('j-tab').onclick=()=>$($('j-sigue').hidden?'j-go':'j-sigue').click();
const marcaR=n=>{const C=$('j-niv');C.dataset.n=n;[...C.children].forEach((x,i)=>{x.setAttribute('aria-checked',i===n);x.tabIndex=i===n?0:-1});$('j-nom').innerHTML=`<b>${NIV[n][0]}</b><span>${CARA[n][1]}</span>`},eligeR=n=>{marcaR(n);ponAj({juego:{...cfg(),n}})};
{const C=$('j-niv');C.onclick=e=>{const b=e.target.closest('.riv');if(b)eligeR(+b.dataset.n)};C.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();const n=Math.max(0,Math.min(5,+C.dataset.n+d));eligeR(n);C.children[n].focus()}}}
$('v-jugar').addEventListener('click',e=>{const b=e.target.closest('.seg button');if(!b)return;const [k,v]=Object.entries(b.dataset)[0];ponAj({juego:{...cfg(),[k]:v}});pintaJ()});
$('j-go').onclick=()=>{const c={...cfg(),n:+$('j-niv').dataset.n||0};empieza({jug:[],c:c.c==='x'?(Math.random()<.5?'w':'b'):c.c,n:c.n,a:c.a})};$('j-sigue').onclick=()=>empieza(leeY());
/* seguir una partida tuya justo antes del error. de: {pid,ply,v} (v = tus opciones entonces, de 0 a 100) */
const claveR=de=>de.pid+'.'+de.ply,META_R=v=>v>=65?'Ibas ganando':v>=40?'Estaba igualada':'Ibas peor';
function desde(fen,c,de){const n=Math.max(3,cfg().n);empieza({jug:[],c,n,a:cfg().a==='guia'?'aviso':cfg().a,fen0:fen,de})}
/* posiciones que tenías ganadas o iguales justo antes de tu error. No se dice que se escapó si al final ganaste */
const REM=()=>{const h=D.ajustes.rem||{},m=new Map();for(const c of cartas()){const d=c.pid&&D.partidas[c.pid];if(!d||d.borrada||d.de||!(c.bw>=55&&c.bw<=98)||c.mate||!c.ply)continue;const x={c,d,h:h[claveR({pid:c.pid,ply:c.ply})]??-1},y=m.get(c.pid);if(!y||x.h<y.h||x.h===y.h&&c.bw>y.c.bw)m.set(c.pid,x)}return [...m.values()].sort((a,b)=>(a.h===2)-(b.h===2)||b.d.alta-a.d.alta)};
function pintaRem(){const L=REM().slice(0,12);$('j-rem').hidden=!L.length;pon_($('j-rel'),L.map(({c,d,h},i)=>`<button class="cub" data-c="${esc(c.id)}">${mini(c.fen,{g:c.col==='b',c:KC[i%5]})}<b>${esc(rival_(d))}</b>Jugada ${esc(c.fen.split(' ')[5])}${h===2?', ya ganada':''}</button>`).join(''))}
$('j-rel').onclick=e=>{const c=D.cartas[e.target.closest('button')?.dataset.c];if(c)desde(c.fen,c.col,{pid:c.pid,ply:c.ply,v:Math.round(c.bw)})};
function empieza(o){Y={...o,ch:new Chess(o.fen0||INI),ms:[],msg:null,fle:[],k:0};for(const s of o.jug){const m=Y.ch.move(s);Y.ms.push({...m,fen:Y.ch.fen()})}Y.jug=[...o.jug];ve('play');sigueY()}
/* encima y debajo del tablero, la última jugada de cada lado y el material que lleva de más. Las jugadas enteras están en el óvalo */
const PZV=[['q',1],['r',2],['b',2],['n',2],['p',8]],VAL_={p:1,n:3,b:3,r:5,q:9};
function ulY(c){const d=Y.duda&&Y.duda.color===c&&!Y.comp?Y.duda:null,i=Y.ms.findLastIndex(m=>m.color===c),m=d||Y.ms[i],f=d?d.fb||Y.ch.fen():i>0?Y.ms[i-1].fen:Y.fen0||INI;if(!m)return '';const [,n,s]=/^(\d+(?:\.|…))(.*)$/.exec(numera(f,[m]))||[,'',san(m.san)];return `<small>${n}</small> ${esc(s)}${d&&Y.ins?`<i>${CLS[Y.ins.cls].s}</i>`:''}`}
function matY(c){const T=Y.ch.fen().split(' ')[0],n=x=>T.split(x).length-1,M=x=>c==='w'?x.toUpperCase():x,O=x=>c==='w'?x:x.toUpperCase(),v=PZV.reduce((a,[p])=>a+VAL_[p]*(n(M(p))-n(O(p))),0);if(v<=0)return '';
  return `<span class="mat">${PZV.map(([p])=>`<i class="pz ${otro(c)}${p}"></i>`.repeat(Math.max(0,n(M(p))-n(O(p))))).join('')}+${v}</span>`}
const acc=(id,t,ic,no)=>`<button class="acc" data-c="${id}"${no?' disabled':''}><svg class="ic"><use href="#${ic}"/></svg>${t}</button>`,enl=(id,t)=>`<button class="lig" data-c="${id}">${t}</button>`;
function pintaY(arr){
  if(!Y)return;const u=Y.ms.at(-1),mio=Y.ch.turn()===Y.c&&!Y.fin&&!Y.duda,ri=Y.c==='w'?'b':'w';
  tPlay.pon({fen:Y.duda?Y.duda.fen:Y.ch.fen(),gir:Y.c==='b',ult:Y.duda?[Y.duda.from,Y.duda.to]:u&&(!mio||Y.verU)?[u.from,u.to]:null,fle:Y.fle,ins:Y.ins,marca:Y.marca,mover:mio?Y.c:'',quieto:arr});
  $('y-tit').innerHTML=esc(Y.med?Y.med.t:NIV[Y.n][0])+matY(ri);$('y-sub').innerHTML=ulY(ri);$('y-yo').innerHTML=`<b>Tú${matY(Y.c)}</b><span>${ulY(Y.c)}</span>`;
  const m=Y.msg||(mio&&Y.ms.length<2&&Y.de&&Y.ms.length===0?{t:META_R(Y.de.v),p:`En la partida jugaste ${san(D.partidas[Y.de.pid]?.jug?.[Y.de.ply-1]||'')}.`}:{}),L=[];
  if(!Y.fin&&Y.exp&&m.t)L.push(enl('porq','Por qué'));if(Y.duda&&!Y.comp)L.push(enl('verm','Ver la mejor'));
  if(Y.fin&&Y.de)L.push(enl('dela','Volver a mi partida'));if(Y.fin&&Y.med){if(!Y.acabo)L.push(enl('sigm','Seguir la partida'));if(Y.med.peor?.x&&Y.med.peor.k<=Y.ms.length)L.push(enl('porq','Tu jugada más floja'))}
  pon_($('y-co'),`${m.t?`<h3>${esc(m.t)}</h3>`:''}${m.p?`<p>${esc(m.p)}</p>`:''}${L.length?`<p class="enls">${L.join('')}</p>`:''}${Y.med?listaM():''}`);
  pon_($('y-ch'),Y.fin&&Y.med?chip('otram','Otra vez')+chip('finm','Terminar',1):Y.fin?(Y.de?chip('denu','Otra vez'):chip('otra','Otra partida'))+chip('rev','Repasar',1):Y.duda&&!Y.comp?chip('igual','Jugarla igual')+chip('atras','Pensar otra',1)
    :acc('pista','Pista','i-pis',!mio)+acc('ame','Amenaza','i-ojo',!mio)+acc('atras','Deshacer','i-des',!mio||Y.ms.length<=(Y.med?Y.med.n0+1:1))+(Y.med?acc('planm','Plan','i-apr'):acc('rinde',Y.rend?'¿Seguro?':'Rendirse','i-ban')));ov_()
}
/* al pensar, el tablero va limpio: la última jugada está escrita arriba y al tocarla se marca un momento */
$('y-sub').onclick=()=>{const y=Y;if(!y?.ms.length||tPlay.arr)return;y.verU=1;const u=y.ms.at(-1);tPlay.o.ult=[u.from,u.to];tPlay.pinta();setTimeout(()=>{if(Y!==y)return;y.verU=0;if(y.ch.turn()===y.c&&!y.fin&&!y.duda){tPlay.o.ult=null;tPlay.pinta()}},1400)};
async function sigueY(arr){
  const y=Y,k=++y.k;y.marca=null;y.fle=[];y.duda=null;y.npista=0;ponY();
  const c=y.ch;if(y.med&&(c.game_over()||c.turn()===y.c&&(!faltaM().length||mediasM()>=TOPE_M)))return finM(y,arr);
  if(c.game_over()){y.fin=true;const mt=c.in_checkmate(),g=mt&&c.turn()!==y.c;y.msg={t:mt?(g?'Has ganado':'Has perdido'):'Tablas',p:`${mt?`Mate en la jugada ${y.ms.at(-1).num||Math.ceil(y.ms.length/2)}`:`En la jugada ${Math.ceil(y.ms.length/2)}`}${y.de&&D.partidas[y.de.pid]?`, desde donde se torció contra ${rival_(D.partidas[y.de.pid])}`:''}.`};Sonido.da(g?'fin':'mal');y.res=mt?(c.turn()==='w'?'0-1':'1-0'):'1/2-1/2';cierraY();return pintaY(arr)}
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
  const k=++y.k;y.duda=m;y.msg=null;y.comp=1;pintaY(arr);
  const a=y.ev||await y.pev;const b=a&&a.best===u?a:await Motor.busca(m.fen,{depth:14,ms:550,ya:true});if(Y!==y||y.k!==k)return;y.duda=null;y.comp=0;
  if(!a||!b){acepta();y.msg=null;return sigueY()}
  const q=clasUna(Wde(a,y.c),Wde(b,y.c),a.best===u);
  if(q.drop>=10){y.duda=m;const x=motivo({fen:f,mv:m,a,b,prev:y.ms.at(-1)});y.x={a,f};y.exp={fen:f,a,b,mv:m,prev:y.ms.at(-1),t:'Por qué'};y.ins={sq:m.to,cls:q.cls};y.msg={t:'Error',p:x.falta?x.que+' '+x.pista:x.que};if(b.pv&&!x.falta)y.fle=[{u:b.best,c:FL.r}];Sonido.da('mal');return pintaY()}
  acepta();y.exp={fen:f,a,b,mv:m,prev:y.ms.at(-2),t:'Tu última jugada'};y.ins={sq:m.to,cls:q.cls};y.msg={t:{best:'La mejor jugada',ok:'Buena jugada',imp:'Se puede mejorar'}[q.cls],c:CLS[q.cls].c,p:q.cls==='best'?frase(porque(f,a,{prev:y.ms.at(-2)})):q.cls==='imp'?`Era mejor ${conPq(san(juega(f,[a.best])[0].san),porque(f,a,{prev:y.ms.at(-2)}))}.`:''};const s=y.a==='guia'?y.ins:null,g=y.a==='guia'?y.msg:{};if(y.med){if(q.drop>=5&&q.drop>(y.med.peor?.drop||0))y.med.peor={drop:q.drop,k:y.ms.length,x:y.exp,t:`${san(m.san)}: era mejor ${conPq(san(juega(f,[a.best])[0].san),porque(f,a,{prev:y.ms.at(-2)}))}.`};const h=faltaM(),l=fal.find(z=>!h.includes(z));if(l)g.t=`Objetivo cumplido: ${l[0][0].toLowerCase()+l[0].slice(1)}`,g.c='var(--bien)',g.dura=1,Sonido.da('bien')}await sigueY2(y,g.t?g:null,s);
}
async function sigueY2(y,g,s){y.msg=g;y.ins=s;pintaY();return sigueY()}
$('y-co').onclick=$('y-ch').onclick=async e=>{const c=e.target.closest('button')?.dataset.c;if(!c||!Y)return;const y=Y;
  if(c==='porq'){const x=y.fin?y.med?.peor?.x:y.exp;return x&&porDlg(x,x.mv?`${san(x.mv.san)}, análisis`:'Por qué')}
  if(c==='atras'){y.exp=null;if(y.duda){y.duda=null}else{do{y.ch.undo();y.ms.pop();y.jug.pop()}while(y.ms.length&&y.ch.turn()!==y.c)}y.ins=null;y.msg=null;return sigueY()}
  if(c==='igual'){const m=y.duda;y.ch.move(m.san);y.ms.push(m);y.jug.push(m.san);y.msg=null;if(y.exp)y.exp.t='Tu última jugada';return sigueY()}
  if(c==='verm'){const B=juega(y.x.f,y.x.a.pv)[0];y.duda=null;y.ins=null;y.k++;y.ev=y.x.a;y.fle=[{u:y.x.a.best,c:FL.m}];y.msg={t:`Mejor: ${san(B.san)}`,p:frase(porque(y.x.f,y.x.a,{prev:y.ms.at(-1)}))};return pintaY()}
  if(c==='pista'){const f=y.ch.fen();if(y.ch.turn()!==y.c)return;const e0=y.ev||await y.pev,pm=y.med&&e0?await pistaM(y,f):null,a=pm?.ev||e0;if(Y!==y||!a||y.ch.fen()!==f)return;y.npista++;if(y.npista===1&&y.a!=='guia'){y.marca=[a.best.slice(0,2)];y.msg={t:'Pista',p:`${pm?.o?`Para «${pm.o[0].toLowerCase()+pm.o.slice(1)}», mueve`:'Mueve'} la pieza marcada. Toca «Pista» otra vez para ver la jugada.`}}else{if(y.med&&y.npista===2)y.med.pis=(y.med.pis||0)+1;y.exp={fen:f,a,prev:y.ms.at(-1),t:'Por qué'};y.fle=[{u:a.best,c:FL.m}];y.msg={t:`${pm?.o?'Para tu plan':'Mejor jugada'}: ${san(juega(f,[a.best])[0].san)}`,p:frase(porque(f,a,{prev:y.ms.at(-1)}))}}return pintaY()}
  if(c==='ame'){const f=y.ch.fen();if(y.ch.turn()!==y.c)return;const r=await amenaza(f,y.c);if(Y!==y||y.ch.fen()!==f)return;y.marca=null;y.fle=r.u?[{u:r.u,c:FL.r}]:[];y.msg={t:'Lo que busca el rival',p:r.t};return pintaY()}
  if(c==='planm'){y.msg={t:y.med.t,p:y.med.p};return pintaY()}if(c==='finm'){const v=y.med.vuelve;Y=null;return v()}if(c==='otram')return empiezaM(y.med.cu,y.med.x,y.med.vuelve);if(c==='sigm'){y.med=null;y.fin=false;y.msg=null;return sigueY()}
  if(c==='rinde'){if(!y.rend){y.rend=1;setTimeout(()=>{y.rend=0;if(Y===y&&!y.fin&&vista==='play')pintaY()},3000);return pintaY()}y.k++;y.fin=true;y.duda=null;y.res=y.c==='w'?'0-1':'1-0';y.msg={t:'Te has rendido',p:''};cierraY();return pintaY()}
  if(c==='rev'&&y.pid){Y=null;return abre(y.pid)}if(c==='otra'){Y=null;ve('jugar')}if(c==='denu')desde(y.fen0,y.c,y.de);if(c==='dela'){Y=null;abre(y.de.pid,y.de.ply)}};
/* planes de medio juego (medio.js): doce jugadas tuyas desde el final de una línea, con tres objetivos */
const TOPE_M=12,/* la clave lleva el título antiguo: así no se pierde lo ya hecho */medK=x=>x[0]&&'m'+hash((x[0]+' '+x[1]).replace('la ruptura e4 Aprovecha la ruptura','el golpe e4 Aprovecha el golpe')),nMed=(o,x)=>Math.min(2,o[medK(x)]||0),medL=(c,x)=>c.l.find(l=>l.n===x[0]);
const fensM=()=>[Y.med.f0,...Y.ms.slice(Y.med.n0).map(m=>m.fen)],faltaM=()=>{const F=fensM();return Y.med.g.filter(g=>!metaOk(g[1],F,Y.c))},mediasM=()=>Y.ms.slice(Y.med.n0).filter(m=>m.color===Y.c).length;
const listaM=()=>{const h=faltaM();return `<ul class="metas">${Y.med.g.map(g=>`<li${h.includes(g)?'':' class="ya"'}>${esc(g[0])}</li>`).join('')}</ul>`};
/* pista con el plan en la cabeza: entre las jugadas casi tan buenas como la mejor, la que cumple un objetivo o lo deja a una jugada */
async function pistaM(y,f){if(y.med.pi?.f===f)return y.med.pi;const h=faltaM(),F=fensM(),e=await Motor.busca(f,{depth:12,ms:700,multi:12,ya:true});if(!e?.lineas?.length||Y!==y)return null;const w=l=>Wde(l,y.c),L=e.lineas.filter(l=>l.best).sort((a,b)=>w(b)-w(a)),R=[];
  for(const l of L.filter(l=>w(L[0])-w(l)<6)){const m=juega(f,[l.best])[0];if(!m)continue;const A=[...F,m.fen];let o=h.find(g=>metaOk(g[1],A,y.c)),s=o?10:0;if(!o&&!jaque(m.fen)){for(const q of legales(flipT(m.fen))){const z=juega(flipT(m.fen),[q.from+q.to+(q.promotion||'')])[0];o=z&&h.find(g=>metaOk(g[1],[...A,z.fen],y.c));if(o)break}if(o)s=5}R.push({s:s-(w(L[0])-w(l))/10,o:o?.[0],l})}
  const b=R.sort((a,b)=>b.s-a.s)[0];return y.med.pi={f,ev:b?.o?b.l:null,o:b?.o}}
function empiezaM(cu,x,vuelve){const l=medL(cu,x),f0=finL(l);empieza({jug:[...l.j],c:cu.c,n:Math.min(3,cfg().n),a:'aviso',med:{cu,x,vuelve,t:x[1],p:x[2],g:x[3],f0,n0:l.j.length}});
  const y=Y;y.msg={t:x[1],p:x[2],dura:1};pintaY(true);y.med.ev0=Motor.estado==='listo'?Motor.busca(f0,{depth:14,ms:500,ya:true}):Promise.resolve(null)}
async function finM(y,arr){const M=y.med,k=y.k,g=y.ch;y.fin=true;y.acabo=g.game_over();y.msg={t:'Evaluando la posición final…'};pintaY(arr);$('y-ch').innerHTML='';
  const a=await M.ev0,b=y.acabo?{term:g.in_checkmate()?(g.turn()==='w'?0:100):50}:Motor.estado==='listo'?await Motor.busca(g.fen(),{depth:15,ms:700,ya:true}):null;if(Y!==y||y.k!==k)return;
  const n=3-faltaM().length,w0=a?Wde(a,y.c):50,w1=b?Wde(b,y.c):50,mal=w1<w0-12&&w1<65,mate=y.acabo&&g.in_checkmate()&&w1>50,ok=mate||n>=2&&!mal,nota=w=>w>=85?'ganada':w>=65?'mejor':w>40?'igualada':w>20?'peor':'perdida';
  const o={...apD(M.cu)},h=Plan.iso(new Date()),q=medK(M.x);const sola=(M.pis||0)<=2;if(ok&&sola&&o['d'+q]!==h){o[q]=nMed(o,M.x)+1;o['d'+q]=h}o.mh=h;guarda('ajustes',o);cuenta_('ape');Sonido.da(ok?'fin':'mal');
  y.msg={t:mate?'Has ganado por mate':ok?'Plan cumplido':n<2?'El plan se ha quedado a medias':'Objetivos cumplidos con pérdida de ventaja',c:ok?'var(--bien)':'var(--grave)',p:`${n} de 3 objetivos. Empezaste con una posición ${nota(w0)} y acabas con una ${nota(w1)}.${M.peor&&M.peor.k<=y.ms.length?` La jugada más débil, ${M.peor.t}`:''}${ok&&!sola?' Con más de dos ayudas no cuenta.':ok?nMed(o,M.x)<2?' Falta repetirlo otro día.':' Plan dominado.':' Inténtalo otra vez.'}`};pintaY()}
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
  pon_($('a-sig'),`<button class="port" data-er aria-hidden="true" tabindex="-1">${mini(c?c.fen:INI,{g:c?.col==='b'})}</button><div class="pcab"><h1>${c?n?'Tus errores':'Tus errores':'Aún no hay ejercicios'}</h1><p>${c?n?`${n} por repasar`:'Nada pendiente.':'Salen solos de tus errores al revisar una partida.'}</p>${c?`<button class="pri gran" data-er>${n?`Empezar, ${Math.min(n,TANDA)}`:'Repasar'}</button>`:''}</div>`);$('a-tms').textContent=`${ETAPAS.filter(domina).length} de ${ETAPAS.length}`;
  const Q=c=>c.c==='w'?'Con blancas':c.id===aj().rep?.d?'Contra 1.d4':'Contra 1.e4';
  $('a-apt').hidden=false;$('a-apt').lastElementChild.textContent=R.length?'Cambiar':'Elegir';pon_($('a-ape'),R.map((c,i)=>{const n=tocanL(c).length;return `<button class="aper" data-cu="${c.id}">${miniL(c.l[0],0,{c:KC[i%5]})}<span><small>${Q(c)}</small><b>${esc(c.n)}</b><i class="prg"><i style="width:${Math.round(prC(c)*100)}%"></i></i><small>${estC(c)}${n?`. ${n} por repasar`:''}</small></span></button>`}).join(''));
  pon_($('a-foc'),`<span>${esc(f.n)}</span><small>${esc(f.tema.n)}</small>`);$('a-foc').dataset.e=f.id;
  $('a-err').lastElementChild.textContent=cartas().length||'';
  /* en pantalla ancha, los cuatro temas con más errores tuyos, con la posición del último */
  const G=new Map();if(GRA.matches)for(const c of cartas())(G.get(c.tema)||G.set(c.tema,[]).get(c.tema)).push(c);const T4=[...G].filter(x=>x[0]).sort((a,b)=>b[1].length-a[1].length).slice(0,4),al=c=>D.partidas[c.pid]?.alta||0;$('a-tec').hidden=!T4.length;
  pon_($('a-tem4'),T4.map(([t,C])=>{const c=C.reduce((a,b)=>al(b)>al(a)?b:a);return `<button class="cub" data-tema="${esc(t)}">${mini(c.fen,{g:c.col==='b'})}<b>${esc(t)}</b>${C.length===1?'1 error':C.length+' errores'}</button>`}).join(''))}
const TANDA=10;
$('v-aprender').onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=b.dataset,vu=()=>ve('aprender');if(x.mas)return abreMas(x.mas);if(x.r)return eligeRep();if(x.cu)return abreCurso(curso(x.cu),vu);if(x.e)return abreEt(ETAPAS.find(z=>z.id===x.e),vu);if(x.tema)return entrena(cartas().filter(c=>c.tema===x.tema).sort((a,b)=>a.prox-b.prox).slice(0,8),vu);if('er' in x){const t=toca();return entrena((t.length?t:cartas().sort((a,b)=>a.prox-b.prox)).slice(0,TANDA),vu)}};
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
function carga(){const c=S.L[S.i];Object.assign(S,{c,njug:0,pistas:0,ultR:null,fen:c.fen,ult:c.ult,paso:0,fallos:0,npista:0,fin:false,err:null,mov:null,marca:null,fle:[],ins:null,oc:false,msg:null,hecho:false,det:'',k:(S.k||0)+1,pv:c.pv});
  const ms=juega(c.fen,c.pv,3);S.pasos=c.pasos?c.pasos:c.mate?Math.min(3,c.mate):ms[2]&&(ms[2].captured||ms[2].san.includes('+'))?2:1;pintaS()}
/* qué se pide: si hay mate corto se dice siempre, porque otra jugada ganadora no vale; si no, la idea del curso, salvo en los mezclados */
const corto=c=>c.mate>0&&c.mate<4,pideS=c=>corto(c)?c.mate===1?'Da mate en una jugada.':`Hay mate en ${c.mate}. Busca la primera jugada.`:!c.ocu&&ETAPAS.find(e=>e.id===c.cu)?.pide||'Busca la mejor jugada.';
/* lo último que jugó el rival, para situarse: solo si la posición viene de una partida */
function antesS(c){const g=D.partidas[c.pid],s=g&&!g.borrada&&g.jug?.[c.ply-2];if(!s)return '';const n=+c.fen.split(' ')[5],w=turno(c.fen)==='w';return `Las ${w?'negras':'blancas'} acaban de jugar ${w?n-1+'…':n+'.'}${san(s)}.`}
function pintaS(arr){
  const c=S.c,d=D.partidas[c.pid],mia=d&&!d.borrada;$('s-tit').textContent=c.jue?c.n:'Ejercicios';$('s-sub').textContent=c.jue?META_[c.jue][0]:mia?`De tu partida contra ${rival_(d)}`:c.ocu?'':c.tema||'';
  tSol.pon({fen:S.fen,gir:c.col==='b',ult:S.fin||S.err?S.ult:null,marca:S.marca,fle:S.fle,ins:S.ins,mover:S.fin||S.oc?'':c.col,quieto:arr});
  const m=S.msg||{t:`Juegan ${c.col==='w'?'blancas':'negras'}`,g:c.jue?META_[c.jue].join('. ').replace('..','.'):[antesS(c),corto(c)||!mia?pideS(c):''].filter(Boolean).join(' ')};
  pon_($('s-co'),`<h3${m.c?` class="jt" style="--c:${m.c}"`:''}>${m.s?`<i class="sg">${m.s}</i>`:''}${esc(m.t)}</h3>${m.g?`<p class="mu">${esc(m.g)}</p>`:''}${m.p?`<p>${esc(m.p)}</p>`:''}${m.p2?`<p>${esc(m.p2)}</p>`:''}${m.v?`<p class="lv">${esc(m.v)}</p>`:''}${m.q?`<p>${esc(m.q)}</p>`:''}${S.fin?`<p class="enls">${c.jue?enl('rej','Jugarlo otra vez'):enl('lin','Ver la línea en el tablero')}${mia?enl('par','Ver en la partida'):''}</p>${S.det||''}`:''}`);sinRep($('s-co'),$('s-co'));
  pon_($('s-ch'),S.fin?chip('sig',S.i<S.L.length-1?'Siguiente':'Terminar',1):S.err?chip('sol','Ver la mejor')+chip('otrav','Otra vez',1):chip('pista','Pista')+chip('sol','Ver solución'));ov_();
}
const numS=(f,m)=>numera(f,[m]);
/* la explicación al acabar. En los ejercicios de tus partidas el texto guardado junta la buena y lo que pasó con la que jugaste: aquí se separan.
   Si la línea se corta con piezas por capturar se dice, para que no parezca que se te ha olvidado */
function explS(c,t,bueno){const L=juega(c.fen,c.pv,7),i=c.jugo?c.texto.search(/\. (?=[A-ZÁÉÍÓÚÑ])/):-1,x=/^Mejor era ([^:]+): /.exec(c.texto),o={t,p:c.texto,v:L.length>1?numera(L[0].fen,L.slice(1)):'',q:''};
  if(x){const a=c.texto.slice(x[0].length,i>0?i+1:undefined);o.p=bueno?cap(a):`Mejor aún era ${x[1]}: ${a}`;if(i>0)o.p2=`En la partida jugaste ${san(c.jugo)}. ${c.texto.slice(i+2)}`}
  const f=L.at(-1)?.fen;if(f&&!new Chess(f).game_over()){const V=new Map();for(const h of colgadas(f,c.col))if(h.v>=2&&!V.has(h.sq))V.set(h.sq,de_(h.t,h.sq));const H=[...V.values()].slice(0,3);if(H.length)o.q=`${turno(f)===c.col?'Y puedes capturar':'Y amenazas capturar'} ${H.length>1?H.slice(0,-1).join(', ')+' y '+H.at(-1):H[0]}.`}
  return o}
/* el porqué completo al acabar un ejercicio: la buena y, si salió de una partida, lo que jugaste */
function detS(){const s=S,c=s.c;if(c.jue||Motor.estado!=='listo')return;const g=c.pid&&D.partidas[c.pid]&&!D.partidas[c.pid].borrada?G_(c.pid):null,i=c.ply-1,ok=g?.mv[i]?.fb===c.fen,mv=c.jugo?juega_(c.fen,c.jugo):null,x={fen:c.fen,u:c.pv[0],mia:true,mv:mv&&detU(mv)!==c.pv[0]?mv:null,prev:ok?g.mv[i-1]:null};
  if(ok&&g.pos[i].ev?.pv?.[0]===c.pv[0]){x.a=g.pos[i].ev;if(x.mv&&g.pos[i+1].ev)x.b=g.pos[i+1].ev}
  const k=detK(x);s.det=detH(detC.get(k))||detE;aFondo(x).then(r=>{if(S!==s||s.c.id!==c.id||!s.fin)return;s.det=detH(r);pintaS()})}
async function intenta(u,arr){
  if(S.c.jue)return intentaJ(u,arr);const f=S.fen,k=S.k,c=S.c,m=juega(f,[u])[0];if(!m)return;const bueno=S.pv[0]===u||m.san.includes('#');S.marca=null;S.fle=[];S.ult=[m.from,m.to];S.fen=m.fen;S.oc=true;
  let vale=bueno,e=null;if(!bueno){pintaS(arr);e=await Motor.busca(m.fen,{depth:15,ms:700,ya:true});if(!S||S.k!==k)return;vale=e&&c.bw-Wde(e,c.col)<4&&!(corto(c)&&!(e.mate!=null&&(e.mate>0)===(c.col==='w')&&Math.abs(e.mate)<c.mate-S.paso))}
  if(vale){S.ins={sq:m.to,cls:'best'};S.paso++;
    const r=bueno&&!m.san.includes('#')&&S.paso<S.pasos?juega(m.fen,S.pv.slice(1),2):[];
    if(r.length===2){S.msg={t:numS(f,m),s:'✓',c:'var(--bien)',p:`El rival responde ${numS(m.fen,r[0])}. Sigue.`};pintaS(arr);await new Promise(x=>setTimeout(x,700));if(!S||S.k!==k)return;S.pv=S.pv.slice(2);S.fen=r[0].fen;S.ult=[r[0].from,r[0].to];S.ins=null;S.oc=false;return pintaS()}
    S.fin=true;Sonido.da('bien');nota(!S.fallos&&S.npista<2);S.msg={...explS(c,numS(f,m),bueno),s:'✓',c:'var(--bien)'};detS();return pintaS(arr)}
  /* ganar sin dar mate no es un fallo: se dice y se vuelve a intentar. En el fallo la jugada se queda a la vista con su porqué, sin decir la buena */
  const ga=corto(c)&&e&&c.bw-Wde(e,c.col)<4;S.err={f};if(ga){S.ins=null;S.msg={t:numS(f,m),p:`También ganas, pero ${c.mate-S.paso>1?`hay mate en ${c.mate-S.paso}`:'hay mate en una'}.`};return pintaS(arr)}
  Sonido.da('mal');S.fallos++;S.ins={sq:m.to,cls:'mal'};const r=e?.pv?.length?juega(m.fen,e.pv,3):[];S.msg={t:numS(f,m),s:'✕',c:'var(--grave)',p:r.length?`El rival contesta ${numera(m.fen,r)}.`:''};pintaS(arr);
  if(!e||Motor.estado!=='listo')return;const a=await Motor.busca(f,{depth:15,ms:700,ya:true});if(!S||S.k!==k||!S.err||!a?.pv?.length)return;const x=motivo({fen:f,mv:m,a,b:e});if(x.que){S.msg={...S.msg,p:x.que};pintaS()}
}
function nota(ok){if(S.hecho)return;S.hecho=true;if(S.c.cu){if(ok)S.bien++;return notaCurso(S.c,ok)}const c={...S.c};if(ok){S.bien++;c.ok++;c.caja=Math.min(6,c.caja+1)}else{c.mal++;c.caja=0;if(S.L.filter(x=>x.id===c.id).length<2&&!S.vuelve)S.L.push(c)}
  c.prox=ok?Date.now()+INTER[c.caja]*DIA:Date.now();S.L[S.i]=S.c=c;guarda('cartas',c);cuenta_('rep')}
$('s-co').onclick=$('s-ch').onclick=e=>{const b=e.target.closest('button')?.dataset.c;if(!b||!S)return;const c=S.c;if(c.jue&&(b==='pista'||b==='sol'))return pistaJ(b==='sol');if(b==='rej')return carga();
  if(b==='otrav'&&S.err){S.fen=S.err.f;S.err=null;S.ult=S.paso?S.ult:c.ult;S.ins=null;S.fle=[];S.msg=null;S.oc=false;S.k++;return pintaS()}
  if(b==='pista'&&!S.oc){S.npista++;S.msg={t:`Juegan ${c.col==='w'?'blancas':'negras'}`,p:S.npista===1?c.pista:'Mueve la pieza marcada.'};if(S.npista>1)S.marca=[S.pv[0].slice(0,2)];pintaS()}
  if(b==='sol'){S.fallos++;S.fin=true;S.k++;nota(false);S.err=null;S.msg={...explS(c,numS(c.fen,juega(c.fen,c.pv)[0]),true),c:'var(--bien)'};detS();const m=juega(c.fen,c.pv)[0];S.fen=c.fen;S.ult=S.ins=null;S.fle=[];pintaS();const k=S.k,s=S;setTimeout(()=>{if(S!==s||s.k!==k)return;s.fen=m.fen;s.ult=[m.from,m.to];s.ins={sq:m.to,cls:'best'};pintaS()},420)}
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
  if(d.fin&&!antes){Sonido.da('fin');const r=Plan.racha(dias());aviso(`Sesión de hoy hecha.${r.n>1?` ${r.n} días seguidos.`:''}`)}cuentaFondo()}
function cuenta_(k,n=1){const d={...dia()},h=new Date();if(d.ini==null)d.ini=h.getHours()*60+h.getMinutes();d['h_'+k]=(d['h_'+k]||0)+n;guardaDia(d)}
/* una partida jugada fuera también acaba la sesión */
function miraDia(){const d=dia();if(!d.fin&&D.ajustes[d.id]&&d.ts.length&&!falta_(d).length)guardaDia({...d})}
const nEj=n=>n===1?'1 ejercicio':n+' ejercicios';
const TAREA={ape:{t:()=>{const x=apeHoy();return x?x.c.n:'Tus aperturas'},p:()=>{const x=apeHoy();return x?x.p[1]+'.':'Ya las tienes.'}},lin:{t:n=>n===1?'Repasar 1 paso de apertura':`Repasar ${n} pasos de apertura`,p:()=>'Repaso programado para hoy.'},rep:{t:n=>`Repasar ${nEj(n)}`,p:()=>'Los programados para hoy, sacados de tus errores.'},eta:{t:()=>focoHoy().n,p:n=>`${focoHoy().tema.n}: ${nEj(n)}.`},par:{t:()=>'Jugar una partida',p:()=>'Ritmo de 10 o 15 minutos.'},rev:{t:()=>'Revisar una partida',p:()=>{const d=sinVer();return d?`${d.yo==='w'?d.ne:d.bl}: recorre tus errores con «Siguiente error».`:'La que acabes de jugar.'}}};
const resumenDia=d=>falta_(d).map(([k,n])=>k==='rep'?nEj(n-hecho(d,k)):k==='lin'?'repasar líneas':k==='ape'?'tu apertura':k==='eta'?`curso de ${focoHoy().n.toLowerCase()}`:k==='par'?'una partida':'revisar una partida').reduce((a,x,i,L)=>a+(i?i===L.length-1?' y ':', ':'')+x,'');
const alHoy=()=>ve('hoy');
function haz(k){const d=dia(),n=(d.ts.find(t=>t[0]===k)?.[1]||5)-hecho(d,k);
  if(k==='lin'){const L=tocaL().slice(0,Math.max(1,n));if(L.length)return linEmp(L[0],'examen',L.slice(1),alHoy);cuenta_('lin',Math.max(1,n));return pinta()}
  if(k==='ape'){const x=apeHoy();if(x)return hazAp(x.c,x.p[0],alHoy);cuenta_('ape');return pinta()}
  if(k==='rep'){const L=toca().slice(0,Math.max(1,n));if(L.length)return entrena(L,alHoy);cuenta_('rep',Math.max(1,n));return pinta()}
  if(k==='eta'){const e=focoHoy();return (e.pi||e.not||e.ame)&&etD(e).vista?practica(e,Math.max(1,n),alHoy):abreEt(e,alHoy)}
  if(k==='par'){$('d-jug').showModal();return}
  const p=sinVer();if(p)return abre(p.id);aviso('No quedan partidas por revisar.')}
/* título, detalle y tablero de cada parte de la sesión. En los ejercicios no se pone flecha: sería la solución */
const CARTEL={ape:()=>{const x=apeHoy();if(!x)return {t:'Tus aperturas',p:'Todos los pasos aprendidos',f:INI};const l=x.p[0]==='ver'&&nuevaL(x.c)||x.c.l[0],z=antesL(l);return {t:x.c.n,p:x.p[1],...z}},
  lin:n=>{const L=tocaL().slice(0,n),C=[...new Set(L.map(l=>l.cu))];return {t:'Repaso de aperturas',p:L.length?`${L.length===1?'1 línea':L.length+' líneas'}: ${C.length>1?C.slice(0,-1).join(', ')+' y '+C.at(-1):C[0]}`:'Sin líneas pendientes',...iniL(L[0])}},
  rep:n=>{const c=toca()[0];return {t:nEj(n),p:'Sacados de tus errores',f:c?.fen||INI,g:c?.col==='b'}},
  eta:n=>{const e=focoHoy(),x=ejE(e);return {t:e.n,p:`${nEj(n)} de ${e.tema.n.toLowerCase()}`,f:x?.fen||e.jue?.[0]?.[1]||INI,g:x?.col==='b',a:x&&!e.ame&&!e.pen?x.pv[0]:''}},
  par:()=>({t:'Una partida',p:'De 10 o 15 minutos',f:INI}),
  rev:()=>{const d=sinVer();return d?{t:rival_(d),p:'Partida por revisar',f:finD(d),g:d.yo==='b'}:{t:'Revisar una partida',p:'La próxima que juegues',f:INI}}};
const HECHO={ape:'Apertura',lin:"Repaso",rep:'Ejercicios',eta:'Tema',par:'Partida',rev:'Revisión'};
const MIN={ape:()=>7,lin:n=>2*n,rep:n=>n,eta:n=>n,par:()=>15,rev:()=>5},mi_=n=>n>=60?'1 hora':n+' min',nEj_=n=>`${n} ${n===1?'ejercicio':'ejercicios'}`;
const FILA={ape:()=>apeHoy()?.c.n||'Tus aperturas',lin:()=>'Repaso de aperturas',rep:n=>nEj_(n)+' de tus partidas',eta:()=>focoHoy().n,par:()=>'Jugar una partida',rev:()=>{const d=sinVer();return d?`Repasar contra ${rival_(d)}`:'Repasar la partida'}};
const lin_h=(k,t,d)=>`<button class="lin_" data-h="${k}"><span>${esc(t)}</span><small>${esc(d)}</small></button>`;
function pintaHoy(){const d=dia(),con=vivas().some(d=>d.lista),r=Plan.racha(dias()),est=d.ts.map(([k,n])=>({k,n,x:Math.min(n,hecho(d,k))})),pen=est.filter(t=>t.x<t.n),hoy=cap(new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric',month:'long'}).format(new Date()));let P,f='',s=hoy;
  if(!con)P=primero();
  else if(!pen.length){s=r.n>1?`Hecho. Llevas ${r.n} días seguidos`:'Hecho';const z=focoHoy(),x=ejE(z),q=REM().find(y=>y.h!==2&&y.c.bw>=65&&gano(y.d)!=='g'&&gano(y.d)),b=leyendo();
    P=q?{t:'Ventaja sin convertir',p:`Contra ${rival_(q.d)}. Juégala desde aquí.`,f:q.c.fen,g:q.c.col==='b',b:'Jugarla',ir:()=>desde(q.c.fen,q.c.col,{pid:q.c.pid,ply:q.c.ply,v:Math.round(q.c.bw)})}:{t:z.n,p:z.tema.n,f:x?.fen||INI,g:x?.col==='b',b:'Practicar',k:'mas'};
    f=(b?lin_h('leer','Seguir leyendo '+b.titulo,'Página '+b.sitio.pag):'')+(toca().length?lin_h('masr',nEj_(Math.min(8,toca().length))+' más',mi_(Math.min(8,toca().length))):'')+lin_h('prog','Ver cómo vas','')}
  else{const z=CARTEL[pen[0].k](pen[0].n);P={...z,k:pen[0].k,p:pen[0].x?`Llevas ${pen[0].x} de ${pen[0].n}`:z.p,b:est.some(t=>t.x)?'Seguir':'Empezar, '+mi_(d.min)};f=pen.slice(1).map(t=>lin_h(t.k,FILA[t.k](t.n),mi_(MIN[t.k](t.n-t.x)))).join('')}
  primero_=P.ir;$('h-fe').textContent=s;pon_($('h-por'),`<button class="port" data-h="${P.k||'ini'}" aria-hidden="true" tabindex="-1">${mini(P.f,{g:P.g,a:P.a})}</button><div class="pcab"><h2>${esc(P.t)}</h2><p>${esc(P.p)}</p><button class="pri gran" data-h="${P.k||'ini'}">${P.b||'Empezar'}</button></div>`);
  pon_($('h-l'),f);$('h-la').hidden=!con||!GRA.matches;if(con&&GRA.matches){pon_($('h-la'),ladoHoy());leeLib().then(()=>{if(vista==='hoy'&&GRA.matches)pon_($('h-la'),ladoHoy())})}$('h-ed').hidden=!con||!pen.length;clearTimeout(fotoT);fotoT=setTimeout(()=>window.requestIdleCallback?requestIdleCallback(foto_):foto_(),3000)}
/* pantalla ancha: al lado van el libro a medias, la última partida y los días de la semana */
const GRA=matchMedia('(min-width:900px)'),APA=matchMedia('(min-width:900px) and (min-aspect-ratio:1001/1000)');for(const m of [GRA,APA])m.addEventListener('change',()=>{for(const k in pint_)delete pint_[k];pinta()});
const CLARA=['#d8c6a0','#b98a3c'],tapaA=f=>{const F=f.fen||INI.split(' ')[0],T=[];for(const x of F)if(x!=='/'){if(+x)for(let i=0;i<+x;i++)T.push('');else T.push(x)}let m=-1,o=[0,0];for(let y=0;y<5;y++)for(let x=0;x<4;x++){let n=0;for(let a=0;a<4;a++)for(let b=0;b<5;b++)if(T[(y+a)*8+x+b])n++;if(n>m){m=n;o=[y,x]}}let h='';for(let a=0;a<4;a++)for(let b=0;b<5;b++){const p=T[(o[0]+a)*8+o[1]+b];if(p)h+=`<i class="pz ${p<'a'?'w':'b'}${p.toLowerCase()}" style="left:${b*20}%;top:${a*25}%"></i>`}
  return `<button class="tapa${CLARA.includes(f.color)?' cl':''}" data-h="leer" aria-hidden="true" tabindex="-1" style="background-color:${esc(f.color||'#2f5d56')}"><b>${esc(f.titulo)}</b><span>${h}</span></button>`};
const comoFue=d=>[RESU[gano(d)]?.[0],d.yo?'con '+COLN(d.yo):''].filter(Boolean).join(' ');
function ladoHoy(){const b=leyendo(),u=vivas().find(d=>d.tc||d.lista),H=new Set(dias().filter(d=>d.fin).map(d=>d.id.slice(4))),hoy=new Date(),L=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()-(hoy.getDay()+6)%7,12);
  return (b?`<section><div class="dia_ sl"><b>Leyendo</b></div><div class="lh">${tapaA(b)}<div><b>${esc(b.sitio.tit||b.titulo)}</b><p>Página ${b.sitio.pag} de ${b.pags}</p><button class="lig" data-h="leer">Seguir</button></div></div></section>`:'')
   +(u?`<section><div class="dia_ sl"><b>Tu última partida</b></div><div class="lh"><button class="port" data-id="${esc(u.id)}" aria-hidden="true" tabindex="-1">${mini(finD(u),{g:u.yo==='b'})}</button><div><b>${esc(rival_(u))}</b><p>${esc([comoFue(u),corta_(u.ape)].filter(Boolean).join('\n'))}</p><button class="lig" data-id="${esc(u.id)}">${u.lista?'Repasar':'Revisar'}</button></div></div></section>`:'')
   +`<section><div class="dia_ sl"><b>Esta semana</b></div><div class="sm7">${[...'LMXJVSD'].map((x,i)=>{const d=new Date(L);d.setDate(d.getDate()+i);const k=Plan.iso(d),s=H.has(k);return `<span class="${s?'s':''}${k===Plan.iso(hoy)?' h':''}" role="img" aria-label="${FD[0].format(d)}: ${s?'sesión hecha':k===Plan.iso(hoy)?'hoy':k>Plan.iso(hoy)?'por venir':'sin sesión'}">${x}</span>`}).join('')}</div></section>`}
$('h-la').onclick=e=>{const b=e.target.closest('button'),x=b?.dataset;if(!x)return;if(x.id)return abre(x.id);if(x.h==='leer')leeL(leyendo().id)};
let primero_=null;$('h-por').onclick=e=>{const k=e.target.closest('[data-h]')?.dataset.h;if(!k)return;if(k==='ini')return primero_?.();k==='mas'?abreEt(focoHoy(),alHoy):haz(k)};
$('h-l').onclick=e=>{const k=e.target.closest('[data-h]')?.dataset.h;if(k==='leer')return leeL(leyendo().id);if(k==='prog')return ve('progreso');if(k==='masr')return entrena(toca().slice(0,8),alHoy);if(k)haz(k)};
/* foto de Hoy para la próxima vez: index.html la pone nada más abrir, mientras se leen los datos. Solo vale el mismo día */
let fotoT=0,fotoK='';const FOTO=['h-por','h-l','h-la'];
function foto_(){if(vista!=='hoy'||!lista_||document.hidden)return;const x={d:Plan.iso(new Date()),p:{}};
  for(const id of FOTO)x.p[id]={h:$(id).html_||'',o:$(id).hidden};const k=JSON.stringify(x);if(k===fotoK)return;try{for(const id of FOTO)x.p[id].i=[...$(id).querySelectorAll('.mini')].map(m=>m.firstElementChild?.tagName==='CANVAS'?m.firstElementChild.toDataURL('image/webp',.92):m.firstElementChild?.src||'');localStorage.setItem('aj2-foto2',JSON.stringify(x));fotoK=k}catch(e){try{localStorage.removeItem('aj2-foto2')}catch(x){}}}
/* cambiar la sesión: tiempo, partes y tema, todo en la misma ventana */
const QUE={ape:'Tu apertura',lin:'Repaso de aperturas',rep:'Ejercicios de tus errores',eta:'Tema',par:'Jugar una partida',rev:'Revisar una partida'};
function pintaSes(){const d=dia(),e=focoHoy();$('h-min').innerHTML=[10,20,30,60].map(m=>`<button data-m="${m}" aria-pressed="${d.min===m}">${m===60?'1 hora':m+' min'}</button>`).join('');
  $('h-q').innerHTML=d.ts.map(([k,n])=>`<div class="quita"><span>${QUE[k]}${n>1?` (${n})`:''}</span>${hecho(d,k)>=n?'<span class="mu">Hecho</span>':`<button class="pil" data-q="${k}" aria-label="Quitar: ${QUE[k]}">Quitar</button>`}</div>`).join('');
  $('h-an').innerHTML=['lin','ape','rep','eta','par','rev'].filter(k=>!d.ts.some(t=>t[0]===k)&&(k!=='ape'||apeHoy())&&(k!=='rep'||toca().length)&&(k!=='lin'||tocaL().length)).map(k=>`<button class="pil" data-a="${k}">+ ${QUE[k]}</button>`).join('');
  $('h-fo').innerHTML=`<b>${esc(e.n)}</b>`;$('h-fp').textContent=elegida()?'Tema elegido por ti.':e===focoAuto()?'Elegido por los errores de tus últimas partidas.':e.idea;$('h-fa').hidden=!elegida()}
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
    if(test){if(r.bien>=9&&X.length===10){guarda('ajustes',{...etD(e),ex:1});aviso(`${r.bien} de 10 en el examen: etapa dominada.`)}else aviso(`${r.bien} de ${X.length}. Se necesitan 9 de 10.`)}vuelve()})}
function notaCurso(c,ok){const e=ETAPAS.find(e=>e.id===c.cu),o=conDia(etD(e));o.u=((ok?'1':'0')+ult_(o)).slice(0,20);o['e'+c.ce]=ok?1:0;o.p=Math.max(0,Math.min(1,(o.p??.2)+(ok?.05:-.06)));guarda('ajustes',o);
  if(!ok){const id='k'+hash(c.fen);if(!D.cartas[id]||D.cartas[id].borrada)guarda('cartas',{id,fen:c.fen,ult:c.ult,pv:c.pv,col:c.col,mate:c.mate,bw:c.bw,pasos:c.pasos,tema:'Curso: '+e.n,pista:c.pista,texto:c.texto,pid:'',caja:0,ok:0,mal:1,prox:Date.now()+DIA/2})}
  cuenta_('eta')}
const alEt=e=>{const v=Q?.vuelve||(()=>ve('aprender'));return ()=>abreEt(e,v)};
$('v-eta').querySelector('[data-atras]').onclick=()=>{const f=Q?.vuelve;Q=null;f?f():ve(base)};$('q-ot').onclick=()=>{Q.k++;pintaEt()};
$('q-go').onclick=()=>practica(Q.e,8,alEt(Q.e));$('q-te').onclick=()=>practica(Q.e,10,alEt(Q.e),true);$('q-mi').onclick=()=>entrena(misC(Q.e).slice(0,12),alEt(Q.e));
$('q-re').onclick=()=>practicaN(Q.e,1e9,alEt(Q.e),true);$('q-ch').onclick=()=>chuleta();
$('q-fa').onclick=()=>{ponAj({foco:Q.e.id});const d=D.ajustes[dia().id];if(d&&!d.fin)guardaDia({...d,fo:Q.e.id});aviso('Añadido a tus próximas sesiones.');pintaEt()};
$('q-ju').onclick=e=>{const i=e.target.closest('button')?.dataset.j;if(i==null)return;const x=Q.e,[t,fen,meta]=x.jue[i];entrena([{id:'j',jue:meta,n:t,cu:x.id,ji:+i,fen,col:turno(fen),pv:[],ult:null,pista:x.tip,texto:''}],alEt(x))};
/* leer y escribir jugadas (reglas y textos en notacion.js) */
let K=null;const tNot=new Tablero($('t-not'),u=>leida(u));
const comaN=n=>n.toFixed(1).replace('.',',');
const textoN=o=>{const u=o.u||'',b=[...u].filter(x=>x!=='0').length;return `Últimas ${u.length}: ${b} bien, a unos ${comaN(Notacion.media(o.s||[]))} s cada una.`};
function chuleta(){$('d-chl').innerHTML=Notacion.CHU.map(([t,L])=>`<h3 class="gr">${esc(t)}</h3><dl class="chu">${L.map(([es,en,p])=>`<dt>${esc(NOTA==='es'?es:en)}</dt><dd>${esc(p)}</dd>`).join('')}</dl>`).join('')+(NOTA==='es'?'<p class="mu" style="margin-top:12px">En inglés las piezas son N (caballo), B (alfil), R (torre), Q (dama) y K (rey).</p>':'');$('d-chu').showModal();$('d-chu').scrollTop=0}
$('d-chc').onclick=()=>$('d-chu').close();
function practicaN(e,n,vuelve,reto){const G=vivas().filter(d=>d.jug?.length>12).map(d=>({jug:d.jug,fen0:d.fen0}));if(G.length<8)G.push(...LINEAS.map(l=>({jug:l.j})));
  K={e,n,vuelve,reto,G,i:0,bien:0,rep:[],s:[],r:Math.floor(Math.random()*8),av:Notacion.avance(etD(e))};ve('not');preguntaN();
  if(reto){const k=K;k.fin0=Date.now()+60000;const tic=()=>{if(K!==k)return;const q=Math.max(0,k.fin0-Date.now());$('n-pr').style.transform=`scaleX(${q/60000})`;if(q)return setTimeout(tic,200);const o=etD(e),m=k.bien>(o.rec||0);if(m)guarda('ajustes',{...o,rec:k.bien});K=null;vuelve();aviso(`${k.bien} ${k.bien===1?'casilla':'casillas'} en un minuto.${m?' Nuevo récord.':` Tu récord es ${o.rec||0}.`}`)};tic()}}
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
  $('n-tit').textContent=k.reto?'Reto de 1 minuto':k.e.n;$('n-sub').textContent=k.reto?`${k.bien} ${k.bien===1?'acierto':'aciertos'}`:q.otra?'Repetición':`${Math.min(k.i+1,k.n)} de ${k.n}`;if(!k.reto)$('n-pr').style.transform=`scaleX(${Math.min(1,k.i/k.n)})`;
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
  $('n-ch').innerHTML=f?(f.auto?'':chip('sig','Seguir',1)):q.t==='cabeza'?q.op.map((o,i)=>chip('o'+i,esc(o))).join(''):k.reto?'':(q.t==='escribe'?chip('rep','Verla otra vez'):'')+(k.e.not==='cas'?chip('co',k.co?'Quitar las letras':'Enseñar letras y números'):chip('chu','Signos'))+(q.t==='cabeza'?'':chip('nose','No lo sé'));
  pintaTN()}
function respondeN(ok,{per=true,...x}={}){const k=K,q=k.q,seg=(performance.now()-k.t0)/1000;if(k.fin)return;k.vista_=null;
  Sonido.da(ok?'bien':'mal');if(!q.otra){k.i++;if(ok)k.bien++;k.s.push(seg);if(!ok&&!k.reto)k.rep.push(q);
    guarda('ajustes',Notacion.apunta(conDia(etD(k.e)),!ok?0:per&&!k.co&&seg<=k.e.seg?2:1,seg,q.t==='toca'||q.t==='nombra'?q.sq:''));if(k.i%2===0&&!k.reto)cuenta_('eta')}
  else if(!ok)k.rep.push({...q,otra:false});
  const auto=k.reto?(ok?250:1100):ok&&per?q.t==='toca'||q.t==='nombra'?500:1100:0;k.fin={ok,auto,...x};pintaK();if(auto)setTimeout(()=>{if(K===k&&k.q===q)preguntaN()},auto)}
function tocada(sq){const q=K.q,ok=sq===q.sq;respondeN(ok,{t:ok?q.sq:`Esa es ${sq}`,p:ok?'':Notacion.donde(q.sq,q.gir),ins:{sq,cls:ok?'best':'grave'}})}
function leida(u){const k=K,q=k?.q;if(!q||k.fin||q.t!=='lee')return;const m=juega(q.fb,[u])[0];if(!m)return;const ok=u===q.m.from+q.m.to+(q.m.promotion||'');k.fen_=m.fen;k.ult=[m.from,m.to];
  if(!ok)setTimeout(()=>{if(K===k&&k.q===q){k.fen_=q.fb;k.ult=null;k.fin.ins=null;k.fin.fle=[{u:q.m.from+q.m.to,c:FL.m}];pintaTN()}},1100);
  respondeN(ok,{t:ok?jugN(q):`Es ${q.en?m.san:san(m.san)}`,p:(ok?'':`Era ${jugN(q)}. `)+Notacion.habla(q.m),ins:{sq:m.to,cls:ok?'best':'grave'}})}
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
  if(c[0]==='o'){const o=q.op[+c.slice(1)],ok=o===q.b;respondeN(ok,{t:ok?'Correcto':'No exactamente',p:/^Nada/.test(q.b)?`${q.sq} queda vacía.`:`En ${q.sq} queda ${q.b[0].toLowerCase()+q.b.slice(1)}.`});if(!ok){let i=0;const tic=()=>{if(K!==k||k.q!==q||i>=q.ms.length)return;const m=q.ms[i++];k.fen_=m.fen;k.ult=[m.from,m.to];pintaTN();setTimeout(tic,800)};setTimeout(tic,500)}}};
addEventListener('keydown',e=>{if(vista!=='not'||!K||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;const t=e.key;
  if(K.fin){if(t==='Enter'&&!K.fin.auto){e.preventDefault();preguntaN()}return}
  if(t==='Enter'){if(K.txt){e.preventDefault();teclaN('ok')}}else if(t==='Backspace'){e.preventDefault();teclaN('⌫')}
  else if(/^[oO0]$/.test(t)&&K.q.t==='escribe'){K.txt=/^O-O/.test(K.txt)?'O-O-O':'O-O';pintaK()}
  else if(/^[a-h1-8x+#=]$/.test(t)||Notacion.PZ.some(x=>x[NOTA==='es'?1:2]===t))teclaN(t)});
/* finales que se juegan enteros contra Stockfish: se vigila que no se escape el resultado */
const META_={mate:['Da mate',''],corona:['Corona el peón','Tienes que llegar a dama sin que te la capturen.'],tablas:['Saca tablas','Aguanta sin perder.']};
async function intentaJ(u,arr){const s=S,k=s.k,c=s.c,f=s.fen,m=juega(f,[u])[0];if(!m)return;const C=()=>S===s&&s.k===k,g=new Chess(m.fen);s.marca=null;s.fle=[];s.ult=[m.from,m.to];s.fen=m.fen;s.oc=true;s.msg={t:'Piensa el rival…'};
  const gana=p=>{s.fin=true;s.ins={sq:m.to,cls:'best'};s.msg={t:'Conseguido',c:'var(--bien)',p};const o=etD({id:c.cu});const hoy=Plan.iso(new Date());if(!s.pistas){if(o['jd'+c.ji]!==hoy)guarda('ajustes',{...o,['j'+c.ji]:nJue(o,c.ji)+1,['jd'+c.ji]:hoy});if(nJue(o,c.ji)<2)s.msg.q='Repítelo otro día: cuenta como dominado cuando sale tres días distintos.'}else s.msg.q='Has usado ayuda: repítelo sin ella para que cuente.';cuenta_('eta',4);pintaS(arr)};
  const mal=(t,p)=>{s.fallos++;s.ins={sq:m.to,cls:'mal'};s.msg={t,c:'var(--grave)',p};pintaS(arr);setTimeout(()=>{if(!C()||s.fin)return;s.fen=f;s.ult=s.ultR||null;s.ins=null;s.oc=false;s.msg={t:'Prueba otra jugada',p:META_[c.jue][1]};pintaS()},2600)};
  if(g.in_checkmate())return gana(`Mate en ${s.njug+1} jugadas.`);
  if(g.in_stalemate())return c.jue==='tablas'?gana('Ahogado: tablas.'):mal('Ahogado: son tablas','El rey se queda sin jugadas y no está en jaque: tablas por ahogado.');
  if(g.insufficient_material())return c.jue==='tablas'?gana('No queda material para dar mate.'):mal('Así es tablas','Ya no queda material para ganar.');
  if(m.promotion&&c.jue==='corona'&&!legales(m.fen).some(x=>x.to===m.to))return gana('Peón coronado y a salvo.');
  pintaS(arr);const e=await Motor.busca(m.fen,{depth:18,ms:450,ya:true});if(!C()||!e)return;const w=Wde(e,c.col);
  if(c.jue==='tablas'?w<18:w<80)return mal(c.jue==='tablas'?'Con esa pierdes':'Esa jugada pierde la victoria',e.pv?.length?`El rival contesta ${numera(m.fen,juega(m.fen,e.pv,3))}.`:'');
  s.njug++;const r=juega(m.fen,e.pv,1)[0];await new Promise(x=>setTimeout(x,350));if(!C()||!r)return;s.fen=r.fen;s.ult=s.ultR=[r.from,r.to];s.ins=null;const h=new Chess(r.fen);
  if(h.game_over()){if(c.jue==='tablas'&&!h.in_checkmate())return gana('Tablas.');return mal('Se acabó','Prueba otra vez.')}
  if(c.jue==='tablas'&&s.njug>=12)return gana('12 jugadas sin error: tablas aseguradas.');
  if(s.njug>=60)return mal('Demasiadas jugadas','Con 50 jugadas sin avanzar son tablas.');
  s.oc=false;s.msg={t:'Te toca',p:`Ha jugado ${san(r.san)}.`};pintaS()}
async function pistaJ(sol){const s=S,k=s.k,f=s.fen;if(s.oc)return;s.pistas=1;const e=await Motor.busca(f,{depth:18,ms:500,ya:true});if(S!==s||s.k!==k||s.fen!==f||!e)return;const b=juega(f,[e.best])[0];s.marca=sol?null:[b.from];s.fle=sol?[{u:e.best,c:FL.m}]:[];s.msg=sol?{t:`Mejor: ${san(b.san)}`,p:'Muévela tú y sigue.'}:{t:'Pista',p:'Mueve la pieza marcada.'};pintaS()}
/* una partida cuenta como revisada cuando has pasado por tus errores (o por cuatro de ellos) */
function miraRev(){if(!R)return;const g=G_(R.id);if(!g.d.lista||!g.d.yo||D.ajustes.vistas?.[R.id])return;const L=g.mv.map((m,i)=>i).filter(i=>esErr(g,i));R.vis=R.vis||new Set();if(R.ply)R.vis.add(R.ply-1);const n=L.filter(i=>R.vis.has(i)).length;
  if(n<Math.min(4,L.length))return;guarda('ajustes',{...(D.ajustes.vistas||{}),id:'vistas',[R.id]:1});if(dia().ts.some(t=>t[0]==='rev')){const y=hecho(dia(),'rev');cuenta_('rev');if(!y&&!dia().fin)aviso('Partida repasada.')}}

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
function finCam(cam,vu){marcaF(cam,'');const x=D.lineas[cam.l.id];vu();aviso(x?.caja?`Paso ${nPaso(cam.c,cam.l)} hecho. Se repasará otro día.`:`Paso ${nPaso(cam.c,cam.l)} visto. Mañana lo repasas.`)}
/* por dónde empezar a enseñar: si la línea arranca igual que otra que ya has visto, justo antes de separarse */
function corteL(c,l){let k=0,de=null;for(const o of c.l){if(o===l||!D.lineas[o.id])continue;let i=0;while(i<l.j.length&&l.j[i]===o.j[i])i++;if(i>k&&i<l.j.length){k=i;de=o}}return k>=6?{i:k-2,k,de}:{i:0,k:0,de:null}}
/* chuleta: el montaje, lo que buscas y las jugadas del rival que te cambian el plan */
function chuletaA(c){const l=c.l[0],mio=i=>(i%2===0)===(c.c==='w'),M=l.j.filter((_,i)=>mio(i)),V=new Set(),O=[];for(const o of c.l.slice(1)){let k=0;while(k<o.j.length&&o.j[k]===l.j[k])k++;const a=o.j[k],b=o.j[k+1];if(mio(k)||!b||M.includes(b)||V.has(a+b))continue;V.add(a+b);O.push([(c.c==='w'?'…':'')+san(a),san(b),porqL(o,k+1)])}
  $('d-cht').textContent=c.n;$('d-chb').innerHTML=`<div class="cht">${miniL(l,0,{c:'azul'})}</div>${IDEAS[c.id]?.f?`<h3>Las familias</h3><ul class="pla">${IDEAS[c.id].f.map(([a,b])=>`<li><b>${esc(a)}</b>: ${esc(b)}</li>`).join('')}</ul>`:`<h3>Tu orden</h3><p><b>${esc(M.map(san).join(', '))}</b></p>`}<h3>Qué buscas</h3><ul class="pla">${(IDEAS[c.id]?.p||[c.idea]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>${O.length?`<h3>Cuándo cambia el plan</h3><ul class="pla">${O.slice(0,6).map(([a,b,p])=>`<li>Si juega <b>${esc(a)}</b>, tú <b>${esc(b)}</b>. ${esc(p)}</li>`).join('')}</ul>`:''}`;$('d-cta').showModal();minis($('d-chb'))}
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
function pintaCur(){const c=curA,n=c.l.length,p=pasoCurso(c),aq=p[0]==='ver'?nuevaL(c):p[0]==='rep'?tocanL(c)[0]:null,fs=apD(c).fs||{};$('c-tit').textContent=c.n;$('c-sub').textContent=`${domC(c)} de ${n}`;$('c-ba').style.width=Math.round(prC(c)*100)+'%';
  $('c-l').innerHTML=c.l.map((l,i)=>{const x=D.lineas[l.id],s=sabe(l),ab=i===linA&&!!x,d=x&&Math.max(1,Math.round((x.prox-Date.now())/DIA)),e=fs[l.id]?`Vas por «${NFAS[fs[l.id]]}»`:!x?l===aq?'Sigues por aquí':'':x.prox<=Date.now()?'Toca repasar':(s?'Dominado':x.caja?`Correcto ${nivL(l)} de ${NIV_L} días`:'Sin consolidar')+`. Repaso ${d===1?'mañana':`en ${d} días`}`;
    return `<li class="paso${l===aq?' aq':''}${s?' do':x?' vi':''}${ab?' ab':''}"><button data-i="${i}"${x?` aria-expanded="${ab}"`:''}><em>${s?'<svg class="ic"><use href="#i-ok"/></svg>':i+1}</em>${miniL(l,0,{c:s?'verde':x||l===aq?'azul':'mesa'})}<span><b>${esc(l.n)}</b>${e?`<small>${e}</small>`:''}</span></button>${ab?`<div class="mas-p"><div class="tres_"><button class="go" data-ir="examen">Repasarlo</button><button data-ir="mira">Verlo otra vez</button>${desvL(c,l).length?'<button data-ir="desv">Cuando se desvía</button>':''}</div>${porques(l)}</div>`:''}</li>`}).join('');
  const a=avCurso(c),o=apD(c),f=fallosC(c).length,sal=[],fila=(k,t,q,col)=>`<button class="cosa" data-p="${k}"><span><b>${t}</b>${q}</span></button>`;for(const d of vivas()){if(sal.length>=3)break;if(d.yo!==c.c||d.fen0||d.de||cursoDe(d)!==c)continue;const x=salida(c,d);if(x&&!sal.some(y=>y.jugo===x.jugo&&y.k===x.k))sal.push(x)}
  $('c-pa').innerHTML=`<h2 class="gr">Evaluación</h2>${fila('var','Partida sorpresa',`Diez jugadas de una línea elegida al azar. ${Math.min(NEC_V,o.v?.length||0)} de ${NEC_V} días sin fallos`,'ocre')}${desvV(c).length?fila('ide','Cuando el rival se desvía','Desviaciones sobre los pasos ya vistos','verde'):''}${MEDIO[c.id]?fila('med','Medio juego',`Qué hacer cuando acaba la apertura. ${MEDIO[c.id].filter(x=>nMed(o,x)>1).length} de ${MEDIO[c.id].length} planes`,'rosa'):''}${f?fila('mis','Tus fallos en esta apertura',`${f===1?'1 posición':f+' posiciones'} de tus partidas, de 5 en 5`,'rojo'):''}${partC(c).length?`<h2 class="gr">En tus partidas<span>${Math.round(a.r*NEC_R)} de ${NEC_R} sin salirte</span></h2>`:sal.length?'<h2 class="gr">En tus partidas</h2>':''}${sal.map(x=>`<button class="ape" data-s="${x.d.id}" data-k="${x.k+1}"><b>Jugada ${Math.floor(x.k/2)+1}: ${esc(san(x.jugo))} y no ${esc(san(x.era))}</b><span class="mu pq">${esc(`Contra ${x.d.yo==='w'?x.d.ne:x.d.bl}. `)}</span></button>`).join('')}`;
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
  $('l-tit').textContent=l.n;$('l-sub').textContent=cam?l.cu:`${l.cu}${n.cola.length?`. ${n.cola.length===1?'Queda 1':`Quedan ${n.cola.length}`} más`:', repaso'}`;$('l-pr').style.transform=`scaleX(${n.i/l.j.length})`;$('l-fa').hidden=!cam;$('l-fa').innerHTML=fasH(cam,n.modo);
  const sig=mio?juega_(fenN(),l.j[n.i]):null;
  tLin.pon({fen:n.mal?n.mal.fen:fenN(),gir:l.c==='b',ult:n.mal?[n.mal.from,n.mal.to]:u?[u.from,u.to]:null,fle:sig&&!n.mal&&n.av?[{u:sig.from+sig.to,c:FL.m}]:[],ins:n.mal&&!n.otraL?{sq:n.mal.to,cls:'mal'}:null,marca:sig&&!n.mal&&!n.av&&guia&&(n.pz===n.i||!porqL(l,n.i))?[sig.from]:[],mover:mio&&!n.mal?l.c:'',quieto:arr});
  let t,p='',q='',ch='',c='';const com=l.k[n.i-1];
  if(n.mal){t=`${san(n.mal.san)} no es la de esta línea`;c=n.otraL?'':'var(--grave)';const o=n.otraC;p=o?`Es de ${o}. Aquí toca «${l.n}», de ${l.cu}. No cuenta como fallo.`:n.otraL?`También es buena, así que no cuenta como fallo. Aquí toca «${l.n}», de ${l.cu}.`:''}
  else if(mira){const co=n.co;if(n.i===n.i0&&!fin){t=l.n;p=co?.de?`Hasta aquí es igual que «${co.de.n}».`:`${l.cu}, con ${COLN(l.c)}. Orden de jugadas y motivo de cada una.`;ch=chip('ava','Empezar',1)+chip('gui','Saltar')}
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
    if(n.fallos){x.mal++;x.caja=Math.max(0,x.caja-2);x.prox=Date.now()+.6*DIA;n.info='Baja de nivel. Próximo repaso, mañana.'}
    else{x.ok++;if(ya)n.info='Correcta. El nivel sube en el próximo repaso, no el mismo día.';else{x.caja=Math.min(6,x.caja+1);x.prox=Date.now()+(INTER[x.caja]-.3)*DIA;n.info=x.caja>=NIV_L?`Dominada. Próximo repaso en ${INTER[x.caja]} días.`:`Nivel ${x.caja} de ${NIV_L}. Vuelve ${INTER[x.caja]===1?'mañana':`en ${INTER[x.caja]} días`}.`}}
    const cu=CURSOS.find(z=>z.l.includes(l)),nue=x.ok+x.mal===1;if(!apD(cu).ini)guarda('ajustes',{...apD(cu),ini:iniC(cu)||Plan.iso(new Date())});guarda('lineas',x);cuenta_(nue?'ape':'lin');cuenta_('eta',3);Sonido.da(n.fallos?'mal':'bien')}
  pintaN(arr);if(n.i>=l.j.length||n.modo==='mira')return;
 
  if(turno(fenN())!==l.c)setTimeout(()=>{if(N!==n||n.k!==k)return;n.ms.push(juega_(fenN(),l.j[n.i]));n.i++;n.av=0;paso()},n.i?650:500)}
function jugLin(u,arr){const n=N,s=juega_(fenN(),n.l.j[n.i]),m=juega(fenN(),[u])[0];if(!m)return;
  if(m.san===s.san){n.ms.push(m);n.i++;n.av=0;return paso(arr)}
  n.otraC=[...LINEAS].sort((a,b)=>mia(b)-mia(a)).find(x=>x.c===n.l.c&&x.cu!==n.l.cu&&x.j[n.i]===m.san&&n.ms.every((y,i)=>x.j[i]===y.san))?.cu;n.otraL=!!n.otraC||!!enLibro(m.fen);if(!n.otraL)Sonido.da('mal');n.fallos+=!n.av&&!n.otraL?1:0;n.mal=m;pintaN(arr);const k=++n.k;setTimeout(()=>{if(N!==n||n.k!==k)return;n.mal=null;n.t=(n.t===n.i)?(n.av=1,n.i):n.i;pintaN()},1300)}
$('l-ch').onclick=e=>{const b=e.target.closest('button')?.dataset.c;if(!b||!N)return;const n=N;
  if(b==='porq'){const s=juega_(fenN(),n.l.j[n.i]);return porDlg({fen:fenN(),u:detU(s),prev:n.ms.at(-1)},`${san(s.san)}, análisis`)}
  if(b==='porqm'){const m=n.ms.at(-1);return porDlg({fen:n.ms.at(-2)?.fen||INI,u:detU(m),prev:n.ms.at(-2)},`${san(m.san)}, análisis`)}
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
  if(toca.length&&!dia_)return ['rep',`Repasar ${toca.length===1?'1 paso':toca.length+' pasos'}`,'Programado para hoy.'];
  if(nueva&&(!dia_||hoyN<2||o.fs?.[nueva.id]))return ['ver',`Paso ${nPaso(c,nueva)}: ${nueva.n}`,'Uno o dos pasos nuevos al día.'];
  if(vis&&q)return ['ide','Cuando el rival se desvía','Jugadas fuera de la línea. Algunas se pueden refutar y otras no.'];
  if(md)return md;
  if(!dia_&&avCurso(c).v>=1&&avCurso(c).r<1)return ['jug','Jugarla en una partida','Línea aprendida. Falta jugarla en una partida.'];
  return ['var','Partida sorpresa','Mezcla líneas del curso, jugadas de tus rivales y otras de libro.']}
/* errores de tus partidas en las doce primeras jugadas de esta apertura (los encuentra el repaso rápido) */
function fallosC(c){const r=[];for(const d of vivas()){if(!d.yo||d.yo!==c.c||d.fen0||d.de)continue;const x=Informe.lee(infDe(d));if(!x)continue;const f=x.f.filter(e=>e.i<24&&e.i>3);if(f.length&&cursoDe(d)===c)for(const e of f)r.push({d,i:e.i})}return r}
async function misFallos(c,vuelve){const L=fallosC(c),X=[];if(Motor.estado!=='listo')return aviso('El motor aún no está listo.');aviso('Preparando tus posiciones…');
  for(const {d,i} of L.sort(()=>Math.random()-.5)){if(X.length>=5)break;const g=new Chess();let u=null;for(let j=0;j<i;j++)u=g.move(d.jug[j],{sloppy:true});const fen=g.fen(),id='c'+hash(fen.split(' ').slice(0,4).join(' ')),ya=D.cartas[id];if(X.some(x=>x.id===id))continue;if(ya&&!ya.borrada){X.push(ya);continue}
    const m0=g.move(d.jug[i],{sloppy:true});if(!m0)continue;const m={...m0,fen:g.fen()},[a,b]=await Promise.all([Motor.busca(fen,{depth:16,ms:900,ya:true}),Motor.busca(m.fen,{depth:16,ms:900,ya:true})]);if(vista!=='cur')return;if(!a?.best||!b)continue;const q=clasUna(Wde(a,c.c),Wde(b,c.c),a.best===m.from+m.to);if(q.drop<8)continue;const x=motivo({fen,mv:m,a,b,prev:u});
    X.push({id,fen,pv:a.pv.slice(0,8),bw:Math.round(Wde(a,c.c)*10)/10,mate:a.mate!=null&&(a.mate>0)===(c.c==='w')?Math.abs(a.mate):0,jugo:m.san,ult:u?[u.from,u.to]:null,tema:x.tema,pista:x.pista,texto:x.mejor+' '+x.que,col:c.c,pid:d.id,ply:i+1,caja:0,prox:0,ok:0,mal:0})}
  X.length?entrena(X,vuelve):aviso('Con un análisis más profundo, esas jugadas no eran errores.')}
/* el rival se sale de la línea con una jugada que parece normal: a veces se puede castigar y a veces hay que seguir a lo tuyo.
   DESV = [jugadas previas, jugada rara, c (hay castigo) o n (no lo hay), jugadas buenas, la que tienta] */
function ideas(c,vuelve,cam=null){const o=apD(c),h=Plan.iso(new Date()),L=(cam?desvL(c,cam.l):desvV(c)).map(x=>({x,p:nDes(o,x)+(o['xd'+x.k]===h?5:0)+Math.random()*.9})).sort((a,b)=>a.p-b.p).slice(0,cam?3:6).sort(()=>Math.random()-.5);
  if(!L.length)return aviso(desv(c).length?'Solo se preguntan pasos ya vistos. Completa uno más.':'No hay desviaciones para esta apertura.');V_={c,vuelve,cam,q:L.map(z=>z.x),n:L.length,i:0,bien:0,h,k:0};ve('var');pregV()}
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
    v.msg={t:x[2]==='c'?'Correcto: se podía refutar':'Correcto: no había refutación',c:'var(--bien)',...(ev?razonX(f,ev,v.r):{p:`${san(m.san)} es la mejor.`})};
    if(x[4]&&x[4]!==m.san&&a&&Motor.estado==='listo'){const t=juega_(f,x[4]);Motor.busca(t.fen,{depth:14,ms:500,ya:true}).then(e=>{if(V_!==v||v.k!==k||!e)return;v.msg.q=`${v.msg.q?v.msg.q+' ':''}${san(t.san)} tentaba, pero falla. ${motivo({fen:f,mv:t,a,b:e,prev:v.r}).que}`;pintaX()})}
    detX(m);return pintaX(arr)}
  apuntaX(false);v.no=(v.no||0)+1;v.mal=m;v.ins={sq:m.to,cls:q?.cls&&MAL.includes(q.cls)?q.cls:'error'};Sonido.da('mal');v.msg={t:`${san(m.san)} no`,c:'var(--grave)',p:a&&b?motivo({fen:f,mv:m,a,b,prev:v.r}).que:'Hay algo mejor.'};pintaX(arr);
  setTimeout(()=>{if(V_!==v||v.k!==k)return;v.mal=null;v.ins=null;v.fase='yo';v.msg={t:'Prueba otra',p:v.msg.p,q:`Hasta aquí: ${v.has}. Ha jugado ${san(v.r.san)}.`};pintaX()},3400)}
function noseX(){const v=V_,x=v.x,k=++v.k;apuntaX(false);const m=juega(v.f,[x[3][0]])[0];v.fase='fin';v.ya=m;v.ins={sq:m.to,cls:'best'};v.msg={t:`Era ${san(m.san)}`,p:x[2]==='c'?'Se podía refutar.':'No había refutación: bastaba una jugada de desarrollo.'};detX(m);pintaX();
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
  const nue=sigC(v,true).find(l=>l.j[n]===m.san);if(nue&&!E.length)return vale(san(m.san),`Correcta: es de «${nue.l.n}», un paso que aún no has visto. ${nue.k[n]||''}`.trim());
  const lib=enLibro(m.fen);
  if(!lib||E.length&&n<8){v.fase='piensa';v.mal=m;v.msg={t:'Comprobando…'};pintaV(arr)}
  const a=lib?null:await v.pev,b=lib?null:await Motor.busca(m.fen,{depth:14,ms:500,ya:true});if(V_!==v||v.k!==k)return;v.fase='yo';v.mal=null;
  const q=a&&b?clasUna(Wde(a,v.c.c),Wde(b,v.c.c),a.best===u):{drop:0,cls:'ok'};
  if(q.drop>=10){v.fallos+=v.no?0:1;v.no++;v.ins={sq:m.to,cls:q.cls};Sonido.da('mal');const x=motivo({fen:f,mv:m,a,b,prev:v.ms.at(-1)});if(v.no>1)v.fle=[{u:E.length?(y=>y.from+y.to)(juega_(f,E[0])):a.best,c:FL.m}];v.exp={fen:f,a,b,mv:m,prev:v.ms.at(-1),t:'Por qué falla'};return vuelta(`${san(m.san)} falla`,x.que,v.no>1?'':x.pista,'var(--grave)',3200)}
  if(E.length&&n<8){if((v.ot=(v.otn===n?v.ot:0)+1)>1)v.fle=[{u:(y=>y.from+y.to)(juega_(f,E[0])),c:FL.m}];v.otn=n;return vuelta('Se puede jugar, pero no es esta apertura',`Aquí practicas ${v.c.n.toLowerCase()}. No cuenta como fallo.`,'','',2200)}
  vale(san(m.san),lib?'También es de libro.':q.drop>=5?`Se puede jugar, pero era mejor ${conPq(san(juega(f,[a.best])[0].san),porque(f,a,{prev:v.ms.at(-1)}))}.`:'Buena jugada, distinta de la del curso.','',a&&b?{a,b}:null)}
function finV(){const v=V_,o={...apD(v.c)},h=Plan.iso(new Date()),ok=!v.fallos&&v.mias>=6;v.fase='fin';if(ok&&!(o.v||[]).includes(h)){o.v=[...(o.v||[]),h].slice(-12);guarda('ajustes',o)}cuenta_('ape');cuenta_('eta',4);Sonido.da(ok?'fin':'mal');
  const p=IDEAS[v.c.id]?.p||[];v.msg={t:ok?'Sin fallos':`${v.fallos} ${v.fallos===1?'fallo':'fallos'}`,c:ok?'var(--bien)':'',p:p.length?`Plan: ${p[Math.floor(Math.random()*p.length)]}`:'',q:ok?(o.v.length<NEC_V?`Llevas ${o.v.length} de ${NEC_V} días.`:'Apertura dominada.'):'Solo cuenta si se completa sin fallos.'};pintaV()}
$('v-ch').onclick=async e=>{const b=e.target.closest('button')?.dataset.c,v=V_;if(!b||!v)return;if(b==='porq')return v.exp&&porDlg(v.exp,v.exp.mv?`${san(v.exp.mv.san)}, análisis`:'Por qué');if(b==='sigq'){v.i++;return pregV()}if(b==='nox')return v.fase==='yo'&&noseX();if(b==='finv'){V_=null;return v.vuelve()}if(b==='otrav')return varia(v.c,v.vuelve);
  if(b==='segv'){const c=cfg();V_=null;return empieza({jug:v.ms.map(m=>m.san),c:v.c.c,n:c.n,a:c.a})}
  if(b==='nov'&&v.fase==='yo'){const k=v.k,f=fenV(v),n=v.ms.length,L=sigC(v),s=L[0]?.j[n];const a=s?null:await v.pev;if(V_!==v||v.k!==k||!s&&!a)return;const m=s?juega_(f,s):juega(f,[a.best])[0];if(!v.no)v.fallos++;v.no++;v.exp={fen:f,u:detU(m),prev:v.ms.at(-1),t:'Por qué'};v.fle=[{u:m.from+m.to,c:FL.m}];v.msg={t:`Era ${san(m.san)}`,p:s?L[0].k[n]||'':frase(porque(f,a,{prev:v.ms.at(-1)}))};pintaV()}};
/* al cargar el libro se actualizan las partidas ya guardadas */
async function ponLibro(){try{await cargaLibro()}catch(e){return}cache.clear();viv_=null;verD++;await repasaLib();if(R)pintaRev();pinta()}
async function repasaLib(){if(!LIB)return;for(const d of vivas())if(d.lv!==2){const a=apertura(d.jug,d.fen0);d.ape=a.n;d.lib=a.k;d.lv=2;cache.delete(d.id);if(d.lista)resume(G_(d.id));guarda('partidas',d);await new Promise(r=>setTimeout(r))}}

/* ---------- chess.com (solo en la app instalada: el visor de Claude no deja conectar) ---------- */
let trayendo=false,paraCC=false,espCC=0,espera_=false;
const botCC=t=>{for(const b of document.querySelectorAll('.b-cc'))b.classList.toggle('gira',!!(t||trayendo||espera_))};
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
const estadoCC=()=>fallo_.json&&fallo_.pgn!==false?`No consigo conectar con chess.com.${NATIVA?' También puedes compartir la partida desde chess.com con «Ajedrez».':''}`:debe()?`chess.com ya cuenta tu partida de ${de_h(statU)}, pero todavía no la da en su lista.`:ultCC||ultima_()?`Actualizado: la última que da chess.com es la de ${de_h(Math.max(ultCC,ultima_()))}.`:'chess.com no da ninguna partida.';
/* mira cada lista justo cuando puede traer algo nuevo. a: lo ha pedido la persona; hasta: qué se espera, si es algo concreto; muda: sin analizar después */
async function esperaCC({a=false,hasta=null,muda=false}={}){
  if(!SOLO||!usuCC())return false;const k=++espCC,V=new Set(vivas().map(d=>d.id)),hay=hasta||(()=>vivas().some(d=>d.url&&!V.has(d.id))),t0=Date.now(),fin=t0+(a||debe()?11:6)*6e4;let dicho=!a,ult=0;if(a){espera_=true;botCC()}
  /* una foto hecha después de empezar a buscar ya dice la verdad: si no trae nada, no hay nada, y se deja de gastar la otra */
  const f=q=>!otra_[q]&&fallo_[q]===false&&(copia_[q]||0)>t0-8e3;
  while(!hay()){if(!hasta&&!debe()&&(a?f('json')&&(f('pgn')||f('stats')):f('json')||f('pgn')))break;
    if(a&&!hasta&&f('json')&&tocaCC('stats')<=Date.now()&&!f('stats')&&caduca('stats')<=Date.now()){await miraStats();if(espCC!==k)return hay();continue}
    const q=tocaCC('json')<=tocaCC('pgn')?'json':'pgn',t=tocaCC(q)-Date.now();
    if(t>1500){if(Date.now()+t>fin)break;if(!dicho&&!otra_[q]){dicho=true;const T=new Date(tocaCC(q)+3e3).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit',second:'2-digit'});aviso(fallo_[q]?`${estadoCC()} Sigo probando.`:`chess.com solo renueva su lista cada 5 minutos. La siguiente sale a las ${T} y se consulta sola.`,6000)}}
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
$('m-ch').onclick=e=>{const b=e.target.closest('button')?.dataset.c,a=AM;if(!b||!a?.x)return;if(b==='otraj'){a.mv=null;a.fase='mueve';a.fle=[];a.msg={t:'Elige otra',p:''};return pintaA()}if(b==='ok2')return revisaA();if(b==='sig'){a.i++;a.mv=a.ins=null;a.fle=[];return sigA()}
  const x=a.x,fal=x.obj.filter(q=>!a.sel.has(q)),sob=[...a.sel].filter(q=>!x.obj.includes(q)&&!x.C.some(y=>y.sq===q));a.ok1=!fal.length&&!sob.length;Sonido.da(a.ok1?'bien':'mal');
  a.fle=x.obj.map(q=>({u:q===x.rey&&x.m1?x.m1.from+x.m1.to:x.C.find(y=>y.sq===q).de+q,c:FL.r}));
  a.msg={t:a.ok1?x.obj.length?'Correcto':'Correcto: nada en peligro':fal.length?`Te faltaba${fal.length>1?'n '+fal.length:' una'}`:'Esa pieza no está en peligro',c:a.ok1?'var(--bien)':'var(--grave)',L:[...x.obj.map(q=>porA(x,q)),...sob.slice(0,2).map(q=>q===x.rey?'Tu rey no tiene ningún mate en una en contra.':`${cap(de_(x.T[q].t,q))}: el rival no gana nada capturándol${FEM[x.T[q].t]?'a':'o'}.`)],p:a.ev?x.obj.length?'Ahora juega algo que lo resuelva, o algo mejor.':a.e.pen?'Ahora elige jugada. Todavía no cuenta: luego la repasas.':'Ahora juega tu mejor jugada.':''};
  a.marL=a.ok1?[]:a.msg.L;a.fase=a.ev?'mueve':'fin';if(!a.ev)notaA(a.ok1);pintaA()};
function notaA(ok){const a=AM,o=conDia(etD(a.e));if(ok)a.bien++;o.u=((ok?'1':'0')+(o.u||'')).slice(0,20);guarda('ajustes',o);cuenta_('eta')}
/* paso 3: tu jugada está puesta, pero no soltada. ¿Qué te gana el rival ahora? */
function repasaA(u,arr){const a=AM,x=a.x,m=juega(x.fen,[u])[0];if(!m)return;const c=new Chess(m.fen);a.mv=m;a.fle=[];if(c.game_over())return juegaA(u,arr);
  a.fase='revisa';a.sel2=new Set();a.pb=a.ev.best===u?Promise.resolve(a.ev):Motor.busca(m.fen,{depth:14,ms:600,ya:true});a.msg={t:`Antes de soltarla: ${san(m.san)}`,p:'¿Qué te puede ganar el rival ahora? Toca esas piezas, o tu rey si hay mate. Si no hay nada, juégala.'};pintaA(arr)}
async function revisaA(){const a=AM,x=a.x,m=a.mv,k=a.k,u=m.from+m.to+(m.promotion||'');a.fase='piensa';pintaA();const b=await a.pb;if(AM!==a||a.k!==k||a.mv!==m)return;
  const q=b?clasUna(Wde(a.ev,x.c),Wde(b,x.c),a.ev.best===u):{drop:0},mal=q.drop>=10,gana=m.captured?VAL[m.captured]:0,m1=mate1(m.fen,x.riv),C=colgadas(m.fen,x.riv),T=tabl(m.fen),rey=Object.keys(T).find(z=>T[z].t==='k'&&T[z].c===x.c),pel=C.filter(z=>z.v>=2),dic=[...a.sel2],bien=dic.filter(z=>z===rey?m1:C.some(y=>y.sq===z)),sob=dic.filter(z=>!bien.includes(z));
  if(mal&&(bien.length||dic.length&&!pel.length&&!m1)){const z=bien[0];a.rev++;a.mv=null;a.fase='mueve';Sonido.da('bien');a.msg={t:'Correcto: esa jugada pierde material',c:'var(--bien)',L:[motivo({fen:x.fen,mv:m,a:a.ev,b}).que],p:a.rev>1?'Elige otra jugada.':'Busca otra jugada.'};return pintaA()}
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
function pintaInf(){repU=Date.now();if(vista==='progreso'&&secP==='res')pintaPro()}
const masRep=async()=>{if(repYa)return paraRep();if(Motor.estado!=='listo'||Motor.kind!=='rapido')return aviso('El motor aún no está listo.');repYa=true;NATIVA?.despierta(true);try{luzR=await navigator.wakeLock?.request('screen')}catch(e){}pintaInf();const t=setInterval(()=>{if(!repYa)return clearInterval(t);repasa()},500)};
const pausaRep=()=>{ponAj({parado:!paradoR(),...(typeof aj().rep==='boolean'?{rep:{}}:{})});pintaInf();repasa()};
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
const joyas=new Map();try{for(const [k,x] of JSON.parse(localStorage.getItem('aj2-joya')||'[]'))joyas.set(k,x)}catch(e){}
const joya_=(w,otra)=>{const d=w.top&&D.partidas[w.top.id],k=d&&d.id+NOTA+d.vt,m=k&&joyas.get(k);if(d&&!joyas.has(k)){joyas.set(k,null);Fondo.haz('joya',{d,nota:NOTA}).then(x=>{if(x){joyas.set(k,x);try{localStorage.setItem('aj2-joya',JSON.stringify([...joyas].filter(z=>z[1]).slice(-4)))}catch(e){}otra()}}).catch(()=>{})}return m?{m,d}:null};
/* cuadro de color con el visto */
const marca_=c=>{const [l,d]=COLP.mesa;return `<i class="mini letra" data-ok="1" style="background:repeating-conic-gradient(${d} 0 25%,${l} 0 50%) 0 0/50% 50%"><svg class="ic"><use href="#i-ok"/></svg></i>`};
const semana_=k=>Informe.semana(Informe.lunes(Date.now(),k),dias(),vivas());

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
/* Progreso: cuatro pestañas y un periodo. Cada frase sale de tus partidas y lleva detrás cuántas son; con pocas, no se dice */
let secP='res',perP='mes';
const medio_=A=>A.reduce((a,b)=>a+b,0)/A.length,coma1=x=>x.toFixed(1).replace('.',','),pc=(n,t)=>Math.round(n/t*100),pj_=n=>n===1?'1 partida':n+' partidas';
const titP=(t,x='')=>`<div class="dia_ sl"><b>${t}</b>${x?`<span>${x}</span>`:''}</div>`,cifP=L=>`<div class="cif">${L.map(([n,t])=>`<p><b>${n}</b>${t}</p>`).join('')}</div>`,
 barP=(t,n,w,k)=>`<${k?`button data-tema="${esc(k)}"`:'div'} class="bar" style="--w:${w}%"><span>${esc(t)}</span><b>${n}</b><i></i></${k?'button':'div'}>`,
 colP=(L,pie)=>{const M=Math.max(...L.map(x=>x.v??0),1e-9);return `<div class="cols" style="--n:${L.length}">${L.map(x=>`<div${x.v===M?' class="max"':''}><b>${x.v==null?'':Math.round(x.v)}</b><i style="height:${x.v==null?0:Math.max(3,x.v/M*84)}px"></i><span>${x.t}</span></div>`).join('')}</div>${pie?`<p class="mu pq">${pie}</p>`:''}`};
/* el Elo que ponía en cada partida, del ritmo que más juegas en ese periodo */
function eloP(L){const q=k=>L.filter(d=>d.tc===k&&+(d.yo==='w'?d.eb:d.en)),k=['rapid','blitz','bullet'].sort((a,b)=>q(b).length-q(a).length)[0],E=q(k).map(d=>[d.alta,+(d.yo==='w'?d.eb:d.en)]);return E.length>=5?{k,E,n:{rapid:'rápidas',blitz:'blitz',bullet:'bala'}[k]}:null}
function grafE(E){const w=352,h=92,v=E.map(e=>e[1]),lo=Math.min(...v),hi=Math.max(...v),s=Math.max(1,E.length/90),Q=[];for(let i=0;i<E.length;i+=s)Q.push(v[Math.floor(i)]);Q.push(v.at(-1));const P=Q.map((y,i)=>(i/(Q.length-1)*(w-8)+1).toFixed(1)+' '+(h-8-(y-lo)/Math.max(1,hi-lo)*(h-18)).toFixed(1)),f=t=>new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',...(Date.now()-t>3e10?{year:'numeric'}:{})}).format(t);
  return `<svg class="elo" viewBox="0 0 ${w} ${h}" role="img" aria-label="Elo, de ${v[0]} a ${v.at(-1)}"><path d="M${P.join('L')}L${w-7} ${h-1}L1 ${h-1}Z" class="re"/><path d="M0 ${h-1}H${w}" class="me"/><path d="M${P.join('L')}" class="li"/><circle cx="${P.at(-1).split(' ')[0]}" cy="${P.at(-1).split(' ')[1]}" r="4.500"/></svg><p class="ejes"><span>${f(E[0][0])}</span><span>${f(E.at(-1)[0])}</span></p>`}
const extr=new WeakMap(),ext_=d=>{let r=extr.get(d.ev);if(r)return r;let a=100,b=0;d.ev.forEach((e,i)=>{if(!e||i<6)return;let w=W({cp:e[0],mate:e[1],...e[4]});if(d.yo==='b')w=100-w;a=Math.min(a,w);b=Math.max(b,w)});extr.set(d.ev,r=[a,b]);return r};
const mioF=(d,i)=>((i%2===0)===((d.fen0?turno(d.fen0):'w')===d.yo));
const fallP=L=>L.flatMap(d=>(d.fallos||[]).filter(f=>mioF(d,f[0])&&f[1]!=='imp').map(f=>({d,i:f[0],g:f[1]==='grave',t:f[2]})));
const famP=L=>{const m=new Map();for(const d of L){if(d.fen0||!d.ape)continue;const k=d.yo+corta_(d.ape.split(',')[0]);(m.get(k)||m.set(k,[]).get(k)).push(d)}return [...m].map(([k,X])=>({c:k[0],n:k.slice(1),X,k:X.length,g:X.filter(d=>gano(d)==='g').length})).sort((a,b)=>b.k-a.k)};
let todasA=false;
/* las partes de una pestaña por separado, para colocarlas en columnas */
const trozosP=h=>{const [a,...R]=h.split('<div class="dia_ sl">');return {a,R:R.map(x=>({t:/<b>(.*?)<\/b>/.exec(x)[1],h:'<div class="dia_ sl">'+x}))}};
function panelP(L,A){const P=trozosP(PROG.par(L,A)),R=A.length?trozosP(PROG.err(L,A)):{a:'',R:[]},q=(X,t)=>X.R.find(x=>x.t.startsWith(t))?.h||'',E=q(P,'Elo en'),F=famP(L.filter(d=>gano(d))).filter(f=>f.k>=3).slice(0,5),s=(h,c='')=>h?`<section${c?` class="${c}"`:''}>${h}</section>`:'';
  const gr=s(E,'an2')+s(titP('Partidas')+P.a+q(P,'Ganadas por color').replace(/<div class="dia_ sl">.*?<\/div>/,''))+s(q(R,'Qué fallas'))+s(q(R,'Con qué pieza'))+s(F.length?titP('Aperturas','Ganadas')+F.map(f=>barP(`${f.n}, ${f.c==='w'?'blancas':'negras'}`,pc(f.g,f.k)+' %',pc(f.g,f.k))).join(''):'');
  return `<div class="pan${E?'':' sin'}">${gr}</div><div class="clm">${PROG.res(L,A).replace(/<section class="fr"><h2>(Estás subiendo|Has bajado|Sigues igual)<\/h2>.*?<\/section>/s,'')}</div>`}
const colsP=h=>{const {a,R}=trozosP(h);return a+`<div class="clm">${R.map(x=>`<section>${x.h}</section>`).join('')}</div>`};
const PROG={
 res(L,A){const o=[],E=eloP(L);if(E){const a=E.E[0][1],b=E.E.at(-1)[1],d=b-a;o.push(`<h2>${d>=15?'Estás subiendo':d<=-15?'Has bajado':'Sigues igual'}</h2><p>${Math.abs(d)>=15?`De ${a} a ${b} en ${E.n}`:`${b} en ${E.n}`}, en ${pj_(E.E.length)}.</p>${grafE(E.E)}`)}
  const F=famP(L).filter(f=>f.k>=6).sort((x,y)=>y.g/y.k-x.g/x.k)[0];if(F&&F.g/F.k>=.5)o.push(`<h2>${esc(F.n)}: mejor resultado</h2><p>Con ${COLN(F.c)} has ganado ${F.g} de ${F.k}.</p><div class="bara"><i style="width:${pc(F.g,F.k)}%"></i></div>`);
  const u=A.slice(-20),q=A.slice(-40,-20),te={};for(const d of u)for(const t of new Set(fallP([d]).map(f=>f.t)))te[t]=(te[t]||0)+1;const m=Object.entries(te).sort((a,b)=>b[1]-a[1])[0];
  if(m&&u.length>=5&&m[1]>=3){const an=q.length>=15?q.filter(d=>fallP([d]).some(f=>f.t===m[0])).length:null,C=cartas().filter(c=>c.tema===m[0]).sort((a,b)=>(D.partidas[b.pid]?.alta||0)-(D.partidas[a.pid]?.alta||0))[0],d=C&&D.partidas[C.pid];
   o.push(`<h2>${esc(m[0])}</h2><p>Te ha pasado en ${m[1]} de tus ${u.length} últimas partidas.${an!=null?` En las ${q.length} de antes, en ${an}.`:''}</p>${C?`<div class="ud"><button class="port" data-tema="${esc(m[0])}" aria-hidden="true" tabindex="-1">${mini(C.fen,{g:C.col==='b'})}</button><div>${d&&!d.borrada?`<p class="mu">Contra ${esc(rival_(d))} jugaste ${esc(numera(C.fen,[juega_(C.fen,C.jugo)].filter(Boolean))||san(C.jugo||''))}.</p>`:''}<button class="pri" data-tema="${esc(m[0])}">Practicar</button></div></div>`:''}`)}
  const V=A.filter(d=>d.ev?.length>6&&ext_(d)[1]>=80),n=V.filter(d=>gano(d)!=='g').length;if(V.length>=6&&n)o.push(`<h2>Ventajas sin convertir</h2><p>Ibas ganando con claridad en ${V.length} partidas, y ${n} no ${n===1?'la':'las'} ganaste.</p><div class="bara"><i style="width:${100-pc(n,V.length)}%"></i></div>`);
  const T=L.filter(Informe.vale);if(T.length>=10)for(const s of Informe.haz(T,d=>Informe.lee(infDe(d))).S.filter(s=>/reloj|tiempo|piensas|precipitas/.test(s.t)))o.push(`<h2>${esc(s.t)}</h2><p>${esc(s.p)}</p>`);
  const j=joya_(semana_(0),pintaPro)||joya_(semana_(-1),pintaPro);if(j)o.push(`<h2>Tu jugada de la semana</h2><div class="ud"><button class="port" data-ver="${esc(j.d.id)}" data-ply="${j.m.i+1}" aria-hidden="true" tabindex="-1">${mini(j.m.f,{g:j.d.yo==='b',a:j.m.u})}</button><div><h3 class="jt">${esc(j.m.t)}</h3><p class="mu">${CLS[j.m.cls].n}, contra ${esc(rival_(j.d))}</p><button data-ver="${esc(j.d.id)}" data-ply="${j.m.i+1}">Verla</button></div></div>`);
  const r=Plan.racha(dias());if(r.mes)o.push(`<h2>Sesiones</h2><p>${r.mes} este mes.${r.n>1?` Llevas ${r.n} días seguidos.`:''}</p>`);
  const TT=vivas().filter(Informe.vale),f=TT.filter(faltaRep).length;if(f)o.push(`<p class="mu pq">Repasadas ${TT.length-f} de tus ${TT.length} partidas. ${repYa?'Deja esta pantalla abierta.':paradoR()?'En pausa.':'El resto avanza mientras usas la app.'}</p><p class="enls">${enl('mas',repYa?'Parar':'Acelerar')}${repYa?'':enl('pau',paradoR()?'Seguir':'Pausar')}</p>`);
  return o.map(x=>`<section class="fr">${x}</section>`).join('')||'<p class="mu">Aún hay pocas partidas en este periodo.</p>'},
 par(L,A){const J=L.filter(d=>gano(d)),g=F=>F.filter(d=>gano(d)==='g').length,P=A.map(d=>d.yo==='w'?d.pw:d.pb).filter(Number.isFinite),E=eloP(L),gr=(t,X)=>{const Y=X.filter(x=>x[1].length);return Y.length>1?titP(t)+Y.map(([n,F])=>barP(`${n}, ${pj_(F.length)}`,pc(g(F),F.length)+' %',pc(g(F),F.length))).join(''):''},ho=(a,b)=>J.filter(d=>{const h=new Date(d.alta).getHours();return h>=a&&h<b}),H=[['Mañana',ho(6,13)],['Tarde',ho(13,20)],['Noche',ho(20,24)],['Madrug.',ho(0,6)]];
  const di=new Map();for(const d of L){const k=Plan.iso(new Date(d.alta));di.set(k,(di.get(k)||0)+1)}const hoy=new Date();hoy.setHours(12,0,0,0);const lu=new Date(hoy);lu.setDate(lu.getDate()-(lu.getDay()+6)%7-21);const M=Math.max(1,...di.values()),dias_=Array.from({length:28},(_,i)=>{const x=new Date(lu);x.setDate(x.getDate()+i);const n=di.get(Plan.iso(x))||0;return `<i${x>hoy?' class="fu"':''} style="--o:${n?25+Math.round(n/M*65):0}%"${n/M>.5?' data-m':''}>${x.getDate()}</i>`}).join('');
  let se=0,ms=0,la=0,ma=0;for(const d of J){gano(d)==='g'?ms=Math.max(ms,++se):se=0;la=Math.max(la,Math.ceil(d.jug.length/2));if(gano(d)==='g'&&d.jug.at(-1)?.includes('#'))ma++}
  return cifP([[J.length,J.length===1?'partida':'partidas'],[J.length?pc(g(J),J.length)+' %':'–','ganadas'],[P.length?Math.round(medio_(P))+' %':'–','precisión']])+(E?titP('Elo en '+E.n,E.E.at(-1)[1])+grafE(E.E):'')+gr('Ganadas por color',[['Con negras',J.filter(d=>d.yo==='b')],['Con blancas',J.filter(d=>d.yo==='w')]])+gr('Ganadas por ritmo',[['Rápidas','rapid'],['Blitz','blitz'],['Bala','bullet'],['Diarias','daily']].map(([t,k])=>[t,J.filter(d=>d.tc===k)]))+(H.filter(x=>x[1].length>=5).length>1?titP('Ganadas según la hora','De cada 100')+colP(H.map(([t,F])=>({t,v:F.length>=5?g(F)/F.length*100:null}))):'')+titP('Días que has jugado','Últimas 4 semanas')+`<div class="cal">${[...'LMXJVSD'].map(x=>`<b>${x}</b>`).join('')}${dias_}</div>`+titP('Récords')+cifP([[ms,'victorias seguidas'],[ma,'mates que has dado'],[la,'jugadas, la más larga']])},
 err(L,A){if(!A.length)return '<p class="mu">No hay partidas revisadas en este periodo.</p>';const F=fallP(A),g=F.filter(f=>f.g).length,te={};for(const f of F)te[f.t]=(te[f.t]||0)+1;const T=Object.entries(te).sort((a,b)=>b[1]-a[1]).slice(0,6),M=T[0]?.[1]||1,TR_=[[0,20,'1–10'],[20,40,'11–20'],[40,60,'21–30'],[60,80,'31–40'],[80,1e9,'41+']],nj=TR_.map(()=>0),PZ={P:0,N:0,B:0,R:0,Q:0,K:0},pe={P:0,N:0,B:0,R:0,Q:0,K:0},pz=s=>/^O/.test(s)?'K':/^[NBRQK]/.test(s)?s[0]:'P';
  for(const d of A)d.jug.forEach((s,i)=>{if(!mioF(d,i))return;nj[TR_.findIndex(t=>i<t[1])]++;PZ[pz(s)]++});for(const f of F)if(f.d.jug[f.i])pe[pz(f.d.jug[f.i])]++;const C=TR_.map((t,k)=>({t:t[2],v:nj[k]>=40?F.filter(f=>f.i>=t[0]&&f.i<t[1]).length/nj[k]*100:null})),mx=C.reduce((a,b)=>(b.v??-1)>(a.v??-1)?b:a);
  const V=A.filter(d=>d.ev?.length>6&&gano(d)),si=V.filter(d=>ext_(d)[1]>=80&&gano(d)==='g').length,no=V.filter(d=>ext_(d)[1]>=80&&gano(d)!=='g').length,re=V.filter(d=>ext_(d)[0]<=20&&gano(d)==='g').length,mv=Math.max(1,si,no,re),car=new Set(cartas().map(c=>c.tema));
  return cifP([[coma1(g/A.length),'graves por partida'],[coma1((F.length-g)/A.length),'normales por partida']])+titP('Qué fallas','Toca para practicar')+T.map(([t,n])=>barP(t,n,n/M*100,car.has(t)?t:'')).join('')+titP('En qué momento','Cada 100 jugadas')+colP(C,mx.v!=null?`La mayoría de tus errores están entre las jugadas ${mx.t.replace('–',' y ').replace('41+','41 y el final')}.`:'')+titP('Con qué pieza','Cada 100 jugadas')+colP(Object.keys(PZ).map(k=>({t:`<i class="pz w${k.toLowerCase()}"></i>`,v:PZ[k]>=30?pe[k]/PZ[k]*100:null})))+titP('Ventajas','Partidas')+barP('Ibas ganando y ganaste',si,si/mv*100)+barP('Ventajas sin convertir',no,no/mv*100)+barP('Ibas perdiendo y ganaste',re,re/mv*100)+`<p class="mu pq" style="margin-top:14px">En ${pj_(A.length)} ${A.length===1?'revisada':'revisadas'}.</p>`},
 ape(L){const F=famP(L.filter(d=>gano(d))),m=F.filter(f=>f.k>=5).sort((a,b)=>b.g/b.k-a.g/a.k)[0],li=c=>{const X=F.filter(f=>f.c===c);return X.length?titP('Con '+COLN(c),'Partidas y ganadas')+(todasA?X:X.slice(0,4)).map(f=>`<div class="apf"><i class="pz ${c}p"></i><span>${esc(f.n)}</span><small>${f.k}</small><b>${pc(f.g,f.k)} %</b></div>`).join(''):''};
  return (m?titP('Mejor resultado')+`<div class="ud"><div class="port">${mini(corre(m.X.at(-1).jug.slice(0,12)).pos.at(-1),{g:m.c==='b'})}</div><div><h2>${esc(m.n)}</h2><p class="mu">Con ${COLN(m.c)}. ${m.g} ganadas de ${m.k} partidas.</p></div></div>`:'')+li('w')+li('b')+(!todasA&&F.length>8?`<button class="gran" data-todas>Ver las ${F.length}</button>`:'')+(miRep().length?titP('Líneas dominadas')+miRep().map(c=>`<button class="apf lis" data-cu="${c.id}"><span>${esc(c.n)}</span><i class="prg"><i style="width:${Math.round(prC(c)*100)}%"></i></i><small>${domC(c)} de ${c.l.length}</small></button>`).join(''):'')||'<p class="mu">No hay partidas en este periodo.</p>'}};
function pintaPro(){const h=new Date(),t0=perP==='mes'?Date.now()-31*DIA:perP==='ano'?+new Date(h.getFullYear()-1,h.getMonth(),h.getDate()):0,L=vivas().filter(d=>d.yo&&!d.de&&d.alta>=t0).sort((a,b)=>a.alta-b.alta),A=L.filter(d=>d.lista);
  $('p-per').value=perP;document.querySelectorAll('#p-tab button').forEach(b=>b.setAttribute('aria-selected',b.dataset.s===secP));pon_($('p-c'),!GRA.matches||!L.length?PROG[secP](L,A):secP==='res'?panelP(L,A):colsP(PROG[secP](L,A)));$('p-pla').hidden=secP!=='res'||!sample&&!SOLO||!A.length;
  const pl=aj().plan;if(pl)$('p-plan').innerHTML=rico(pl);if(!pideP)$('p-pide').textContent=sample?(pl?'Actualizar':'Pedir a Claude'):'Pedir a Claude'}
$('p-tab').onclick=e=>{const b=e.target.closest('button');if(b){secP=b.dataset.s;todasA=false;scrollTo(0,0);pintaPro()}};$('p-per').onchange=e=>{perP=e.target.value;pintaPro()};
$('p-c').onclick=e=>{const b=e.target.closest('button'),x=b?.dataset;if(!x)return;const vu=()=>ve('progreso');if('todas' in x){todasA=true;return pintaPro()}if(x.ver)return abre(x.ver,+x.ply);if(x.cu)return abreCurso(curso(x.cu),vu);if(x.c==='mas')return masRep();if(x.c==='pau')return pausaRep();if(x.tema)entrena(cartas().filter(c=>c.tema===x.tema).sort((a,b)=>a.prox-b.prox).slice(0,8),vu)};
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
  if(Number.isInteger(v.codigo)&&v.codigo>NATIVA.version()){$('nueva-t').textContent=`Versión ${v.nombre}`;$('nueva-a').href=DESCARGA+'ajedrez.apk';$('nueva').hidden=false}}catch(e){}}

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
