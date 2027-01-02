/* Lector de libros: texto del libro con sus diagramas como tableros y las jugadas enlazadas. */
import {abre} from './epub.js';import {crea} from './enlaza.js';import {tablero} from './tablero-libro.js';import {legales,jugada} from './jugada.js';
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.textContent=h;return e};
const FLE=d=>`<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}"/></svg>`;
const AMP='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>';
const ESP={K:'R',Q:'D',R:'T',B:'A',N:'C'};
/* ---- libro ---- */
export async function importa(buf){
  const L=await abre(buf),C=[];let n=0;for(const h of L.orden){const b=await L.cap(h);if(!b.length)continue;C.push({h,b,ini:n});for(const x of b)n+=x.x?x.x.length:500}
  /* un capítulo del índice puede repartirse en varios archivos: se juntan hasta el siguiente título del índice */
  const T=new Set(L.ind.map(i=>i.h)),J=[];for(const c of C){if(J.length&&!T.has(c.h)){const u=J.at(-1);for(const x of c.b)x.h=c.h;u.b.push(...c.b);u.hs.push(c.h)}else J.push({...c,hs:[c.h],t:L.ind.find(i=>i.h===c.h)?.t})}
  const obra=new Worker(new URL('leer-obra.js',import.meta.url),{type:'module'}),esp=new Map();let id=0;obra.onmessage=({data})=>{esp.get(data.id)?.(data.r);esp.delete(data.id)};
  const url=new Map(),dia=new Map(),MIME={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',svg:'image/svg+xml',webp:'image/webp'};
  const blob=async s=>new Blob([await L.z.lee(s)||''],{type:MIME[s.split('.').pop().toLowerCase()]||''});
  const E=crea(),es=E.idioma(C.flatMap(c=>c.b));
  return {titulo:L.titulo,autor:L.autor,ind:L.ind,caps:J,letras:n,pag:l=>1+Math.floor(l/1500),
    img:async s=>{if(!url.has(s))url.set(s,URL.createObjectURL(await blob(s)));return url.get(s)},
    dia:s=>{if(!dia.has(s))dia.set(s,(async()=>{const b=await blob(s);return new Promise(r=>{esp.set(++id,r);obra.postMessage({id,blob:b})})})());return dia.get(s)},
    async lee(c){if(!c.enl){await Promise.all(c.b.map(async b=>{if(b.k==='d'&&!b.r){b.r=await this.dia(b.src);if(b.r?.ok&&b.r.seg>.25)b.fen=b.r.pos}}));c.enl=E.enlaza(c.b,es)}return c.enl},cierra(){obra.terminate();for(const u of url.values())URL.revokeObjectURL(u)}}}
/* en pantalla grande, los capítulos cortos van uno detrás de otro: si no, dejan medio libro en blanco */
function junta(L){const G=[],lar=c=>c.b.reduce((n,x)=>n+(x.x?x.x.length:x.hoja?1500:500),0);let n=1e9;
  for(const c of L.caps){const l=lar(c),g=G.at(-1);if(g&&n<3000&&l<2600&&n+l<7000){g.partes.push({c,off:g.b.length});g.b.push(...c.b);g.hs.push(...c.hs);n+=l}else{G.push({b:[...c.b],hs:[...c.hs],t:c.t,ini:c.ini,partes:[{c,off:0}]});n=l}}
  const lee=async g=>{if(g.enl)return g.enl;const N=[],sal=[];for(const {c,off} of g.partes){const r=await L.lee(c),k=N.length;for(const x of r.N)N.push({...x,pad:x.pad!=null&&x.pad>=0?x.pad+k:x.pad,bl:x.bl+off});r.sal.forEach((q,i)=>{if(q)sal[i+off]=q.m?{...q,m:q.m.map(m=>[m[0],m[1],m[2]+k,...m.slice(3)])}:q})}return g.enl={N,sal}};
  return {caps:G,lee}}
/* ---- pantalla ---- */
export function lector(raiz,L,{alSalir,alMover,alQuitar,alNombre,alPasar,sitio}={}){
  const v=el('div','lec');v.innerHTML=`<div class="lec-t"><div class="lec-c"><div class="lec-a"><button class="vol">${FLE(-1)}<span></span></button><div class="lec-m" role="group" aria-label="Diagramas"><button data-o="0" aria-pressed="true">Texto</button><button data-o="1" aria-pressed="false">Original</button></div></div><div class="txt"></div></div></div><div class="lomo"></div><div class="mesa" hidden><div class="mesa-f"></div><div class="mesa-b"><div class="mesa-t"></div><div class="mesa-p"><button class="gi" aria-label="Girar el tablero"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v15M3.500 15.500L7 19l3.500-3.500M17 20V5M13.500 8.500L17 5l3.500 3.500"/></svg></button><button class="at" aria-label="Jugada anterior">${FLE(-1)}</button><span aria-live="polite"></span><button class="ad" aria-label="Jugada siguiente">${FLE(1)}</button><button class="cer" aria-label="Cerrar el tablero"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="cor" hidden></div><p class="dice" hidden></p></div></div>`;
  raiz.append(v);const $=s=>v.querySelector(s),sc=$('.lec-t'),txt=$('.txt'),mesa=$('.mesa'),ancha=matchMedia('(min-width:900px) and (min-aspect-ratio:1001/1000)'),vivas=matchMedia('(min-width:700px)'),quieta=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;$('.vol span').textContent=L.titulo;$('.vol').onclick=()=>alSalir?.();
  const suelto={caps:L.caps.map(c=>({...c,b:c.b,partes:[{c,off:0}]})),lee:c=>L.lee(c.partes[0].c)};let junto=null,K=suelto;
  let cap=null,G=null,figs=new Map(),deP=null,orig=false,vez=0,pos=[],pag='1';
  const spans=()=>txt.querySelectorAll('.j');
  function trozos(b,M){const C=new Set([0,b.x.length]);for(const [a,z] of b.f||[])C.add(a),C.add(z);for(const [a,z] of M||[])C.add(a),C.add(z);const o=document.createDocumentFragment(),K=[...C].sort((a,b)=>a-b);let j=null,jz=-1;
    for(let i=0;i<K.length-1;i++){const a=K[i],z=K[i+1],s=b.x.slice(a,z);let n=document.createTextNode(s);for(const [p,q,k] of b.f||[])if(p<=a&&q>=z&&!(k==='b'&&b.neg)){const e=el(k);e.append(n);n=e}
      const m=M?.find(m=>m[0]===a);if(m){j=el('span','j');j.dataset.n=m[2];j.tabIndex=0;j.setAttribute('role','button');jz=m[1];o.append(j)}(a<jz?j:o).append(n);if(z>=jz)jz=-1}return o}
  function pinta(c){cap=c;const f=document.createDocumentFragment();pos=[];
    c.b.forEach((b,i)=>{let e;if(b.k==='d'){e=el('div','dia');e.style.minHeight='300px'}else{e=el(b.k==='h'?(b.n<3?'h2':b.n===3?'h3':'h4'):'p',b.cen&&b.k==='p'&&b.x.length<70&&c.b[i-1]?.k==='d'?'pie':b.li?'li':'');e.textContent=b.x}e.dataset.i=i;pos.push(e);f.append(e)});
    const k=K.caps.indexOf(c),s=K.caps[k+1];if(s){const q=el('button','sig');q.append(el('small','','Sigue'),el('b','',s.t||'Continuar'));q.onclick=()=>ve(s);f.append(q)}
    txt.replaceChildren(f);G=deP=null;figs=new Map();enlaza(c)}
  async function enlaza(c){const t=++vez;const r=await K.lee(c);if(t!==vez)return;G=r;deP=null;figs=new Map();
    const ancla=pos.find(e=>e.getBoundingClientRect().bottom>60),y=ancla?.getBoundingClientRect().top;
    c.b.forEach((b,i)=>{const s=r.sal[i],e=pos[i];if(b.k==='d')dibujo(e,b,s?.d);else if(s?.m?.length||b.f){e.replaceChildren(trozos(b,s?.m));if(s?.may&&b.k==='p')e.classList.add('may')}});
    for(const k of [1,-1]){const s=K.caps[K.caps.indexOf(c)+k];if(s&&vivas.matches)setTimeout(()=>{if(cap===c&&v.isConnected)K.lee(s).catch(()=>{})},k>0?900:2500)}
    agrupa();if(ancha.matches)recoloca();else if(ancla&&sc.scrollTop)sc.scrollTop+=ancla.getBoundingClientRect().top-y}
  /* en pantalla grande cada diagrama va con su texto al lado, y los que van seguidos, de dos en dos */
  function agrupa(){for(const g of txt.querySelectorAll('.gru,.dos,.jun')){const h=[...g.childNodes].sort((a,b)=>a.dataset.i-b.dataset.i);g.replaceWith(...h)}if(!vivas.matches)return;const B=cap.b,L=b=>b?.x?.length||0;
    for(let i=0;i<pos.length;i++){if(!pos[i].T)continue;let z=i+1;while(pos[z]?.T)z++;
      if(z-i>1){const g=el('div','dos');pos[i].before(g);g.append(...pos.slice(i,z));i=z-1;continue}
      let n=0;while(z<pos.length&&n<330&&B[z].k==='p'&&!(L(B[z])<70&&B[z+1]?.k==='d')){n+=L(B[z])+30;z++}
      /* el título del ejemplo va con su diagrama */
      const a=pos[i-1],t=a&&B[i-1].k==='p'&&L(B[i-1])<45&&/^[\p{Lu}\d].*[^.,:;…]$/u.test(B[i-1].x.trim())&&!a.querySelector('.j')&&a.parentNode===txt?a:null;t?.classList.add('tit');if(n<140){if(t){const g=el('div','jun');t.before(g);g.append(t,pos[i])}continue}
      const g=el('div','gru');pos[i].before(g);g.append(pos[i],...(t?[t]:[]),...pos.slice(i+1,z));
      /* un primer párrafo largo puede partirse, pero no antes de llenar el alto del diagrama */
      const q=pos.slice(i+1,z).find(e=>!e.classList.contains('pie'));if(q&&L(B[q.dataset.i])>=(t?340:420)){q.classList.add('cue1');g.classList.add('larga')}i=z-1}}
  async function dibujo(e,b,d){e.style.minHeight='';const im=async()=>{const i=el('img');i.src=await L.img(b.src);i.alt=b.alt||'Dibujo del libro';i.decoding='async';return i};
    const pie=x=>{const t=[b.num?`${b.num}.`:'',b.tur&&!x?(b.tur==='w'?'Juegan blancas.':'Juegan negras.'):'',b.dif?'★'.repeat(b.dif):'',b.pie||''].filter(Boolean).join(' ');return t?[el('p','pie',t)]:[]};
    if(!b.fen||orig||b.r?.fl/* lleva flechas: se enseña el dibujo del libro */){if(L.lento){/* hay que dibujar la página del PDF: solo cuando se va a ver */const h=el('div','hue');h.style.aspectRatio=b.hoja?String(1/(b.ar||1.42)):'1';e.replaceChildren(h,...(b.hoja?[]:pie()));e.classList.toggle('hojap',!!b.hoja);h.carga=()=>im().then(i=>{if(!h.isConnected)return;if(b.hoja){const t=el('button','amp');t.setAttribute('aria-label','Ampliar la página');t.append(i);t.onclick=v=>amplia(i.src,v);h.replaceWith(t)}else h.replaceWith(i)},()=>{h.textContent='No he podido dibujar esta parte'});ojo.observe(h)}
      else{e.replaceChildren(await im());e.classList.toggle('adorno',!b.r);if(ancha.matches){const i=e.querySelector('img');i.complete||(i.onload=pronto);pronto()}}e.tb=e.T=null;return}
    const T=tablero();e.T=null;T.pon(d?.pos||b.fen);const mk=[...(b.r?.col||[]),...(b.r?.marcas||[])];T.marca(mk);e.replaceChildren(T.el,...pie());e.tb={fen:d?.pos||b.fen,tur:b.tur,mk};
    if(!vivas.matches)return;e.T=T;const k=pos0(e.tb.fen);figs.set(k,[...figs.get(k)||[],e]);if(!delLibro(e.tb.fen).length)return;
    /* diagrama vivo: las jugadas se ven en él */
    const c=el('div','ctl'),bt=(k,t,h,f)=>{const q=el('button',k);q.setAttribute('aria-label',t);q.innerHTML=h;q.onclick=f;return q};e.lab=el('span');e.lab.setAttribute('aria-live','polite');
    e.at=bt('at','Jugada anterior',FLE(-1),()=>{if(M?.f===e)atras1()});e.ad=bt('ad','Jugada siguiente',FLE(1),()=>{corta();if(M?.f!==e)enFig(e);adelante1()});c.append(e.at,e.lab,e.ad,bt('mas','Ampliar el tablero',AMP,()=>grande(e)));/* de quién es el turno ya lo dice el mando */e.replaceChildren(T.el,c,...pie(1));reposa(e)}
  const ojo=new IntersectionObserver(E=>{for(const x of E)if(x.isIntersecting){ojo.unobserve(x.target);x.target.carga()}},{root:sc,rootMargin:'600px'});
  /* la siguiente: la jugada que sale de esta y va después en el texto, antes la partida que la variante */
  const sigue=n=>{let r=null;for(let i=n+1;i<G.N.length;i++)if(G.N[i].pad===n){if(G.sal[G.N[i].bl].may)return i;r??=i}return r};
  const nombre=n=>{const x=G.N[n],k=x.p-1;return `${(k>>1)+1}${k%2?'…':'.'}${x.san.replace(/[KQRBN]/g,c=>ESP[c])}`};
  /* ---- un solo tablero, siempre en el mismo sitio: lo mueven las jugadas del texto, las flechas y la mano ---- */
  const PT=tablero();$('.mesa-t').append(PT.el);let M=null; /* M: {n: jugada del libro, o null si es una posición; base:{fen,tur,mk}; P: jugadas tuyas a partir de ahí; va: jugada con la que sigue} */
  const pos0=f=>f.split(' ')[0],num=f=>{const q=f.split(' ');return q[5]+(q[1]==='w'?'.':'…')},esc=s=>s.replace(/[KQRBN]/g,c=>ESP[c]);
  const ply=(f,k)=>{const q=f.split(' ');q[1]=k%2?'b':'w';q[5]=(k>>1)+1;return q.join(' ')},fenN=n=>ply(G.N[n].fen,G.N[n].p);
  /* jugadas que el libro da en una posición; primero la de la partida */
  const delLibro=f=>{if(!deP){deP=new Map();G.N.forEach((x,n)=>{const k=pos0(x.ant);deP.has(k)?deP.get(k).push(n):deP.set(k,[n])})}const o=[];for(const n of deP.get(pos0(f))||[]){const x=G.N[n];if(!o.some(q=>q.san===x.san))o.push({...x,n})}return o.sort((a,b)=>(G.sal[b.bl].may?1:0)-(G.sal[a.bl].may?1:0))};
  const fenM=()=>M.P.length?M.P.at(-1).fen:M.n!=null?fenN(M.n):M.base.fen;
  const span=n=>n==null?null:txt.querySelector(`.j[data-n="${n}"]`);
  function marca(n){for(const s of txt.querySelectorAll('.j.on'))s.classList.remove('on');span(n)?.classList.add('on')}
  /* que la jugada quede a la vista, por debajo del tablero; si ya se ve, el texto no se toca */
  function aLaVista(s){if(!s)return;if(ancha.matches){const c=colDe(s);if(!mesa.hidden&&c!==col)aCol(c,true);return}
    const r=s.getBoundingClientRect(),a=mesa.getBoundingClientRect().bottom+14,z=sc.clientHeight-20;if(r.top>=a&&r.bottom<=z)return;sc.scrollBy({top:r.top-a-(z-a)*.12,behavior:quieta()?'auto':'smooth'})}
  /* en el libro abierto, el tablero ocupa la página de enfrente de la que se está leyendo; crece desde el diagrama */
  function abreMesa(ref){if(!mesa.hidden)return;if(PT.girado)PT.gira(false);if(ancha.matches){const c=ref?colDe(ref):col,d=c%2===0;mesa.classList.toggle('der',d);mesa.hidden=false;col=c;puntos();sc.scrollLeft=aX(c);return}
    mesa.hidden=false;const h=mesa.offsetHeight;sc.style.paddingTop=h+'px';const d=h-8;sc.scrollTop+=d;mesa.hueco=d}
  const caja=e=>e.querySelector('.cua').getBoundingClientRect(),CURVA={duration:320,easing:'cubic-bezier(.32,.72,0,1)'};
  const entre=(a,b)=>`translate(${a.left-b.left}px,${a.top-b.top}px) scale(${a.width/b.width})`;
  function crece(r0,al){if(!ancha.matches||quieta())return al?.();const c=PT.el.querySelector('.cua'),r1=c.getBoundingClientRect(),K=al?[{transform:'none'},{transform:r0?entre(r0,r1):'none',opacity:r0?1:0}]:[{transform:r0?entre(r0,r1):'none',opacity:r0?1:0},{transform:'none',opacity:1}];
    const o=al?{...CURVA,duration:240,fill:'forwards'}:CURVA,A=[c.animate(K,o)];c.style.transformOrigin='0 0';for(const e of [v.querySelector('.mesa-f'),v.querySelector('.mesa-p'),$('.mesa .dice'),...PT.el.querySelectorAll('i')])A.push(e.animate({opacity:al?[1,0]:[0,1]},{...o,duration:al?200:260}));
    if(al)A[0].onfinish=()=>{al();for(const a of A)a.cancel()}}
  let cerrando=false;
  function cierraMesa(seco){if(mesa.hidden||cerrando)return false;corta();
    if(!vivas.matches){const y=sc.scrollTop;sc.style.paddingTop='';sc.scrollTop=y-(mesa.hueco||0);mesa.hidden=true;M=null;PT.juega(null);marca();return true}
    /* el diagrama se queda con la jugada que estaba en el tablero grande */
    const f=M?.f,ya=()=>{cerrando=false;mesa.hidden=true;PT.juega(null);if(!ancha.matches){const y=sc.scrollTop;sc.style.paddingTop='';sc.scrollTop=y-(mesa.hueco||0)}else puntos();if(!M)return;if(!f?.isConnected){M=null;return marca()}M.P=[];verM(true)};
    if(seco||!ancha.matches){ya();if(ancha.matches)aCol(col-col%2);return true}
    const izq=!mesa.classList.contains('der'),mueve=izq!==(col%2===1);if(mueve){col-=col%2;mesa.hidden=true;puntos();sc.scrollLeft=aX(col);mesa.hidden=false}else col-=col%2;
    const r=f?.isConnected?caja(f):null,ve=r&&r.left>=0&&r.right<=sc.clientWidth;cerrando=true;crece(ve?r:null,ya);return true}
  function verM(q){const b=M.P.length,f=fenM(),x=b?M.P.at(-1):M.n!=null?G.N[M.n]:null,d=$('.dice'),g=mesa.hidden||cerrando?M.f:null;
    if(g){g.T.pon(f,x,q);if(!x&&M.base.mk)g.T.marca(M.base.mk);if(g.lab){g.lab.textContent=M.n!=null?nombre(M.n):turno(g);g.lab.className=M.n!=null?'':'tur';g.at.disabled=M.n==null;g.ad.disabled=(M.n!=null?sigue(M.n):M.va)==null}return marca(M.n)}
    $('.cor').hidden=true;PT.pon(f,x,q);if(!x&&M.base.mk)PT.marca(M.base.mk);
    $('.mesa-p span').textContent=b?num(b>1?M.P.at(-2).fen:M.de)+esc(x.san):M.n!=null?nombre(M.n):'';$('.mesa .at').disabled=!b&&M.n==null;$('.mesa .ad').disabled=b>0||(M.n!=null?sigue(M.n)==null:M.va==null);d.hidden=!b;
    if(b){const l=b===1?delLibro(M.de)[0]:null;d.replaceChildren(l?'Tu jugada. En el libro: ':'Tu análisis. ');const v=el('button','ver',l?num(M.de)+esc(l.san):'Volver al libro');v.onclick=()=>l?va(l.n):(M.P=[],verM());d.append(v)}
    PT.juega({de:c=>{corta();const f=fenM();if(M.n!=null||M.P.length||M.sabe)return legales(f,c);/* no se sabe a quién le toca: decide la primera pieza */for(const t of 'wb'){const q=`${pos0(f)} ${t} - - 0 1`,l=legales(q,c);if(l.length){M.base.fen=q;return l}}return []},mueve:pone});marca(b?null:M.n)}
  /* ---- diagramas vivos ---- */
  const turno=e=>e.tb.tur?`Juegan ${e.tb.tur==='w'?'blancas':'negras'}`:'';
  function reposa(e){if(!e?.T)return;e.T.pon(e.tb.fen,null,true);e.T.marca(e.tb.mk);if(e.lab){e.lab.textContent=turno(e);e.lab.className='tur';e.at.disabled=true;e.ad.disabled=false}}
  function base(t,n){let f=t.fen,l=n!=null?G.N[n]:delLibro(f)[0],s=false;if(l){f=ply(n!=null?l.ant:`${pos0(f)} ${l.ant.split(' ').slice(1).join(' ')}`,l.p-1);s=true}else if(t.tur){f=`${pos0(f)} ${t.tur} - - 0 1`;s=true}return {n:null,base:{fen:f,mk:t.mk},P:[],va:n??l?.n??null,sabe:s}}
  function enFig(e){if(M?.f&&M.f!==e&&mesa.hidden)reposa(M.f);M={...base(e.tb),f:e};verM(true)}
  /* el diagrama del que sale una jugada, y las jugadas que hay entre los dos */
  function figDe(n){const cam=[];for(let m=n;m!=null&&m>=0;m=G.N[m].pad){cam.unshift(m);const F=figs.get(pos0(G.N[m].ant));if(F){let f=F[0];for(const e of F)if(+e.dataset.i<=G.N[n].bl)f=e;return {e:f,cam}}}return {e:null,cam}}
  const seVe=e=>{const r=caja(e);return ancha.matches?r.left>=0&&r.right<=sc.clientWidth+1:r.top>-20&&r.bottom<sc.clientHeight+20};
  /* juega una línea entera, jugada a jugada; si se toca otra vez, va directa al final */
  let reloj=0,meta=null;const corta=()=>{clearTimeout(reloj);reloj=0;meta=null;v.classList.remove('sola')};
  function linea(C){corta();if(!C.length)return verM(true);meta=C.at(-1);v.classList.toggle('sola',C.length>1);let i=0;const da=()=>{M.P=[];M.n=C[i++];verM();if(i<C.length)reloj=setTimeout(da,620);else{reloj=0;meta=null}};da()}
  function va(n){if(!vivas.matches){M={n,base:M?.base,P:[],va:null};verM();abreMesa();return aLaVista(span(n))}
    if(meta===n&&reloj){corta();M.n=n;return verM(true)}
    const {e,cam}=figDe(n),s=span(n),gr=!mesa.hidden;let C=cam;
    const k=M&&!M.P.length?(M.n==null?(M.f===e&&e?0:-1):cam.indexOf(M.n)+1||-1):-1,sigo=k>=0&&(gr||M.f===e);
    if(!sigo&&M?.f&&!gr)reposa(M.f);
    if(sigo){C=cam.slice(k);M.f=e}else{M=e?{...base(e.tb),f:e}:base({fen:G.N[cam[0]].ant},cam[0])}
    if(C.length>12){M.n=C.at(-5);C=C.slice(-4)}
    if(!gr&&!(e&&(seVe(e)||acerca(e,s)))){abreMesa(s||pos[G.N[n].bl]);verM(true);crece(null)}else if(!sigo)verM(true);
    linea(C);if(!mesa.hidden)aLaVista(s)}
  /* amplía un diagrama */
  function grande(e){if(!vivas.matches)return desde(e.tb);if(cerrando)return;corta();if(M?.f!==e){if(M?.f&&mesa.hidden)reposa(M.f);M={...base(e.tb),f:e}}const r=mesa.hidden?caja(e):null;abreMesa(e);verM(true);reposa(e);if(r)crece(r)}
  function desde(t,n){M=base(t,n);verM();abreMesa()}
  const atras1=()=>{corta();if(M.P.length){M.P.pop();return verM()}if(M.n==null)return;const x=G.N[M.n];if(M.f&&pos0(x.ant)===pos0(M.f.tb.fen)||!(x.pad!=null&&x.pad>=0)){const f=M.f;M={...base(f?f.tb:{fen:x.ant},f?undefined:M.n),f};return verM()}if(!vivas.matches)return va(x.pad);M.n=x.pad;verM();if(!mesa.hidden)aLaVista(span(M.n))};
  const adelante1=()=>{corta();const n=M.n!=null?sigue(M.n):M.va;if(n==null)return;if(!vivas.matches)return va(n);M.n=n;M.P=[];verM();if(!mesa.hidden)aLaVista(span(n))};
  function pone(C,q){if(C.length>1){const c=$('.cor');c.replaceChildren(...C.map(m=>{const b=el('button','f-'+(m.ant.split(' ')[1]==='w'?'':'n')+/=(.)/.exec(m.san)[1]);b.setAttribute('aria-label','Coronar '+{Q:'dama',R:'torre',B:'alfil',N:'caballo'}[/=(.)/.exec(m.san)[1]]);b.onclick=()=>{c.hidden=true;pone([m])};return b}));c.hidden=false;PT.pon(fenM(),null,true);return}
    const m=C[0],a=fenM(),s=x=>x.san.replace(/[+#]/g,''),si=!M.P.length&&delLibro(a).find(x=>s(x)===s(m));if(si){M={n:si.n,base:M.base,P:[],va:null,f:M.f};verM(q);return aLaVista(span(si.n))}if(!M.P.length)M.de=a;M.P.push(m);verM(q)}
  $('.mesa .at').onclick=()=>atras1();$('.mesa .ad').onclick=()=>adelante1();$('.mesa .gi').onclick=()=>{PT.gira(!PT.girado);if(M)verM(true)};$('.mesa .cer').onclick=()=>cierraMesa();
  /* ---- libro abierto: dos páginas que se pasan con el dedo. col es la columna que se lee; delante hay media pantalla vacía
     para que, con el tablero a la izquierda, la primera columna pueda quedar a la derecha ---- */
  let mano=false,col=0,sit=null,previo=null;const medio=()=>sc.clientWidth/2,sn=el('div','sn');$('.lec-c').append(sn);
  /* de pie, si el diagrama y la jugada caben juntos en la pantalla, se acerca el texto en vez de abrir el tablero */
  const acerca=(e,s)=>{if(ancha.matches||!s||!mesa.hidden)return false;const a=caja(e).top-16,z=Math.max(s.getBoundingClientRect().bottom,e.getBoundingClientRect().bottom)+16,h=sc.clientHeight;if(z-a>h)return false;const d=a<0?a:z>h?z-h:0;if(d)sc.scrollBy({top:d,behavior:quieta()?'auto':'smooth'});return true};
  const colDe=e=>{const r=e.getClientRects()[0];return r?Math.max(0,Math.floor((r.left+sc.scrollLeft-medio()+2)/medio())):0},ult=e=>{const r=[...e.getClientRects()].at(-1);return r?Math.max(0,Math.floor((r.left+sc.scrollLeft-medio()+2)/medio())):0};
  const aX=c=>medio()*(!mesa.hidden&&!mesa.classList.contains('der')?c:c+1),cols=()=>Math.max(1,Math.round((txt.scrollWidth+medio()-txt.clientWidth)/medio()));
  function puntos(){const g=txt.querySelector('.sig');if(g)g.hidden=false;if(!ancha.matches)return sn.replaceChildren();if(g){const a=cols();g.hidden=true;if(cols()===a)g.hidden=false}const n=cols(),m=medio(),f=document.createDocumentFragment(),paso=mesa.hidden?2:1;for(let c=0;c<n;c+=paso){const i=el('i');i.style.left=aX(c)+'px';f.append(i)}sn.replaceChildren(f)}
  function aCol(c,suave){col=c;sc.scrollTo({left:aX(c),behavior:suave&&!quieta()?'smooth':'auto'});apunta()}
  function apunta(){const i=pos.findIndex(e=>ult(e)>=col);if(i>=0)sit={i,z:Math.max(0,col-colDe(pos[i]))}}
  function recoloca(){if(!ancha.matches||!cap)return;puntos();const e=sit&&pos[sit.i];let c=e?colDe(e)+(sit.z||0):0;c=Math.min(c,cols()-1);col=mesa.hidden?c-c%2:c;sc.scrollLeft=aX(col);cuenta()}
  let pr=0;const pronto=()=>{if(!pr)pr=requestAnimationFrame(()=>{pr=0;recoloca()})};
  function modo(){v.classList.toggle('pag',ancha.matches);v.classList.toggle('viv',vivas.matches);const a=$('.lec-a');ancha.matches?sc.after(a):txt.before(a)}
  let medida='';const ro=new ResizeObserver(()=>{const m=sc.clientWidth+'x'+sc.clientHeight;if(m!==medida&&medida)pronto();medida=m});ro.observe(sc);document.fonts.ready.then(pronto);
  const cambia=()=>{if(!cap)return;const s=previo;cierraMesa(true);corta();M=null;const q=parte(s?.i||0);modo();modoCaps();abreEn({...s,cap:L.caps.indexOf(q.c),i:(s?.i||0)-q.off})};ancha.addEventListener('change',cambia);vivas.addEventListener('change',cambia);
  /* si el dedo cae cerca de una jugada, es para ella */
  const cerca=e=>{let m=null,d=15;for(const s of document.elementsFromPoint(e.clientX,e.clientY)[0]?.closest('p,h3,h4')?.querySelectorAll('.j')||[])for(const r of s.getClientRects()){const q=Math.hypot(Math.max(r.left-e.clientX,0,e.clientX-r.right),Math.max(r.top-e.clientY,0,e.clientY-r.bottom));if(q<d){d=q;m=s}}return m};
  sc.addEventListener('click',e=>{if(!ancha.matches||e.target.closest('button,.j,.cua'))return;const x=e.clientX,w=sc.clientWidth;if(x<48)pasa(-1);else if(x>w-48)pasa(1)});
  /* en la última página, el dedo pasa al capítulo siguiente; en la primera, al anterior */
  let td=null;sc.addEventListener('touchstart',e=>{mano=true;const t=e.touches;td=ancha.matches&&t.length===1?{x:t[0].clientX,y:t[0].clientY,s:sc.scrollLeft}:null},{passive:true});
  sc.addEventListener('touchend',e=>{if(!td)return;const t=e.changedTouches[0],dx=t.clientX-td.x,p=mesa.hidden?2:1,k=Math.abs(dx)>70&&Math.abs(dx)>2*Math.abs(t.clientY-td.y)&&Math.abs(sc.scrollLeft-td.s)<12;td=null;if(k&&(dx<0?col+p>=cols():col-p<0))pasa(dx<0?1:-1)},{passive:true});
  let rue=0;sc.addEventListener('wheel',e=>{mano=true;if(!ancha.matches||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;e.preventDefault();if(e.timeStamp-rue<380||Math.abs(e.deltaY)<4)return;rue=e.timeStamp;pasa(e.deltaY>0?1:-1)},{passive:false});
  const tecla=e=>{if(!v.isConnected||e.target.closest?.('input,textarea')||!/^Arrow(Left|Right)$/.test(e.key)||!vivas.matches)return;const s=e.key==='ArrowRight'?1:-1;if(!mesa.hidden){e.preventDefault();s>0?adelante1():atras1()}else if(ancha.matches){e.preventDefault();pasa(s)}};document.addEventListener('keydown',tecla);
  txt.addEventListener('click',e=>{const s=e.target.closest('.j')||!e.target.closest('button,.cua')&&cerca(e);if(s)return va(+s.dataset.n);const d=e.target.closest('.cua')&&e.target.closest('.dia');if(d?.tb)grande(d)});txt.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const s=e.target.closest('.j');if(s){e.preventDefault();va(+s.dataset.n)}}});
  for(const b of v.querySelectorAll('.lec-m button'))b.onclick=()=>{const o=b.dataset.o==='1';if(o===orig)return;if(vivas.matches){cierraMesa(true);corta();M=null;marca();figs=new Map()}orig=o;for(const x of v.querySelectorAll('.lec-m button'))x.setAttribute('aria-pressed',x===b);cap.b.forEach((x,i)=>{if(x.k==='d'&&G)dibujo(pos[i],x,G.sal[i]?.d)});if(vivas.matches){agrupa();recoloca()}};
  /* una página que es foto, a pantalla completa: se arrastra para moverse */
  let lup=null;const quita=()=>{lup?.remove();lup=null};
  function amplia(src,e){quita();const r=e.currentTarget.getBoundingClientRect(),fx=e.clientX?(e.clientX-r.left)/r.width:.25,fy=e.clientY?(e.clientY-r.top)/r.height:0;lup=el('div','lupa');const c=el('div','lc'),i=el('img'),b=el('button','','Cerrar');i.src=src;i.alt='';b.onclick=quita;c.append(i);lup.append(c,b);v.append(lup);const pon=()=>{c.scrollLeft=i.offsetWidth*(fx<.5?.06:.48);c.scrollTop=i.offsetHeight*fy-c.clientHeight/3};i.complete&&i.naturalWidth?pon():i.onload=pon}
  /* el índice del libro, dentro de la hoja de la app */
  function indice(doc,c,ya){const mk=(t,k,x)=>{const e=doc.createElement(t);if(k)e.className=k;if(x!==undefined)e.textContent=x;return e},k=K.caps.indexOf(cap),actual=parte(lugar()?.i||0).c;let aq=null;
    c.replaceChildren(...L.ind.flatMap(i=>{const c=K.caps.find(c=>c.hs.includes(i.h));if(!c)return[];const b=mk('button','punt n'+Math.min(i.n,3));const pt=c.partes.find(p=>p.c.hs.includes(i.h));let z=pt.c.ini;if(i.a)for(const b of pt.c.b){if(b.id?.includes(i.a))break;z+=b.x?b.x.length:b.hoja?1500:500}b.append(mk('span','',i.t),mk('i'),mk('small','',L.pag(z)));if(c===K.caps[k]&&i.h&&actual?.hs.includes(i.h)&&!aq){aq=b;b.classList.add('on')}b.onclick=()=>{ya();ve(c,i.a,null,pt.off)};return[b]}));
    const n=mk('button','lin_','Cambiar el nombre');n.onclick=()=>{const f=mk('form','nom'),i=mk('input'),o=mk('button','','Guardar');i.value=L.titulo;i.setAttribute('aria-label','Nombre del libro');i.maxLength=90;f.append(i,o);f.onsubmit=e=>{e.preventDefault();const t=i.value.trim();if(t){L.titulo=t;$('.vol span').textContent=t;alNombre?.(t)}ya()};n.replaceWith(f);i.focus();i.select()};
    const q=mk('button','lin_ mal','Quitar este libro');let s=0;q.onclick=()=>{if(s){ya();return alQuitar?.()}s=1;q.textContent='Toca otra vez para quitarlo de este aparato'};c.append(n,q);return aq}
  /* ‹ y ›: una pantalla de texto, dejando la última línea a la vista; al acabar, el capítulo siguiente */
  function pasa(s){if(ancha.matches){const n=cols(),p=mesa.hidden?2:1,k=K.caps.indexOf(cap),c=col+s*p;if(c>=n){if(K.caps[k+1])ve(K.caps[k+1]);return}if(c<0){if(K.caps[k-1]){ve(K.caps[k-1]);const u=cols()-1;aCol(u-u%2)}return}return aCol(c,true)}const a=mesa.hidden?0:mesa.offsetHeight,h=sc.clientHeight-a-44,k=K.caps.indexOf(cap);if(s>0&&sc.scrollTop+sc.clientHeight>=sc.scrollHeight-4){if(K.caps[k+1])ve(K.caps[k+1]);return}if(s<0&&sc.scrollTop<4){if(K.caps[k-1]){ve(K.caps[k-1]);sc.scrollTop=sc.scrollHeight}return}sc.scrollBy({top:s*h,behavior:quieta()?'auto':'smooth'})}
  /* dónde va: bloque de arriba y lo que se ha pasado de él */
  const lugar=()=>{if(ancha.matches)return sit?{i:sit.i,y:0,z:sit.z}:{i:0,y:0};const i=pos.findIndex(e=>e.offsetTop+e.offsetHeight>sc.scrollTop+8);return i<0?null:{i,y:Math.round(sc.scrollTop-pos[i].offsetTop)}};
  const parte=i=>{let q=cap.partes[0];for(const x of cap.partes)if(x.off<=i)q=x;return q};
  /* del capítulo del libro al trozo que se pinta */
  const abreEn=s=>{const c=L.caps[s?.cap]||L.caps[0],g=K.caps.find(g=>g.partes.some(p=>p.c===c)),off=g.partes.find(p=>p.c===c).off;ve(g,null,s?{...s,i:(s.i||0)+off}:null)};
  const modoCaps=()=>{K=vivas.matches?junto||=junta(L):suelto};
  const guarda=()=>{if(!cap||!alMover)return;const s=lugar();previo=s;if(s){const q=parte(s.i);alMover({cap:L.caps.indexOf(q.c),...s,i:s.i-q.off,pag:+pag||1,tit:q.c.t})}};
  const coloca=s=>{if(ancha.matches){sc.scrollTop=0;sit=s?{i:Math.min(s.i,pos.length-1),z:s.z||0}:null;recoloca()}else{sc.scrollLeft=0;const e=s&&pos[s.i];sc.scrollTop=e?e.offsetTop+(s.y||0):0}};let tg=0;
  function cuenta(){if(!cap)return;let n=cap.ini,i=0;const h=sc.clientHeight*.4,an=ancha.matches;let a=0,z=pos.length;while(a<z){const m=(a+z)>>1;(an?(pos[m].getClientRects()[0]?.left??0)<4:pos[m].getBoundingClientRect().top<h)?a=m+1:z=m}for(;i<a-1;i++)n+=cap.b[i].x?.length||500;const t=String(L.pag(n));if(pag!==t){pag=t;alPasar?.()}}
  let pend=0;sc.addEventListener('scroll',()=>{if(!pend)pend=requestAnimationFrame(()=>{pend=0;cuenta();clearTimeout(tg);tg=setTimeout(()=>{if(ancha.matches){const c=Math.round(sc.scrollLeft/medio())-(aX(0)>0?1:0);if(c!==col&&c>=0&&mano){col=c;apunta()}mano=false}guarda()},250)})},{passive:true});
  function ve(c,a,s,off=0){cierraMesa(true);corta();M=null;pinta(c);coloca(s);if(!s&&(a||off)){let i=a?c.b.findIndex((b,i)=>i>=off&&b.id?.includes(a)):off;if(i<0)i=off;if(i>=0){if(ancha.matches){sit={i,z:0};recoloca()}else if(i>2)sc.scrollTop=pos[i].offsetTop-20}}if(ancha.matches&&!s&&!a&&!off)apunta();cuenta();guarda()}
  modo();modoCaps();abreEn(sitio);
  return {v,ve,atras(){if(lup)return quita(),true;return cierraMesa()||cerrando},get pag(){return pag},get titulo(){return L.titulo},pasa,indice,cierra(){guarda();clearTimeout(tg);ojo.disconnect();ro.disconnect();corta();ancha.removeEventListener('change',cambia);vivas.removeEventListener('change',cambia);document.removeEventListener('keydown',tecla);v.remove()}}}
