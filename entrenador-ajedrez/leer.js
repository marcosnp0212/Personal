/* Lector de libros: texto del libro con sus diagramas como tableros y las jugadas enlazadas. */
import {abre} from './epub.js';import {crea} from './enlaza.js';import {tablero} from './tablero-libro.js';import {legales,jugada} from './jugada.js';
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.textContent=h;return e};
const FLE=d=>`<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}"/></svg>`;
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
/* ---- pantalla ---- */
export function lector(raiz,L,{alSalir,alMover,alQuitar,alNombre,alPasar,sitio}={}){
  const v=el('div','lec');v.innerHTML=`<div class="lec-t"><div class="lec-c"><div class="lec-a"><button class="vol">${FLE(-1)}<span></span></button><div class="lec-m" role="group" aria-label="Diagramas"><button data-o="0" aria-pressed="true">Texto</button><button data-o="1" aria-pressed="false">Original</button></div></div><div class="txt"></div></div></div><div class="mesa" hidden><div class="mesa-b"><div class="mesa-t"></div><div class="mesa-p"><button class="gi" aria-label="Girar el tablero"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v15M3.500 15.500L7 19l3.500-3.500M17 20V5M13.500 8.500L17 5l3.500 3.500"/></svg></button><button class="at" aria-label="Jugada anterior">${FLE(-1)}</button><span aria-live="polite"></span><button class="ad" aria-label="Jugada siguiente">${FLE(1)}</button><button class="cer" aria-label="Cerrar el tablero"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="cor" hidden></div><p class="dice" hidden></p></div></div>`;
  raiz.append(v);const $=s=>v.querySelector(s),sc=$('.lec-t'),txt=$('.txt'),mesa=$('.mesa'),ancha=matchMedia('(min-width:900px) and (min-aspect-ratio:1001/1000)'),quieta=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;$('.vol span').textContent=L.titulo;$('.vol').onclick=()=>alSalir?.();
  let cap=null,G=null,orig=false,vez=0,pos=[],pag='1';
  const spans=()=>txt.querySelectorAll('.j');
  function trozos(b,M){const C=new Set([0,b.x.length]);for(const [a,z] of b.f||[])C.add(a),C.add(z);for(const [a,z] of M||[])C.add(a),C.add(z);const o=document.createDocumentFragment(),K=[...C].sort((a,b)=>a-b);let j=null,jz=-1;
    for(let i=0;i<K.length-1;i++){const a=K[i],z=K[i+1],s=b.x.slice(a,z);let n=document.createTextNode(s);for(const [p,q,k] of b.f||[])if(p<=a&&q>=z&&!(k==='b'&&b.neg)){const e=el(k);e.append(n);n=e}
      const m=M?.find(m=>m[0]===a);if(m){j=el('span','j');j.dataset.n=m[2];j.tabIndex=0;j.setAttribute('role','button');jz=m[1];o.append(j)}(a<jz?j:o).append(n);if(z>=jz)jz=-1}return o}
  function pinta(c){cap=c;const f=document.createDocumentFragment();pos=[];
    c.b.forEach((b,i)=>{let e;if(b.k==='d'){e=el('div','dia');if(!b.r)e.style.minHeight='300px'}else{e=el(b.k==='h'?(b.n<3?'h2':b.n===3?'h3':'h4'):'p',b.cen&&b.k==='p'&&b.x.length<70&&c.b[i-1]?.k==='d'?'pie':b.li?'li':'');e.textContent=b.x}e.dataset.i=i;pos.push(e);f.append(e)});
    const k=L.caps.indexOf(c),s=L.caps[k+1];if(s){const q=el('button','sig');q.append(el('small','','Sigue'),el('b','',s.t||'Continuar'));q.onclick=()=>ve(s);f.append(q)}
    txt.replaceChildren(f);enlaza(c)}
  async function enlaza(c){const t=++vez;const r=await L.lee(c);if(t!==vez)return;G=r;
    const ancla=pos.find(e=>e.getBoundingClientRect().bottom>60),y=ancla?.getBoundingClientRect().top;
    c.b.forEach((b,i)=>{const s=r.sal[i],e=pos[i];if(b.k==='d')dibujo(e,b,s?.d);else if(s?.m?.length||b.f){e.replaceChildren(trozos(b,s?.m));if(s?.may&&b.k==='p')e.classList.add('may')}});
    if(ancla&&sc.scrollTop)sc.scrollTop+=ancla.getBoundingClientRect().top-y;if(ancha.matches)primero()}
  async function dibujo(e,b,d){e.style.minHeight='';const im=async()=>{const i=el('img');i.src=await L.img(b.src);i.alt=b.alt||'Dibujo del libro';i.decoding='async';return i};
    const pie=()=>{const t=[b.num?`${b.num}.`:'',b.tur?(b.tur==='w'?'Juegan blancas.':'Juegan negras.'):'',b.dif?'★'.repeat(b.dif):'',b.pie||''].filter(Boolean).join(' ');return t?[el('p','pie',t)]:[]};
    if(!b.fen||orig||b.r?.fl/* lleva flechas: se enseña el dibujo del libro */){if(L.lento){/* hay que dibujar la página del PDF: solo cuando se va a ver */const h=el('div','hue');h.style.aspectRatio=b.hoja?String(1/(b.ar||1.42)):'1';e.replaceChildren(h,...(b.hoja?[]:pie()));e.classList.toggle('hojap',!!b.hoja);h.carga=()=>im().then(i=>{if(!h.isConnected)return;if(b.hoja){const t=el('button','amp');t.setAttribute('aria-label','Ampliar la página');t.append(i);t.onclick=v=>amplia(i.src,v);h.replaceWith(t)}else h.replaceWith(i)},()=>{h.textContent='No he podido dibujar esta parte'});ojo.observe(h)}
      else{e.replaceChildren(await im());e.classList.toggle('adorno',!b.r)}e.tb=null;return}
    const T=tablero();T.pon(d?.pos||b.fen);const mk=[...(b.r?.col||[]),...(b.r?.marcas||[])];T.marca(mk);e.replaceChildren(T.el,...pie());e.tb={fen:d?.pos||b.fen,tur:b.tur,mk}}
  const ojo=new IntersectionObserver(E=>{for(const x of E)if(x.isIntersecting){ojo.unobserve(x.target);x.target.carga()}},{root:sc,rootMargin:'600px'});
  /* la siguiente: la jugada que sale de esta y va después en el texto, antes la partida que la variante */
  const sigue=n=>{let r=null;for(let i=n+1;i<G.N.length;i++)if(G.N[i].pad===n){if(G.sal[G.N[i].bl].may)return i;r??=i}return r};
  const nombre=n=>{const x=G.N[n],k=x.p-1;return `${(k>>1)+1}${k%2?'…':'.'}${x.san.replace(/[KQRBN]/g,c=>ESP[c])}`};
  /* ---- un solo tablero, siempre en el mismo sitio: lo mueven las jugadas del texto, las flechas y la mano ---- */
  const PT=tablero();$('.mesa-t').append(PT.el);let M=null; /* M: {n: jugada del libro, o null si es una posición; base:{fen,tur,mk}; P: jugadas tuyas a partir de ahí; va: jugada con la que sigue} */
  const pos0=f=>f.split(' ')[0],num=f=>{const q=f.split(' ');return q[5]+(q[1]==='w'?'.':'…')},esc=s=>s.replace(/[KQRBN]/g,c=>ESP[c]);
  const ply=(f,k)=>{const q=f.split(' ');q[1]=k%2?'b':'w';q[5]=(k>>1)+1;return q.join(' ')},fenN=n=>ply(G.N[n].fen,G.N[n].p);
  /* jugadas que el libro da en una posición; primero la de la partida */
  const delLibro=f=>{const k=pos0(f),o=[];G.N.forEach((x,n)=>{if(pos0(x.ant)===k&&!o.some(q=>q.san===x.san))o.push({...x,n})});return o.sort((a,b)=>(G.sal[b.bl].may?1:0)-(G.sal[a.bl].may?1:0))};
  const fenM=()=>M.P.length?M.P.at(-1).fen:M.n!=null?fenN(M.n):M.base.fen;
  const span=n=>n==null?null:txt.querySelector(`.j[data-n="${n}"]`);
  function marca(n){for(const s of txt.querySelectorAll('.j.on'))s.classList.remove('on');span(n)?.classList.add('on')}
  /* que la jugada quede a la vista, por debajo del tablero; si ya se ve, el texto no se toca */
  function aLaVista(s){if(!s)return;const r=s.getBoundingClientRect(),a=ancha.matches?60:mesa.getBoundingClientRect().bottom+14,z=sc.clientHeight-20;if(r.top>=a&&r.bottom<=z)return;sc.scrollBy({top:r.top-a-(z-a)*.12,behavior:quieta()?'auto':'smooth'})}
  function abreMesa(){if(!mesa.hidden)return;mesa.hidden=false;if(!ancha.matches){const h=mesa.offsetHeight;sc.style.paddingTop=h+'px';const d=h-8;sc.scrollTop+=d;mesa.hueco=d}}
  function cierraMesa(){if(mesa.hidden||ancha.matches)return false;const y=sc.scrollTop;sc.style.paddingTop='';sc.scrollTop=y-(mesa.hueco||0);mesa.hidden=true;M=null;PT.juega(null);marca();return true}
  function verM(q){const b=M.P.length,f=fenM(),x=b?M.P.at(-1):M.n!=null?G.N[M.n]:null,d=$('.dice');$('.cor').hidden=true;PT.pon(f,x,q);if(!x&&M.base.mk)PT.marca(M.base.mk);
    $('.mesa-p span').textContent=b?num(b>1?M.P.at(-2).fen:M.de)+esc(x.san):M.n!=null?nombre(M.n):'';$('.mesa .at').disabled=!b&&M.n==null;$('.mesa .ad').disabled=b>0||(M.n!=null?sigue(M.n)==null:M.va==null);d.hidden=!b;
    if(b){const l=b===1?delLibro(M.de)[0]:null;d.replaceChildren(l?'Tu jugada. En el libro: ':'Tu análisis. ');const v=el('button','ver',l?num(M.de)+esc(l.san):'Volver al libro');v.onclick=()=>l?va(l.n):(M.P=[],verM());d.append(v)}
    PT.juega({de:c=>{const f=fenM();if(M.n!=null||M.P.length||M.sabe)return legales(f,c);/* no se sabe a quién le toca: decide la primera pieza */for(const t of 'wb'){const q=`${pos0(f)} ${t} - - 0 1`,l=legales(q,c);if(l.length){M.base.fen=q;return l}}return []},mueve:pone});marca(b?null:M.n)}
  function va(n){M={n,base:M?.base,P:[],va:null};verM();abreMesa();aLaVista(span(n))}
  /* una posición suelta: un diagrama, o la de antes de la primera jugada de una línea */
  function desde(t,n){let f=t.fen,l=n!=null?G.N[n]:delLibro(f)[0],s=false;if(l){f=ply(n!=null?l.ant:`${pos0(f)} ${l.ant.split(' ').slice(1).join(' ')}`,l.p-1);s=true}else if(t.tur){f=`${pos0(f)} ${t.tur} - - 0 1`;s=true}M={n:null,base:{fen:f,mk:t.mk},P:[],va:n??l?.n??null,sabe:s};verM();abreMesa()}
  function pone(C,q){if(C.length>1){const c=$('.cor');c.replaceChildren(...C.map(m=>{const b=el('button','f-'+(m.ant.split(' ')[1]==='w'?'':'n')+/=(.)/.exec(m.san)[1]);b.setAttribute('aria-label','Coronar '+{Q:'dama',R:'torre',B:'alfil',N:'caballo'}[/=(.)/.exec(m.san)[1]]);b.onclick=()=>{c.hidden=true;pone([m])};return b}));c.hidden=false;PT.pon(fenM(),null,true);return}
    const m=C[0],a=fenM(),s=x=>x.san.replace(/[+#]/g,''),si=!M.P.length&&delLibro(a).find(x=>s(x)===s(m));if(si){M={n:si.n,base:M.base,P:[],va:null};verM(q);return aLaVista(span(si.n))}if(!M.P.length)M.de=a;M.P.push(m);verM(q)}
  $('.mesa .at').onclick=()=>{if(M.P.length){M.P.pop();return verM()}const x=G.N[M.n];x.pad!=null&&x.pad>=0?va(x.pad):desde({fen:x.ant},M.n)};
  $('.mesa .ad').onclick=()=>{const n=M.n!=null?sigue(M.n):M.va;if(n!=null)va(n)};$('.mesa .gi').onclick=()=>{PT.gira(!PT.girado);if(M)verM(true)};$('.mesa .cer').onclick=cierraMesa;
  /* en pantalla ancha el tablero está siempre, en la página de la derecha: empieza con el primer diagrama o con la primera jugada */
  const primero=()=>{if(M)return;const d=pos.find(e=>e.tb);if(d)return desde(d.tb);if(G.N.length)desde({fen:G.N[0].ant},0);else desde({fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR',tur:'w'})};
  txt.addEventListener('click',e=>{const s=e.target.closest('.j');if(s)return va(+s.dataset.n);const d=e.target.closest('.cua')&&e.target.closest('.dia');if(d?.tb)desde(d.tb)});txt.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const s=e.target.closest('.j');if(s){e.preventDefault();va(+s.dataset.n)}}});
  for(const b of v.querySelectorAll('.lec-m button'))b.onclick=()=>{const o=b.dataset.o==='1';if(o===orig)return;orig=o;for(const x of v.querySelectorAll('.lec-m button'))x.setAttribute('aria-pressed',x===b);cap.b.forEach((x,i)=>{if(x.k==='d'&&G)dibujo(pos[i],x,G.sal[i]?.d)})};
  /* una página que es foto, a pantalla completa: se arrastra para moverse */
  let lup=null;const quita=()=>{lup?.remove();lup=null};
  function amplia(src,e){quita();const r=e.currentTarget.getBoundingClientRect(),fx=e.clientX?(e.clientX-r.left)/r.width:.25,fy=e.clientY?(e.clientY-r.top)/r.height:0;lup=el('div','lupa');const c=el('div','lc'),i=el('img'),b=el('button','','Cerrar');i.src=src;i.alt='';b.onclick=quita;c.append(i);lup.append(c,b);v.append(lup);const pon=()=>{c.scrollLeft=i.offsetWidth*(fx<.5?.06:.48);c.scrollTop=i.offsetHeight*fy-c.clientHeight/3};i.complete&&i.naturalWidth?pon():i.onload=pon}
  /* el índice del libro, dentro de la hoja de la app */
  function indice(doc,c,ya){const mk=(t,k,x)=>{const e=doc.createElement(t);if(k)e.className=k;if(x!==undefined)e.textContent=x;return e},k=L.caps.indexOf(cap);let aq=null;
    c.replaceChildren(...L.ind.flatMap(i=>{const c=L.caps.find(c=>c.hs.includes(i.h));if(!c)return[];const b=mk('button','punt n'+Math.min(i.n,3));let z=c.ini;if(i.a)for(const b of c.b){if(b.id?.includes(i.a))break;z+=b.x?b.x.length:b.hoja?1500:500}b.append(mk('span','',i.t),mk('i'),mk('small','',L.pag(z)));if(c===L.caps[k]&&!aq){aq=b;b.classList.add('on')}b.onclick=()=>{ya();ve(c,i.a)};return[b]}));
    const n=mk('button','lin_','Cambiar el nombre');n.onclick=()=>{const f=mk('form','nom'),i=mk('input'),o=mk('button','','Guardar');i.value=L.titulo;i.setAttribute('aria-label','Nombre del libro');i.maxLength=90;f.append(i,o);f.onsubmit=e=>{e.preventDefault();const t=i.value.trim();if(t){L.titulo=t;$('.vol span').textContent=t;alNombre?.(t)}ya()};n.replaceWith(f);i.focus();i.select()};
    const q=mk('button','lin_ mal','Quitar este libro');let s=0;q.onclick=()=>{if(s){ya();return alQuitar?.()}s=1;q.textContent='Toca otra vez para quitarlo de este aparato'};c.append(n,q);return aq}
  /* ‹ y ›: una pantalla de texto, dejando la última línea a la vista; al acabar, el capítulo siguiente */
  function pasa(s){const a=ancha.matches||mesa.hidden?0:mesa.offsetHeight,h=sc.clientHeight-a-44,k=L.caps.indexOf(cap);if(s>0&&sc.scrollTop+sc.clientHeight>=sc.scrollHeight-4){if(L.caps[k+1])ve(L.caps[k+1]);return}if(s<0&&sc.scrollTop<4){if(L.caps[k-1]){ve(L.caps[k-1]);sc.scrollTop=sc.scrollHeight}return}sc.scrollBy({top:s*h,behavior:quieta()?'auto':'smooth'})}
  /* dónde va: bloque de arriba y lo que se ha pasado de él */
  const guarda=()=>{if(!cap||!alMover)return;const i=pos.findIndex(e=>e.offsetTop+e.offsetHeight>sc.scrollTop+8);if(i>=0)alMover({cap:L.caps.indexOf(cap),i,y:Math.round(sc.scrollTop-pos[i].offsetTop),pag:+pag||1,tit:cap.t})};let tg=0;
  function cuenta(){if(!cap)return;let n=cap.ini,i=0;const h=sc.clientHeight*.4;let a=0,z=pos.length;while(a<z){const m=(a+z)>>1;pos[m].getBoundingClientRect().top<h?a=m+1:z=m}for(;i<a-1;i++)n+=cap.b[i].x?.length||500;const t=String(L.pag(n));if(pag!==t){pag=t;alPasar?.()}}
  let pend=0;sc.addEventListener('scroll',()=>{if(!pend)pend=requestAnimationFrame(()=>{pend=0;cuenta();clearTimeout(tg);tg=setTimeout(guarda,400)})},{passive:true});
  function ve(c,a,y){cierraMesa();M=null;pinta(c);sc.scrollTop=0;if(y!=null){const e=pos[y[0]];if(e)sc.scrollTop=e.offsetTop+y[1]}else if(a){const i=c.b.findIndex(b=>b.id?.includes(a));if(i>2)sc.scrollTop=pos[i].offsetTop-20}cuenta();guarda()}
  if(ancha.matches)mesa.hidden=false;
  ve(L.caps[sitio?.cap]||L.caps[0],null,sitio?[sitio.i,sitio.y]:null);
  return {v,ve,atras(){if(lup)return quita(),true;return cierraMesa()},get pag(){return pag},get titulo(){return L.titulo},pasa,indice,cierra(){guarda();clearTimeout(tg);ojo.disconnect();v.remove()}}}
