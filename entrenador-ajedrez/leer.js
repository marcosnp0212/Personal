/* Lector de libros: texto del libro con sus diagramas como tableros y las jugadas enlazadas. */
import {abre} from './epub.js';import {crea} from './enlaza.js';
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.textContent=h;return e};
const FLE=d=>`<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}"/></svg>`;
const ESP={K:'R',Q:'D',R:'T',B:'A',N:'C'};
const celda=s=>'abcdefgh'.indexOf(s[0])+(8-s[1])*8,sitio=(e,i)=>e.style.transform=`translate(${(i&7)*100}%,${(i>>3)*100}%)`;
/* ---- tablero ---- */
export function tablero(){
  const t=el('div','tab'),fi=el('i','fi'),c=el('div','cua'),co=el('i','co');for(let k=8;k;k--)fi.append(el('b','',k));for(const k of 'abcdefgh')co.append(el('b','',k));t.append(fi,c,co);t.setAttribute('role','img');
  const de=el('div','de'),a=el('div','a');de.hidden=a.hidden=true;let P=new Map();c.append(de);
  return {el:t,pon(fen,j){const N=new Map();let i=0;for(const x of fen.split(' ')[0]){if(x==='/')continue;if(+x)i+=+x;else N.set(i++,x)}
    const Q=new Map(),sobra=[];for(const [k,p] of P)if(N.get(k)===p.t)Q.set(k,p);else sobra.push([k,p]);
    const ini=j?celda(j.de):-1,fin=j?celda(j.a):-1;
    for(const [k,x] of N)if(!Q.has(k)){/* la pieza que llega es la que se fue, si la hay; primero la de la jugada */
      let s=sobra.findIndex(q=>q[1].t===x&&(q[0]===ini&&k===fin||q[0]===fin&&k===ini));if(s<0)s=sobra.findIndex(q=>q[1].t===x);
      if(s>=0){const [,p]=sobra.splice(s,1)[0];p.e.classList.add('mueve');sitio(p.e,k);Q.set(k,p)}
      else{const e=el('div','f f-'+(x<'a'?x:'n'+x.toUpperCase()));sitio(e,k);c.append(e);Q.set(k,{e,t:x})}}
    for(const [,p] of sobra)p.e.remove();P=Q;de.hidden=a.hidden=!j;if(j){sitio(de,ini);sitio(a,fin);c.append(a)}}}}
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
export function lector(raiz,L,{alSalir,sitioIni}={}){
  const v=el('div','lec');v.innerHTML='<div class="lec-t"><div class="lec-c"><div class="lec-a"><button class="vol"></button><div class="lec-m" role="group" aria-label="Diagramas"><button data-o="0" aria-pressed="true">Texto</button><button data-o="1" aria-pressed="false">Original</button></div></div><div class="txt"></div></div></div><button class="ov" aria-label="Abrir el índice"></button><div class="velo"></div><div class="hoja" role="dialog" aria-label="Índice"></div>';
  raiz.append(v);const $=s=>v.querySelector(s),sc=$('.lec-t'),txt=$('.txt'),ov=$('.ov'),hoja=$('.hoja');$('.vol').textContent=L.titulo;$('.vol').onclick=()=>alSalir?.();
  let cap=null,G=null,orig=false,act=null,mov=null,vez=0,pos=[]; /* act: tablero que se mueve; mov: el que se abrió bajo una jugada */
  const spans=()=>txt.querySelectorAll('.j');
  function trozos(b,M){const C=new Set([0,b.x.length]);for(const [a,z] of b.f||[])C.add(a),C.add(z);for(const [a,z] of M||[])C.add(a),C.add(z);const o=document.createDocumentFragment(),K=[...C].sort((a,b)=>a-b);let j=null,jz=-1;
    for(let i=0;i<K.length-1;i++){const a=K[i],z=K[i+1],s=b.x.slice(a,z);let n=document.createTextNode(s);for(const [p,q,k] of b.f||[])if(p<=a&&q>=z&&!(k==='b'&&b.neg)){const e=el(k);e.append(n);n=e}
      const m=M?.find(m=>m[0]===a);if(m){j=el('span','j');j.dataset.n=m[2];j.tabIndex=0;j.setAttribute('role','button');jz=m[1];o.append(j)}(a<jz?j:o).append(n);if(z>=jz)jz=-1}return o}
  function pinta(c){cap=c;act=mov=null;const f=document.createDocumentFragment();pos=[];
    c.b.forEach((b,i)=>{let e;if(b.k==='d'){e=el('div','dia');if(!b.r)e.style.minHeight='300px'}else{e=el(b.k==='h'?(b.n<3?'h2':b.n===3?'h3':'h4'):'p',b.cen&&b.k==='p'&&b.x.length<70&&c.b[i-1]?.k==='d'?'pie':b.li?'li':'');e.textContent=b.x}e.dataset.i=i;pos.push(e);f.append(e)});
    const k=L.caps.indexOf(c),s=L.caps[k+1];if(s){const q=el('button','sig');q.append(el('small','','Sigue'),el('b','',s.t||'Continuar'));q.onclick=()=>ve(s);f.append(q)}
    txt.replaceChildren(f);enlaza(c)}
  async function enlaza(c){const t=++vez;const r=await L.lee(c);if(t!==vez)return;G=r;
    const ancla=pos.find(e=>e.getBoundingClientRect().bottom>60),y=ancla?.getBoundingClientRect().top;
    c.b.forEach((b,i)=>{const s=r.sal[i],e=pos[i];if(b.k==='d')dibujo(e,b,s?.d);else if(s?.m?.length||b.f){e.replaceChildren(trozos(b,s?.m));if(s?.may&&b.k==='p')e.classList.add('may')}});
    if(ancla&&sc.scrollTop)sc.scrollTop+=ancla.getBoundingClientRect().top-y}
  async function dibujo(e,b,d){e.style.minHeight='';const im=async()=>{const i=el('img');i.src=await L.img(b.src);i.alt=b.alt||'Dibujo del libro';i.decoding='async';return i};
    if(!b.fen||orig){e.replaceChildren(await im());e.classList.toggle('adorno',!b.r);e.tb=null;return}
    const T=tablero(),p=paso();T.pon(d?.pos||b.fen);e.replaceChildren(T.el,p.el);e.tb={T,p,fen:d?.pos||b.fen,n:d?.n??null,e,fijo:true};p.el.hidden=true;p.de(e.tb)}
  function paso(){const p=el('div','pas'),a=el('button'),s=el('span'),z=el('button');a.innerHTML=FLE(-1);z.innerHTML=FLE(1);a.setAttribute('aria-label','Jugada anterior');z.setAttribute('aria-label','Jugada siguiente');p.append(a,s,z);
    return {el:p,a,s,z,de(t){a.onclick=()=>{const n=G.N[t.cur]?.pad;n==null||n<0?vuelve(t):muestra(t,n)};z.onclick=()=>{const n=sigue(t.cur);if(n!=null)muestra(t,n)}}}}
  /* la siguiente: la jugada que sale de esta y va después en el texto, antes la partida que la variante */
  const sigue=n=>{let r=null;for(let i=n+1;i<G.N.length;i++)if(G.N[i].pad===n){if(G.sal[G.N[i].bl].may)return i;r??=i}return r};
  const nombre=n=>{const x=G.N[n],k=x.p-1;return `${(k>>1)+1}${k%2?'…':'.'}${x.san.replace(/[KQRBN]/g,c=>ESP[c])}`};
  function marca(n){for(const s of v.querySelectorAll('.j.on'))s.classList.remove('on');if(n!=null)v.querySelector(`.j[data-n="${n}"]`)?.classList.add('on')}
  function muestra(t,n){const x=G.N[n];t.cur=n;t.T.pon(x.fen,x);t.p.el.hidden=false;t.p.s.textContent=nombre(n);t.p.a.disabled=!t.fijo&&(x.pad==null||x.pad<0);t.p.z.disabled=sigue(n)==null;act=t;marca(n)}
  function vuelve(t){t.cur=null;t.T.pon(t.fen);t.p.el.hidden=true;act=null;marca()}
  function toca(s){const n=+s.dataset.n,y=s.getBoundingClientRect().top;
    if(mov&&act===mov&&mov.cur===n){mov.e.remove();mov=act=null;marca();sc.scrollTop+=s.getBoundingClientRect().top-y;return}
    /* si se ve entero un diagrama del libro, se mueve ese; si no, se abre uno debajo del párrafo */
    let t=null;for(const e of txt.querySelectorAll('.dia'))if(e.tb?.fijo){const r=e.getBoundingClientRect();if(r.top>-20&&r.top+r.width<sc.clientHeight-10)t=e.tb}
    if(act&&act!==t&&act.fijo)vuelve(act);
    if(t){if(mov){mov.e.remove();mov=null}}
    else{const p=s.closest('[data-i]');if(!mov||mov.pa!==p){mov?.e.remove();const e=el('div','dia'),T=tablero(),q=paso();mov={T,p:q,e,pa:p};e.append(T.el,q.el);q.de(mov);p.after(e)}t=mov}
    muestra(t,n);sc.scrollTop+=s.getBoundingClientRect().top-y;
    /* que el tablero quede a la vista sin tapar la jugada */
    if(!t.fijo){const r=t.e.getBoundingClientRect(),f=r.bottom-(sc.clientHeight-74),h=Math.min(f,s.getBoundingClientRect().top-70);if(h>0)sc.scrollBy({top:h,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}}
  txt.addEventListener('click',e=>{const s=e.target.closest('.j');if(s)toca(s)});txt.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const s=e.target.closest('.j');if(s){e.preventDefault();toca(s)}}});
  for(const b of v.querySelectorAll('.lec-m button'))b.onclick=()=>{const o=b.dataset.o==='1';if(o===orig)return;orig=o;for(const x of v.querySelectorAll('.lec-m button'))x.setAttribute('aria-pressed',x===b);act=null;marca();cap.b.forEach((x,i)=>{if(x.k==='d'&&G)dibujo(pos[i],x,G.sal[i]?.d)})};
  const cierra=()=>v.classList.remove('ind');$('.velo').onclick=cierra;
  ov.onclick=()=>{const k=L.caps.indexOf(cap);let aq=null;hoja.replaceChildren(el('h3','',L.titulo),...L.ind.flatMap(i=>{const c=L.caps.find(c=>c.hs.includes(i.h));if(!c)return[];const b=el('button','n'+Math.min(i.n,3));b.append(el('span','',i.t),el('i'),el('em','',L.pag(c.ini)));if(c===L.caps[k]&&!aq){aq=b;b.classList.add('aqui')}b.onclick=()=>{cierra();ve(c,i.a)};return[b]}));v.classList.add('ind');if(aq)hoja.scrollTop=aq.offsetTop-120};
  function num(){if(!cap)return;let n=cap.ini,i=0;const h=sc.clientHeight*.4;let a=0,z=pos.length;while(a<z){const m=(a+z)>>1;pos[m].getBoundingClientRect().top<h?a=m+1:z=m}for(;i<a-1;i++)n+=cap.b[i].x?.length||500;const t=String(L.pag(n));if(ov.textContent!==t)ov.textContent=t}
  let pend=0;sc.addEventListener('scroll',()=>{if(!pend)pend=requestAnimationFrame(()=>{pend=0;num()})},{passive:true});
  function ve(c,a){pinta(c);sc.scrollTop=0;if(a){const i=c.b.findIndex(b=>b.id?.includes(a));if(i>2)sc.scrollTop=pos[i].offsetTop-20}num()}
  ve(sitioIni!=null?L.caps[sitioIni]:L.caps[0]);
  return {v,ve,cierra(){v.remove()}}}
