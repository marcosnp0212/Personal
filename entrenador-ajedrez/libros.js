/* Pantalla de Libros. Los libros se guardan solo en este aparato: no se suben a ningún sitio. */
import {limpia} from './titulo.js';
import {tablero} from './tablero-libro.js';import {importa,lector} from './leer.js';import {procesa,monta,abrePdf} from './pdf-libro.js';
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.textContent=h;return e};
const ANC=matchMedia('(min-width:900px)');
const COL=['#2f5d56','#8e4a37','#3a4a6d','#56624a','#3a322c','#b98a3c','#d8c6a0'],CLA=new Set(['#d8c6a0','#b98a3c']);
let bd;const db=()=>bd||=new Promise((ok,ko)=>{const r=indexedDB.open('ajedrez-libros',2);r.onupgradeneeded=()=>{for(const s of ['ficha','bin','obra','pag'])if(!r.result.objectStoreNames.contains(s))r.result.createObjectStore(s,{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>{bd=null;ko(r.error)}});
const op=async(t,m,f)=>{const d=await db();return new Promise((ok,ko)=>{const x=d.transaction(t,m),r=f(...[].concat(t).map(k=>x.objectStore(k)));x.oncomplete=()=>ok(r?.result);x.onerror=x.onabort=()=>ko(x.error)})};
export const fichas=()=>op('ficha','readonly',s=>s.getAll()),guarda=f=>op('ficha','readwrite',s=>{s.put(f)}),borra=id=>op(['ficha','bin','obra','pag'],'readwrite',(a,b,c,d)=>{a.delete(id);b.delete(id);c.delete(id);d.delete(suyas(id))});
const suyas=id=>IDBKeyRange.bound(id+':',id+':~');
const abiertos=new Map();
/* PDF: se lee entero una vez, por detrás. Cada página se guarda al terminarla, así que si se cierra la app sigue por donde iba */
const marcha=new Map(),oyen=new Set();const avisa=()=>{for(const f of oyen)f()};
function prepara(id){if(marcha.has(id))return marcha.get(id).fin;const m={h:0,n:0,para:new AbortController()};marcha.set(id,m);
  m.fin=(async()=>{const b=await op('bin','readonly',s=>s.get(id)),ya=await op('pag','readonly',s=>s.getAll(suyas(id))),hechas=new Map(ya.map(p=>[p.n,p.p]));m.h=hechas.size;
    const d=await procesa(b.b,{hechas,signal:m.para.signal,cada:(n,p,h,t)=>{m.h=h;m.n=t;avisa();return op('pag','readwrite',s=>{s.put({id:id+':'+n,n,p})})}});
    const r=monta(d);if(!r.caps.length)throw Error('No encuentro texto en este libro');const F=(await fichas()).find(x=>x.id===id);if(!F)return;
    let fen='';for(const c of r.caps)for(const x of c.b)if(!fen&&x.r?.ok&&x.r.seg>.5&&x.r.pos.replace(/[\d/]/g,'').length>6)fen=x.r.pos;
    const L=abrePdf(b.b,r,F),f={...F,fen,pags:L.pag(L.letras),autor:F.autor||(/^[\p{L} .,'’-]{5,60}$/u.test(d.autor)&&/ /.test(d.autor)?d.autor:'')};delete f.prep;L.cierra();
    await op(['ficha','obra','pag'],'readwrite',(a,o,p)=>{a.put(f);o.put({id,d});p.delete(suyas(id))})})().finally(()=>{marcha.delete(id);avisa()});return m.fin}
async function obra(id){if(!abiertos.has(id)){for(const [k,o] of abiertos){o.cierra();abiertos.delete(k)}const b=await op('bin','readonly',s=>s.get(id));if(!b)throw Error('No encuentro el archivo de este libro');const o=await op('obra','readonly',s=>s.get(id));abiertos.set(id,o?abrePdf(b.b,monta(o.d),(await fichas()).find(f=>f.id===id)):await importa(b.b))}return abiertos.get(id)}
export async function anade(f){
  if(f.size>2e8)throw Error('El archivo es demasiado grande');const buf=await f.arrayBuffer(),u=new Uint8Array(buf,0,4);
  const pdf=u[0]===0x25&&u[1]===0x50;if(!pdf&&(u[0]!==0x50||u[1]!==0x4b))throw Error('Este archivo no es un PDF ni un EPUB');
  const h=new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),id=[...h.slice(0,9)].map(x=>x.toString(16).padStart(2,'0')).join(''),F=await fichas();if(F.some(x=>x.id===id))return {ficha:F.find(x=>x.id===id),ya:true};
  const color=()=>{const us=new Set(F.map(x=>x.color));return COL.find(c=>!us.has(c))||COL[F.length%COL.length]};
  if(pdf){const fi={id,...limpia(f.name),color:color(),fen:'',pags:0,alta:Date.now(),leido:0,prep:1};await op(['ficha','bin'],'readwrite',(a,b)=>{a.put(fi);b.put({id,b:buf})});navigator.storage?.persist?.();return {ficha:fi,pdf:true}}
  const L=await importa(buf);if(!L.caps.length)throw Error('No encuentro texto en este libro');
  /* la posición de la portada: el primer diagrama bien leído con unas cuantas piezas */
  let fen='';let n=0;for(const c of L.caps){for(const b of c.b)if(b.k==='d'&&n<14){n++;const r=await L.dia(b.src);if(r?.ok&&r.seg>.5&&r.pos.replace(/[\d/]/g,'').length>6){fen=r.pos;n=99;break}}if(n>13)break}
  const de=limpia(f.name),fi={id,titulo:L.titulo||de.titulo,autor:L.autor||de.autor,color:color(),fen,pags:L.pag(L.letras),alta:Date.now(),leido:0};
  await op(['ficha','bin'],'readwrite',(a,b)=>{a.put(fi);b.put({id,b:buf})});for(const [k,o] of abiertos)o.cierra(),abiertos.delete(k);abiertos.set(id,L);navigator.storage?.persist?.();return {ficha:fi}}
/* las 5×4 casillas con más piezas */
function trozo(fen){if(!fen)return [];const T=[];for(const x of fen){if(x==='/')continue;if(+x)for(let i=0;i<+x;i++)T.push('');else T.push(x)}let m=-1,o;for(let y=0;y<5;y++)for(let x=0;x<4;x++){let n=0;for(let a=0;a<4;a++)for(let b=0;b<5;b++)if(T[(y+a)*8+x+b])n++;if(n>m){m=n;o=[y,x]}}const r=[];for(let a=0;a<4;a++)for(let b=0;b<5;b++){const p=T[(o[0]+a)*8+o[1]+b];if(p)r.push([a,b,p])}return r}
const INI='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'; // mientras no se sabe qué posición trae el libro
function tapa(f,al){const b=el('button','tapa'+(CLA.has(f.color)?' cl':''));b.style.backgroundColor=f.color;b.append(el('b','',f.titulo));if(f.titulo.length>34)b.classList.add('lar');const P=trozo(f.fen||INI);if(P.length){const s=el('span');for(const [y,x,p] of P){const i=el('i','f-'+(p<'a'?p:'n'+p.toUpperCase()));i.style.cssText=`left:${x*20}%;top:${y*25}%`;s.append(i)}b.append(s)}b.setAttribute('aria-label','Abrir '+f.titulo);b.onclick=al;return b}
/* el índice que se guarda con la ficha: título, capítulo, sitio dentro de él, página y nivel */
const resu=L=>L.ind.flatMap(i=>{const k=L.caps.findIndex(c=>c.hs.includes(i.h));if(k<0)return [];const c=L.caps[k];let z=c.ini,n=0;if(i.a){for(const b of c.b){if(b.id?.includes(i.a))break;z+=b.x?b.x.length:b.hoja?1500:500;n++}if(n===c.b.length)n=0}return [[i.t,k,n,L.pag(z),Math.min(i.n,3)]]});
const hace=t=>{const d=Math.round((new Date().setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/864e5);return d<=0?'Hoy':d===1?'Ayer':`Hace ${d} días`};
/* raiz: dónde se pinta; cursos: [{titulo,color,fen,detalle,abre}] los pone la app */
export function pantalla(raiz,{cursos=()=>[],alPasar}={}){
  const v=el('div','lec bib');v.innerHTML='<div class="lec-t"><div class="lec-c"><div class="cab"><h1>Libros</h1><button class="mas" aria-label="Añadir un libro"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button></div><div class="cue"></div></div></div><div class="aviso" role="status"></div><input type="file" accept=".epub,.pdf,application/epub+zip,application/pdf" hidden>';raiz.append(v);
  const $=s=>v.querySelector(s),inp=$('input'),av=$('.aviso');let ta=0,lec=null,F=[];
  const di=(t,ms=4500)=>{av.textContent=t;av.classList.add('si');clearTimeout(ta);if(ms)ta=setTimeout(()=>av.classList.remove('si'),ms)};
  $('.mas').onclick=()=>inp.click();
  inp.onchange=async()=>{const f=inp.files[0];inp.value='';if(!f)return;di('Abriendo el libro…',0);try{const r=await anade(f);if(r.pdf){di('Preparando el libro. Tarda unos minutos y solo se hace una vez.',7000);sigue(r.ficha)}else di(r.ya?'Ya tenías este libro.':`Añadido: «${r.ficha.titulo}».`);pinta()}catch(e){di(e?.name==='QuotaExceededError'?'No queda sitio en el aparato para este libro.':e.message||'No he podido abrir este archivo')}};
  /* avance de los PDF que se están preparando: solo cambia el texto de debajo de la tapa */
  const dice=id=>{const m=marcha.get(id);return m?.n?`Preparando: ${Math.round(m.h/m.n*100)} %`:'Preparando…'};
  const oye=()=>{for(const s of v.querySelectorAll('small[data-p]'))if(marcha.has(s.dataset.p))s.textContent=dice(s.dataset.p)};oyen.add(oye);
  const sigue=f=>prepara(f.id).then(()=>{di(`«${f.titulo}» ya se puede leer.`);if(!lec)pinta()},e=>{if(e.message==='parado'||e.message==='cerrado')return;di(e.message);guarda({...f,mal:e.message}).then(pinta)});
  async function lee(f){if(lec)return;if(f.prep){if(f.mal)return di(f.mal);const m=marcha.get(f.id);di(m?.n?`En preparación: ${m.h} de ${m.n} páginas.`:'En preparación.');if(!m)sigue(f);return}let L;try{const t=setTimeout(()=>di('Abriendo…',0),250);L=await obra(f.id).finally(()=>clearTimeout(t));av.classList.remove('si')}catch(e){return di(e.message)}
    f.ind=resu(L);let ult=f;lec=lector(raiz,L,{sitio:f.sitio,alPasar,alMover:s=>{ult={...ult,sitio:s,leido:Date.now()};Object.assign(f,ult);guarda(ult).catch(()=>{})},alSalir:()=>{lec.cierra();lec=null;v.hidden=false;pinta()},alNombre:t=>{f.titulo=ult.titulo=t;guarda({...ult,titulo:t})},alQuitar:async()=>{marcha.get(f.id)?.para.abort();lec.cierra();lec=null;v.hidden=false;abiertos.get(f.id)?.cierra();abiertos.delete(f.id);await borra(f.id);pinta();di(`«${f.titulo}» ya no está en este aparato.`)}});v.hidden=true;alPasar?.()}
  const sec=(t,n)=>{const s=el('div','sec');s.append(el('h2','',t),el('span','',n));return s};
  async function pinta(){alPasar?.();F=await fichas();F.sort((a,b)=>(b.leido||b.alta)-(a.leido||a.alta));const o=[],l=F.find(f=>f.leido);
    if(l){const d=el('div','ley'),x=el('div'),s=l.sitio||{},b=el('div','bar'),i=el('i'),q=el('button','seg','Seguir');i.style.width=Math.max(2,s.pag/l.pags*100)+'%';b.append(i);q.onclick=()=>lee(l);x.append(el('h3','',s.tit||l.titulo),el('small','',l.autor),b,el('small','',`Página ${s.pag||1} de ${l.pags}`),q);d.append(tapa(l,()=>lee(l)),x);const iz=[sec('Leyendo',hace(l.leido)),d];
      if(ANC.matches){const I=l.ind;if(!I){if(!l.prep)obra(l.id).then(L=>{l.ind=resu(L);return guarda(l)}).then(()=>{if(!lec)pinta()}).catch(()=>{})}else if(I.length){let k=-1;I.forEach((x,i)=>{if(x[1]<(s.cap||0)||x[1]===(s.cap||0)&&x[2]<=(s.i||0))k=i});
        const n=el('div','ind');for(const [i,x] of I.entries()){const b=el('button','n'+x[4]+(i===k?' on':''));b.append(el('span','',x[0]),el('small','',x[3]));b.onclick=()=>lee({...l,sitio:{cap:x[1],i:x[2],y:0,z:0,pag:x[3],tit:x[0]}});n.append(b)}iz.push(sec('Índice',''),n);requestAnimationFrame(()=>{if(k>0)n.scrollTop=n.children[k].offsetTop-n.offsetTop})}}
      const q2=el('div','izq');q2.append(...iz);o.push(q2)}
    const fila=(X,g)=>{const d=el('div','fila');for(const f of X)d.append(g(f));return d};
    const CU=cursos(),ap=()=>{const g=el('div','aps');for(const c of CU){const b=el('button','ap'),T=tablero(),i=el('i','bar'),q=el('i');T.gira(!!c.negras);T.pon(c.fen);q.style.width=Math.round(c.avance*100)+'%';i.append(q);b.append(T.el.querySelector('.cua'),el('b','',c.titulo),i,el('small','',c.detalle||''));b.onclick=c.abre;g.append(b)}return [sec('Mis aperturas',''),g]};
    if(CU.length&&!ANC.matches)o.push(sec('Mis cursos',CU.length),fila(CU,c=>{const d=el('div');d.append(tapa(c,c.abre),el('small','',c.detalle||''));return d}));
    o.push(sec('Mi biblioteca',F.length||''));
    if(F.length)o.push(fila(F,f=>{const d=el('div');d.append(tapa(f,()=>lee(f)),f.prep?(s=>{s.dataset.p=f.id;return s})(el('small','',f.mal?'No se pudo leer':dice(f.id))):el('small','',f.sitio?`Página ${f.sitio.pag} de ${f.pags}`:'Sin empezar'));return d}));
    else{const p=el('p','vac','Libros en PDF o EPUB. Se guardan solo en este dispositivo. ');const b=el('button','','Añadir el primero');b.onclick=()=>inp.click();p.append(b);o.push(p)}
    if(ANC.matches){const d=el('div','dch');d.append(...o.splice(l?1:0),...(CU.length?ap():[]));o.push(d)}$('.cue').classList.toggle('dos2',ANC.matches&&!!l);$('.cue').replaceChildren(...o);for(const f of F)if(f.prep&&!f.mal&&!marcha.has(f.id))sigue(f)}
  const otra=()=>{if(!lec)pinta()};ANC.addEventListener('change',otra);const listo=pinta();return {v,listo,pinta,get lector(){return lec},get leyendo(){return !!lec},lee:id=>lee(F.find(f=>f.id===id)),async abre(id){if(lec){lec.cierra();lec=null;v.hidden=false;await pinta()}const f=F.find(f=>f.id===id);if(f)return lee(f)},atras(){if(!lec)return false;if(lec.atras())return true;lec.cierra();lec=null;v.hidden=false;pinta();return true},cierra(){ANC.removeEventListener('change',otra);oyen.delete(oye);lec?.cierra();v.remove()}}}
