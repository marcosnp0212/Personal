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
export function lector(raiz,L,{alSalir,alMover,alQuitar,alNombre,sitio}={}){
  const v=el('div','lec');v.innerHTML='<div class="lec-t"><div class="lec-c"><div class="lec-a"><button class="vol"></button><div class="lec-m" role="group" aria-label="Diagramas"><button data-o="0" aria-pressed="true">Texto</button><button data-o="1" aria-pressed="false">Original</button></div></div><div class="txt"></div></div></div><button class="ov" aria-label="Abrir el índice"></button><div class="pru" hidden><div class="pru-b"><div class="pru-t"></div><div class="pru-x"><p aria-live="polite"></p><div class="cor" hidden></div><div class="pru-p"><button class="at" aria-label="Deshacer"></button><button class="cer">Volver al libro</button><button class="gi" aria-label="Girar el tablero"></button></div></div></div></div><div class="velo"></div><div class="hoja" role="dialog" aria-label="Índice"></div>';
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
    const pie=()=>{const t=[b.num?`${b.num}.`:'',b.tur?(b.tur==='w'?'Juegan blancas.':'Juegan negras.'):'',b.dif?'★'.repeat(b.dif):'',b.pie||''].filter(Boolean).join(' ');return t?[el('p','pie',t)]:[]};
    if(!b.fen||orig||b.r?.fl/* lleva flechas: se enseña el dibujo del libro */){if(L.lento){/* hay que dibujar la página del PDF: solo cuando se va a ver */const h=el('div','hue');h.style.aspectRatio=b.hoja?String(1/(b.ar||1.42)):'1';e.replaceChildren(h,...(b.hoja?[]:pie()));e.classList.toggle('hojap',!!b.hoja);h.carga=()=>im().then(i=>{if(!h.isConnected)return;if(b.hoja){const t=el('button','amp');t.setAttribute('aria-label','Ampliar la página');t.append(i);t.onclick=v=>amplia(i.src,v);h.replaceWith(t)}else h.replaceWith(i)},()=>{h.textContent='No he podido dibujar esta parte'});ojo.observe(h)}
      else{e.replaceChildren(await im());e.classList.toggle('adorno',!b.r)}e.tb=null;return}
    const T=tablero(),p=paso();T.pon(d?.pos||b.fen);const mk=[...(b.r?.col||[]),...(b.r?.marcas||[])];T.marca(mk);e.replaceChildren(T.el,...pie(),p.el);e.tb={T,p,fen:d?.pos||b.fen,tur:b.tur,mk,n:d?.n??null,e,fijo:true};p.el.hidden=true;p.de(e.tb)}
  const ojo=new IntersectionObserver(E=>{for(const x of E)if(x.isIntersecting){ojo.unobserve(x.target);x.target.carga()}},{root:sc,rootMargin:'600px'});
  function paso(){const p=el('div','pas'),a=el('button'),s=el('span'),z=el('button');a.innerHTML=FLE(-1);z.innerHTML=FLE(1);a.setAttribute('aria-label','Jugada anterior');z.setAttribute('aria-label','Jugada siguiente');p.append(a,s,z);
    return {el:p,a,s,z,de(t){a.onclick=()=>{const n=G.N[t.cur]?.pad;n==null||n<0?vuelve(t):muestra(t,n)};z.onclick=()=>{const n=sigue(t.cur);if(n!=null)muestra(t,n)}}}}
  /* la siguiente: la jugada que sale de esta y va después en el texto, antes la partida que la variante */
  const sigue=n=>{let r=null;for(let i=n+1;i<G.N.length;i++)if(G.N[i].pad===n){if(G.sal[G.N[i].bl].may)return i;r??=i}return r};
  const nombre=n=>{const x=G.N[n],k=x.p-1;return `${(k>>1)+1}${k%2?'…':'.'}${x.san.replace(/[KQRBN]/g,c=>ESP[c])}`};
  function marca(n){for(const s of v.querySelectorAll('.j.on'))s.classList.remove('on');if(n!=null)v.querySelector(`.j[data-n="${n}"]`)?.classList.add('on')}
  function muestra(t,n){const x=G.N[n];t.cur=n;t.T.pon(x.fen,x);t.p.el.hidden=false;t.p.s.textContent=nombre(n);t.p.a.disabled=!t.fijo&&(x.pad==null||x.pad<0);t.p.z.disabled=sigue(n)==null;act=t;marca(n)}
  /* ---- probar jugadas: el tablero sube arriba, en grande, y el texto sigue debajo ---- */
  const pru=$('.pru'),PT=tablero();$('.pru-t').append(PT.el);let pr=null;
  $('.pru .at').innerHTML=FLE(-1);$('.pru .gi').innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v15M3.500 15.500L7 19l3.500-3.500M17 20V5M13.500 8.500L17 5l3.500 3.500"/></svg>';
  const pos0=f=>f.split(' ')[0],num=f=>{const q=f.split(' ');return q[5]+(q[1]==='w'?'.':'…')},esc=s=>s.replace(/[KQRBN]/g,c=>ESP[c]);
  /* jugadas que el libro da en una posición */
  const delLibro=f=>{const k=pos0(f),o=[];G.N.forEach((x,n)=>{if(pos0(x.ant)===k&&!o.some(q=>q.san===x.san))o.push({...x,n})});return o.sort((a,b)=>(G.sal[b.bl].may?1:0)-(G.sal[a.bl].may?1:0))};
  const ply=(f,k)=>{const q=f.split(' ');q[1]=k%2?'b':'w';q[5]=(k>>1)+1;return q.join(' ')};
  function prueba(t){const n=t.cur,x=n!=null?G.N[n]:null;let f=x?ply(x.fen,x.p):t.fen.split(' ')[0],lib=!x&&delLibro(f)[0];if(!x&&lib)f=ply(lib.ant,lib.p-1);else if(!x&&t.tur)f=`${f} ${t.tur} - - 0 1`;
    pr={P:[{f,j:x}],t,suelto:!x&&!lib&&!t.tur,y:sc.scrollTop};pru.hidden=false;v.classList.add('con');PT.gira(false);PT.juega({de:c=>{if(!pr.suelto)return legales(pr.P.at(-1).f,c);/* no se sabe a quién le toca: decide la primera pieza */const p=pr.P.at(-1).f.split(' ')[0];for(const b of 'wb'){const q=`${p} ${b} - - 0 1`,l=legales(q,c);if(l.length){pr.f0=q;return l}}return []},mueve:pone});verPru()}
  function pone(M,q){if(M.length>1){const c=$('.cor');c.replaceChildren(...M.map(m=>{const b=el('button','f-'+(m.ant.split(' ')[1]==='w'?'':'n')+/=(.)/.exec(m.san)[1]);b.setAttribute('aria-label','Coronar '+{Q:'dama',R:'torre',B:'alfil',N:'caballo'}[/=(.)/.exec(m.san)[1]]);b.onclick=()=>{c.hidden=true;pone([m])};return b}));c.hidden=false;PT.pon(pr.P.at(-1).f,pr.P.at(-1).j,true);return}
    const m=M[0];if(pr.suelto){pr.suelto=false;pr.P[0].f=pr.f0}const l=delLibro(pr.P.at(-1).f);pr.P.push({f:m.fen,j:m,l,si:l.find(x=>x.san.replace('+','')===m.san.replace('+',''))});verPru(q)}
  const t0=()=>pr.t.cur!=null?nombre(pr.t.cur):'';
  function verPru(q){const u=pr.P.at(-1),p=$('.pru-x p');$('.cor').hidden=true;PT.pon(u.f,u.j,q);$('.pru .at').disabled=pr.P.length<2;p.replaceChildren();
    const boton=(x,a)=>{const b=el('button','ver',num(a)+esc(x.san));b.onclick=()=>{const k=pr.P.length-1;pr.P.length=Math.max(1,k);const w=pr.P.at(-1);pr.P.push({f:ply(x.fen,x.p),j:x,l:delLibro(w.f),si:x});verPru()};return b};
    if(pr.P.length<2){p.append(t0()?t0()+'. ':'','Mueve una pieza para probar.');return}
    const a=pr.P.at(-2).f,n=num(a)+esc(u.j.san);if(u.si)p.append(el('b','',n),u.si.n===u.l[0].n?', como en el libro.':', que también sale en el libro.');else{p.append('Tu jugada: ',el('b','',n),'. ');if(u.l.length)p.append('En el libro: ',boton(u.l[0],a),'.')}}
  $('.pru .at').onclick=()=>{if(pr.P.length>1){pr.P.pop();verPru()}};$('.pru .gi').onclick=()=>PT.gira(!PT.girado);
  const dejaPru=()=>{if(!pr)return;const y=pr.y;pr=null;pru.hidden=true;v.classList.remove('con');PT.juega(null);sc.scrollTop=y};$('.pru .cer').onclick=dejaPru;
  function vuelve(t){t.cur=null;t.T.pon(t.fen);t.T.marca(t.mk);t.p.el.hidden=true;act=null;marca()}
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
  txt.addEventListener('click',e=>{const s=e.target.closest('.j');if(s){if(pr){dejaPru()}return toca(s)}const d=e.target.closest('.cua')&&e.target.closest('.dia');if(d){const t=mov?.e===d?mov:d.tb;if(t)prueba(t)}});txt.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const s=e.target.closest('.j');if(s){e.preventDefault();toca(s)}}});
  for(const b of v.querySelectorAll('.lec-m button'))b.onclick=()=>{const o=b.dataset.o==='1';if(o===orig)return;orig=o;for(const x of v.querySelectorAll('.lec-m button'))x.setAttribute('aria-pressed',x===b);act=null;marca();cap.b.forEach((x,i)=>{if(x.k==='d'&&G)dibujo(pos[i],x,G.sal[i]?.d)})};
  /* una página que es foto, a pantalla completa: se arrastra para moverse */
  let lup=null;const quita=()=>{lup?.remove();lup=null};
  function amplia(src,e){quita();const r=e.currentTarget.getBoundingClientRect(),fx=e.clientX?(e.clientX-r.left)/r.width:.25,fy=e.clientY?(e.clientY-r.top)/r.height:0;lup=el('div','lupa');const c=el('div','lc'),i=el('img'),b=el('button','','Cerrar');i.src=src;i.alt='';b.onclick=quita;c.append(i);lup.append(c,b);v.append(lup);const pon=()=>{c.scrollLeft=i.offsetWidth*(fx<.5?.06:.48);c.scrollTop=i.offsetHeight*fy-c.clientHeight/3};i.complete&&i.naturalWidth?pon():i.onload=pon}
  const cierra=()=>v.classList.remove('ind');$('.velo').onclick=cierra;
  ov.onclick=()=>{const k=L.caps.indexOf(cap);let aq=null;hoja.replaceChildren(el('h3','',L.titulo),...L.ind.flatMap(i=>{const c=L.caps.find(c=>c.hs.includes(i.h));if(!c)return[];const b=el('button','n'+Math.min(i.n,3));let z=c.ini;if(i.a)for(const b of c.b){if(b.id?.includes(i.a))break;z+=b.x?b.x.length:b.hoja?1500:500}b.append(el('span','',i.t),el('i'),el('em','',L.pag(z)));if(c===L.caps[k]&&!aq){aq=b;b.classList.add('aqui')}b.onclick=()=>{cierra();ve(c,i.a)};return[b]}));if(alNombre){const b=el('button','qui','Cambiar el nombre');b.onclick=()=>{const f=el('form','nom'),i=el('input'),o=el('button','','Guardar');i.value=L.titulo;i.setAttribute('aria-label','Nombre del libro');i.maxLength=90;f.append(i,o);f.onsubmit=e=>{e.preventDefault();const t=i.value.trim();if(t){L.titulo=t;$('.vol').textContent=t;alNombre(t)}cierra()};b.replaceWith(f);i.focus();i.select()};hoja.append(b)}if(alQuitar){const b=el('button','qui','Quitar este libro');let s=0;b.onclick=()=>{if(s)return alQuitar();s=1;b.textContent='Toca otra vez para quitarlo de este aparato'};hoja.append(b)}v.classList.add('ind');if(aq)hoja.scrollTop=aq.offsetTop-120};
  /* dónde va: bloque de arriba y lo que se ha pasado de él */
  const guarda=()=>{if(!cap||!alMover)return;const i=pos.findIndex(e=>e.offsetTop+e.offsetHeight>sc.scrollTop+8);if(i>=0)alMover({cap:L.caps.indexOf(cap),i,y:Math.round(sc.scrollTop-pos[i].offsetTop),pag:+ov.textContent||1,tit:cap.t})};let tg=0;
  function cuenta(){if(!cap)return;let n=cap.ini,i=0;const h=sc.clientHeight*.4;let a=0,z=pos.length;while(a<z){const m=(a+z)>>1;pos[m].getBoundingClientRect().top<h?a=m+1:z=m}for(;i<a-1;i++)n+=cap.b[i].x?.length||500;const t=String(L.pag(n));if(ov.textContent!==t)ov.textContent=t}
  let pend=0;sc.addEventListener('scroll',()=>{if(!pend)pend=requestAnimationFrame(()=>{pend=0;cuenta();clearTimeout(tg);tg=setTimeout(guarda,400)})},{passive:true});
  function ve(c,a,y){dejaPru();pinta(c);sc.scrollTop=0;if(y!=null){const e=pos[y[0]];if(e)sc.scrollTop=e.offsetTop+y[1]}else if(a){const i=c.b.findIndex(b=>b.id?.includes(a));if(i>2)sc.scrollTop=pos[i].offsetTop-20}cuenta();guarda()}
  ve(L.caps[sitio?.cap]||L.caps[0],null,sitio?[sitio.i,sitio.y]:null);
  return {v,ve,atras(){if(lup)return quita(),true;if(v.classList.contains('ind'))return cierra(),true;if(pr)return dejaPru(),true;return false},cierra(){guarda();clearTimeout(tg);ojo.disconnect();v.remove()}}}
