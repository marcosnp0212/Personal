/* Pantalla de Libros. Los libros se guardan solo en este aparato: no se suben a ningún sitio. */
import {importa,lector} from './leer.js';
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.textContent=h;return e};
const COL=['#2f5d56','#8e4a37','#3a4a6d','#56624a','#3a322c','#b98a3c','#d8c6a0'],CLA=new Set(['#d8c6a0','#b98a3c']);
let bd;const db=()=>bd||=new Promise((ok,ko)=>{const r=indexedDB.open('ajedrez-libros',1);r.onupgradeneeded=()=>{r.result.createObjectStore('ficha',{keyPath:'id'});r.result.createObjectStore('bin',{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>{bd=null;ko(r.error)}});
const op=async(t,m,f)=>{const d=await db();return new Promise((ok,ko)=>{const x=d.transaction(t,m),r=f(...[].concat(t).map(k=>x.objectStore(k)));x.oncomplete=()=>ok(r?.result);x.onerror=x.onabort=()=>ko(x.error)})};
export const fichas=()=>op('ficha','readonly',s=>s.getAll()),guarda=f=>op('ficha','readwrite',s=>{s.put(f)}),borra=id=>op(['ficha','bin'],'readwrite',(a,b)=>{a.delete(id);b.delete(id)});
const abiertos=new Map();
async function obra(id){if(!abiertos.has(id)){for(const [k,o] of abiertos){o.cierra();abiertos.delete(k)}const b=await op('bin','readonly',s=>s.get(id));if(!b)throw Error('No encuentro el archivo de este libro');abiertos.set(id,await importa(b.b))}return abiertos.get(id)}
export async function anade(f){
  if(f.size>8e7)throw Error('El archivo es demasiado grande');const buf=await f.arrayBuffer(),u=new Uint8Array(buf,0,4);
  if(u[0]===0x25&&u[1]===0x50)throw Error('Los PDF todavía no se pueden abrir. De momento, solo EPUB.');if(u[0]!==0x50||u[1]!==0x4b)throw Error('Este archivo no es un EPUB');
  const h=new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),id=[...h.slice(0,9)].map(x=>x.toString(16).padStart(2,'0')).join(''),F=await fichas();if(F.some(x=>x.id===id))return {ficha:F.find(x=>x.id===id),ya:true};
  const L=await importa(buf);if(!L.caps.length)throw Error('No encuentro texto en este libro');
  /* la posición de la portada: el primer diagrama bien leído con unas cuantas piezas */
  let fen='';let n=0;for(const c of L.caps){for(const b of c.b)if(b.k==='d'&&n<14){n++;const r=await L.dia(b.src);if(r?.ok&&r.seg>.5&&r.pos.replace(/[\d/]/g,'').length>6){fen=r.pos;n=99;break}}if(n>13)break}
  const us=new Set(F.map(x=>x.color)),fi={id,titulo:L.titulo||f.name.replace(/\.\w+$/,''),autor:L.autor,color:COL.find(c=>!us.has(c))||COL[F.length%COL.length],fen,pags:L.pag(L.letras),alta:Date.now(),leido:0};
  await op(['ficha','bin'],'readwrite',(a,b)=>{a.put(fi);b.put({id,b:buf})});for(const [k,o] of abiertos)o.cierra(),abiertos.delete(k);abiertos.set(id,L);navigator.storage?.persist?.();return {ficha:fi}}
/* las 5×4 casillas con más piezas */
function trozo(fen){if(!fen)return [];const T=[];for(const x of fen){if(x==='/')continue;if(+x)for(let i=0;i<+x;i++)T.push('');else T.push(x)}let m=-1,o;for(let y=0;y<5;y++)for(let x=0;x<4;x++){let n=0;for(let a=0;a<4;a++)for(let b=0;b<5;b++)if(T[(y+a)*8+x+b])n++;if(n>m){m=n;o=[y,x]}}const r=[];for(let a=0;a<4;a++)for(let b=0;b<5;b++){const p=T[(o[0]+a)*8+o[1]+b];if(p)r.push([a,b,p])}return r}
function tapa(f,al){const b=el('button','tapa'+(CLA.has(f.color)?' cl':''));b.style.backgroundColor=f.color;b.append(el('b','',f.titulo));const P=trozo(f.fen);if(P.length){const s=el('span');for(const [y,x,p] of P){const i=el('i','f-'+(p<'a'?p:'n'+p.toUpperCase()));i.style.cssText=`left:${x*20}%;top:${y*25}%`;s.append(i)}b.append(s)}b.setAttribute('aria-label','Abrir '+f.titulo);b.onclick=al;return b}
const hace=t=>{const d=Math.round((new Date().setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/864e5);return d<=0?'Hoy':d===1?'Ayer':`Hace ${d} días`};
/* raiz: dónde se pinta; cursos: [{titulo,color,fen,detalle,abre}] los pone la app */
export function pantalla(raiz,{cursos=[],alSalir,indice}={}){
  const v=el('div','lec bib');v.innerHTML='<div class="lec-t"><div class="lec-c"><div class="cab"><h1>Libros</h1><button class="mas" aria-label="Añadir un libro"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button></div><div class="cue"></div></div></div><button class="ov">Libros</button><div class="aviso" role="status"></div><input type="file" accept=".epub,application/epub+zip" hidden>';raiz.append(v);
  const $=s=>v.querySelector(s),inp=$('input'),av=$('.aviso');let ta=0,lec=null,F=[];
  const di=(t,ms=4500)=>{av.textContent=t;av.classList.add('si');clearTimeout(ta);if(ms)ta=setTimeout(()=>av.classList.remove('si'),ms)};
  $('.mas').onclick=()=>inp.click();$('.ov').onclick=()=>indice?indice():alSalir?.();
  inp.onchange=async()=>{const f=inp.files[0];inp.value='';if(!f)return;di('Abriendo el libro…',0);try{const r=await anade(f);di(r.ya?'Ya tenías este libro.':`«${r.ficha.titulo}» ya está en tu biblioteca.`);pinta()}catch(e){di(e?.name==='QuotaExceededError'?'No queda sitio en el aparato para este libro.':e.message||'No he podido abrir este archivo')}};
  async function lee(f){if(lec)return;let L;try{const t=setTimeout(()=>di('Abriendo…',0),250);L=await obra(f.id).finally(()=>clearTimeout(t));av.classList.remove('si')}catch(e){return di(e.message)}
    let ult=f;lec=lector(raiz,L,{sitio:f.sitio,alMover:s=>{ult={...ult,sitio:s,leido:Date.now()};Object.assign(f,ult);guarda(ult).catch(()=>{})},alSalir:()=>{lec.cierra();lec=null;v.hidden=false;pinta()},alQuitar:async()=>{lec.cierra();lec=null;v.hidden=false;abiertos.get(f.id)?.cierra();abiertos.delete(f.id);await borra(f.id);pinta();di(`«${f.titulo}» ya no está en este aparato.`)}});v.hidden=true}
  const sec=(t,n)=>{const s=el('div','sec');s.append(el('h2','',t),el('span','',n));return s};
  async function pinta(){F=await fichas();F.sort((a,b)=>(b.leido||b.alta)-(a.leido||a.alta));const o=[],l=F.find(f=>f.leido);
    if(l){const d=el('div','ley'),x=el('div'),s=l.sitio||{},b=el('div','bar'),i=el('i'),q=el('button','seg','Seguir');i.style.width=Math.max(2,s.pag/l.pags*100)+'%';b.append(i);q.onclick=()=>lee(l);x.append(el('h3','',s.tit||l.titulo),el('small','',l.autor),b,el('small','',`Página ${s.pag||1} de ${l.pags}`),q);d.append(tapa(l,()=>lee(l)),x);o.push(sec('Leyendo',hace(l.leido)),d)}
    const fila=(X,g)=>{const d=el('div','fila');for(const f of X)d.append(g(f));return d};
    if(cursos.length)o.push(sec('Mis cursos',cursos.length),fila(cursos,c=>{const d=el('div');d.append(tapa(c,c.abre),el('small','',c.detalle||''));return d}));
    o.push(sec('Mi biblioteca',F.length||''));
    if(F.length)o.push(fila(F,f=>{const d=el('div');d.append(tapa(f,()=>lee(f)),el('small','',f.sitio?`Página ${f.sitio.pag} de ${f.pags}`:'Sin empezar'));return d}));
    else{const p=el('p','vac','Aquí van tus libros en EPUB. Se guardan solo en este aparato. ');const b=el('button','','Añadir el primero');b.onclick=()=>inp.click();p.append(b);o.push(p)}
    $('.cue').replaceChildren(...o)}
  const listo=pinta();return {v,listo,pinta,lee:id=>lee(F.find(f=>f.id===id)),atras(){if(!lec)return false;if(lec.atras())return true;lec.cierra();lec=null;v.hidden=false;pinta();return true},cierra(){lec?.cierra();v.remove()}}}
