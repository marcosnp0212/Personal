/* Un PDF convertido en libro: reparte las páginas entre varios trabajadores y luego monta párrafos, títulos y capítulos. */
import {crea} from './enlaza.js';
function obrero(){const w=new Worker(new URL('pdf-obra.js',import.meta.url),{type:'module'}),E=new Map();let id=0,ya;const listo=new Promise((ok,ko)=>{ya=ok;w.onerror=e=>{const x=Error(e.message||'No se pudo leer el PDF');ko(x);for(const [,k] of E.values())k(x);E.clear()}});listo.catch(()=>{});
  w.onmessage=({data:m})=>{if(m.listo)return ya();const e=E.get(m.id);E.delete(m.id);m.e?e[1](Error(m.e)):e[0](m.r)};
  return {async pide(q,d={},tr=[]){await listo;return new Promise((ok,ko)=>{E.set(++id,[ok,ko]);w.postMessage({id,q,...d},tr)})},fin(){w.terminate();for(const [,k] of E.values())k(Error('cerrado'));E.clear()}}}
/* lee todas las páginas. hechas: las que ya estuvieran de otra vez; cada(p,n,hechas) avisa; señal para parar */
export async function procesa(buf,{hechas=new Map(),cada,signal}={}){
  const N=Math.max(1,Math.min(3,(navigator.hardwareConcurrency||4)>>1)),W=[obrero()];
  try{const dat=await W[0].pide('abre',{buf:buf.slice(0)});const cola=[];for(let n=1;n<=dat.n;n++)if(!hechas.has(n))cola.push(n);
    for(let i=1;i<N&&cola.length>6;i++)W.push(obrero());
    await Promise.all(W.map(async(w,i)=>{if(i)await w.pide('abre',{buf:buf.slice(0)});while(cola.length){if(signal?.aborted)throw Error('parado');const n=cola.shift();let p;try{p=await w.pide('pagina',{n})}catch(e){if(signal?.aborted)throw e;p={b:[],num:null,foto:true,mal:String(e.message)}}hechas.set(n,p);await cada?.(n,p,hechas.size,dat.n)}}));
    return {...dat,pags:Array.from({length:dat.n},(_,i)=>hechas.get(i+1))}}
  finally{for(const w of W)w.fin()}}
/* ¿es texto de verdad o manchas que el PDF tomó por letras? */
const texto=x=>{const l=(x.match(/[\p{L}\d]/gu)||[]).length,s=x.replace(/\s/g,'').length;return s>0&&l/s>.55&&!/�.*�/.test(x)&&(/[aeiouáéíóú]/i.test(x)||/\d/.test(x))&&!/^\p{L}{1,2}$/u.test(x.trim())},PAL=/(?=\p{L}*[aeiouáéíóú])\p{L}{4}/iu;
const JU=/(?<!\p{L})(?:\d{1,3}\s?\.|…|\.{3})\s?(?:[RDTACKQBN]?[a-h]?x?[a-h][1-8]|0-0)/u,FIN=/[.!?:;]["»”)]?$/;
/* en un libro todas las damas están dibujadas igual: la que no cuadra con las de su color se corrige */
function damas(P){const D=[];for(const p of P)for(const b of p?.b||[])if(b.k==='d'&&b.r?.dm)for(const [q,v] of b.r.dm)if(v!=null){const s=b.r.pos.replace(/\//g,'').replace(/\d/g,d=>'.'.repeat(d));if(/q/i.test(s[q]))D.push({b,q,v,w:s[q]==='Q'})}
  const med=a=>a.sort((x,y)=>x-y)[a.length>>1],de=w=>{const a=D.filter(d=>d.w===w).map(d=>d.v),m=med(a);return [m,med(a.map(x=>Math.abs(x-m)))+.004,a.length]};if(D.filter(d=>d.w).length<8||D.filter(d=>!d.w).length<8)return;
  const [b,sb]=de(true),[n,sn]=de(false);if((b-n)/(sb+sn)<1.8)return;const t=(b*sn+n*sb)/(sb+sn);
  for(const d of D){const k=(d.v-t)/(b-n);if(d.w?k<-.5:k>.05){const a=[...d.b.r.pos.replace(/\//g,'').replace(/\d/g,x=>'.'.repeat(x))];a[d.q]=d.w?'q':'Q';let s='';for(let i=0;i<64;i+=8)s+=(i?'/':'')+a.slice(i,i+8).join('').replace(/\.+/g,x=>x.length);d.b.r.pos=s}}}
/* títulos: sin letras sueltas, sin jugadas sueltas ni basura del escaneo */
const lim=t=>t.normalize('NFKC').replace(/^[.,;:·\s]+/,'').replace(/(?<!\p{L})(?:\p{L} ){2,}\p{L}+/gu,x=>x.replace(/ /g,'')).replace(/\b(Fi|alfi) (nal(?:es)?|l(?:es)?)\b/gi,'$1$2').replace(/(?<=\b1 ?)OO\b/,'00').replace(/\b1 00\b/,'100').replace(/\s+(?:superfloat\b.*|c7r)$/i,'').replace(/[\s:]+$/,'').trim();
const malo=(t,n)=>/\uFFFD/.test(t)||/^\d+ ?\.{1,3} ?(?:[a-h]x?[a-h]?\d|0-0|\p{Lu}\p{L}*[a-h]?[xg]?[a-h]?\d)\S*$/u.test(t)||(t.match(/\p{L}/gu)||[]).length<3||n>0&&(/\s(?:para|de|del|la|el|los|las|con|en|por|que|y|a|un|una)$/i.test(t)||t.length>70);
/* capítulos que faltan (1, 2, 4…): su primera página es una foto; el nombre se saca del sumario */
function faltan(ind,P,dif){const T=P.slice(0,16).map(p=>p?.b.map(b=>b.x||'').join(' ¶ ')||'').join(' ¶ ').normalize('NFKC'),nu=i=>i.n===0?+(/^(\d{1,2})[. ]/.exec(i.t)||[])[1]||0:0,K=ind.filter(nu),N=[];
  for(let i=1;i<K.length;i++){const a=nu(K[i-1]),b=nu(K[i]);if(b-a<2||b-a>5)continue;let d=K[i-1].p;for(let n=a+1;n<b;n++){const re=new RegExp(`(?<![\\d.])${[...String(n)].map(c=>c==='0'?'[0O]':c==='1'?'[1l]':c).join(' ?')}\\.?[ ¶]+(\\p{Lu}[\\p{L} ,()]{5,60}?)(?=[ ]?[.¶]|$)`,'gu');let m=null;for(const q of T.matchAll(re))if(!/^\p{Lu}{4}/u.test(q[1])){m=q;break}if(!m)continue;
      const F=[];for(let p=d+1;p<K[i].p;p++)if(P[p-1]?.foto)F.push(p);if(!F.length)break;const z=T.slice(Math.max(0,m.index-30),m.index+m[0].length+90),p=F.find(p=>new RegExp(`(?<!\\d)${[...String(p-dif)].join(' ?')}(?!\\d)`).test(z))||(b-a===2?F[0]:0);if(p){N.push({t:n+'. '+m[1].trim(),n:0,p});d=p}}}
  return N}
/* páginas → {caps, ind, corte, num}: capítulos de bloques como los de un EPUB */
export function monta(d){
  const B=[],P=d.pags,cab=new Map();damas(P);
  /* «B» es blancas en español; si en el libro también sale «W», es inglés y son negras */
  const ing=P.some(p=>p?.b.some(b=>b.turno==='W'));
  {const D=P.flatMap(p=>p?.b.filter(b=>b.k==='d')||[]),n=D.filter(b=>b.turno).length,q=D.filter(b=>b.turno==='B').length;if(n<D.length*.3||q<n*.15||q>n*.85)for(const b of D)delete b.turno}
  /* páginas de ejercicios: si falta el número de alguno, se saca del orden */
  const pe=P.map(p=>{const D=p?.b.filter(b=>b.k==='d')||[];return D.length>3&&p.b.filter(b=>b.k==='p'&&b.x.length>60).length<2?D:null}),base=pe.map(D=>{if(!D)return 0;const v=new Map();D.forEach((b,i)=>{if(b.num>i&&b.num<400)v.set(b.num-i,(v.get(b.num-i)||0)+1)});const o=[...v].sort((a,b)=>b[1]-a[1]||((a[0]-1)%D.length?1:0)-((b[0]-1)%D.length?1:0))[0];return o&&(o[1]>1||(o[0]-1)%D.length===0)?o[0]:0});
  for(let i=pe.length-2;i>=0;i--)if(pe[i]&&!base[i]&&base[i+1]>pe[i].length)base[i]=base[i+1]-pe[i].length;for(let i=1;i<pe.length;i++)if(pe[i]&&!base[i]&&base[i-1])base[i]=base[i-1]+pe[i-1].length;
  pe.forEach((D,i)=>{if(base[i])D.forEach((b,j)=>b.num=base[i]+j)});
  /* cabeceras que se repiten y se colaron */
  for(const p of P){const b=p?.b?.[0];if(b?.k==='p'&&b.n===1&&b.x.length<60)cab.set(b.x,(cab.get(b.x)||0)+1)}
  P.forEach((p,i)=>{const n=i+1;if(!p||p.foto){if(!p||p.b.length||p.foto)B.push({k:'d',src:String(n),hoja:1,pg:n,ar:+p?.im||1.42});return}
    for(const b of p.b){if(b.x)b.x=b.x.replace(/\s*\uFFFD+\d*/g,'').replace(/(?<=(?<!\p{L})(?:un|una|el|la|su|doble|dan|dar|dando|otro|otra|este|esta|ese|esa|cada|primera|última|mejor|buena|mala|única))(?=(?:jaques?|jugadas?|juego|jugador)(?!\p{L}))/giu,' ').replace(/(?<!\p{L})(dos|tres|las|los)(?=(?:piezas|torres|jugadas|peones|jaques)(?!\p{L}))/giu,'$1 ');if(b.k==='p'&&b.n===1&&cab.get(b.x)>3&&b===p.b[0])continue;
      if(b.k==='d'){const o={k:'d',src:b.src,r:b.r,pg:n};if(b.r?.ok&&b.r.seg>.25)o.fen=b.r.pos;if(b.r&&!b.r.ok&&b.r.seg>.5&&b.r.pos.replace(/[\d/]/g,'').length>1)o.fen=b.r.pos,o.par=1;if(b.num)o.num=b.num;if(b.dif)o.dif=b.dif;if(b.pie)o.pie=b.pie;if(b.turno)o.tur=b.turno==='W'||b.turno==='B'&&!ing?'w':'b';B.push(o);continue}
      if(!texto(b.x))continue;b.x=b.x.replace(/^(\d) (\d)(?=\s?\.)/,'$1$2').replace(/^(\d)O(?=\s?\.)/,'$10').replace(/^l\./,'1.').replace(/^(Secci[oó]n \d) \./,'$1.');
      const juego=JU.test(b.x),corto=b.x.length<90;
      /* un párrafo que sigue en la otra columna, en la página siguiente o después de un diagrama */
      let u=B.length-1;while(u>=0&&B[u].k==='d'&&!B[u].hoja&&B.length-u<5)u--;const a=B[u];
      if(a?.k==='p'&&a.ab&&!b.gran&&!b.cen&&!b.pie&&!!a.neg===!!b.neg&&!b.sg1&&(a.col!==b.col||a.pg!==n||u<B.length-1)&&(/^[\p{Ll}\d"(«]/u.test(b.x)||/[,\p{Ll}-]$/u.test(a.x))&&!/^(?:[a-h]\)|\d{1,2}\))/.test(b.x)){
        a.x=/\u00ad$/.test(a.x)||/\p{Ll}-$/u.test(a.x)&&/^\p{Ll}/u.test(b.x)?a.x.slice(0,-1)+b.x:a.x+' '+b.x;a.ab=b.ab;a.col=b.col;a.pgf=n;continue}
      const o={k:'p',x:b.x,pg:n,col:b.col,ab:b.ab};if(b.neg)o.neg=1;if(b.cen)o.cen=1;if(b.pie)o.pie=1;
      if(!b.pie&&corto&&!juego){const pun=/[.,;]$/.test(b.x)&&!/^\d/.test(b.x);if(b.gran&&PAL.test(b.x)){o.k='h';o.t=b.t;o.ab=false}else if(b.neg&&b.n<4&&!pun&&/\p{L}{3}/u.test(b.x)&&!b.ab){o.k='h';o.t=1}else if(b.neg&&b.n<4&&/\p{L}{3}/u.test(b.x)&&!pun){o.k='h';o.t=1}}
      /* título en dos líneas */
      const v=B.at(-1);if(o.k==='h'&&v?.k==='h'&&v.pg===n&&Math.abs(v.t-o.t)<.08&&!/[.:?!]$/.test(v.x)&&v.x.length+o.x.length<110&&(/^\p{Ll}/u.test(o.x)||o.cen&&v.cen&&!/^\d/.test(o.x))){v.x+=' '+o.x;continue}
      B.push(o)}});
  for(const b of B)if(b.x)b.x=b.x.replace(/\u00ad/g,'');
  /* nivel del título según su tamaño frente al texto normal */
  const H=B.filter(b=>b.k==='h');for(const h of H){h.n=h.t>=1.42?2:h.t>1?3:4;delete h.t}
  /* índice: el del propio PDF si sirve; si no, los títulos grandes */
  let ind=d.ind.filter(i=>i.p&&!/\.(pdf|docx?)$|^binder\d*$/i.test(i.t)).map(i=>({...i}));
  /* si todas las entradas se llaman igual, no es un índice */
  if(ind.length>9&&new Set(ind.map(i=>i.t.slice(0,18))).size<ind.length*.5)ind=[];
  if(ind.length>=5){const m=Math.min(...ind.map(i=>i.n));for(const i of ind)i.n-=m}
  else{ind=[];const k2=H.filter(h=>h.n===2),k3=H.filter(h=>h.n<4),k=k3.length<k2.length*12+40&&k3.length>=5?k3:k2.length>=3?k2:H.length<400?H:[];const m=Math.min(...k.map(h=>h.n));ind=k.map(h=>({t:h.x,n:h.n-m,p:h.pg,b:h}));}
  for(const i of ind)i.t=lim(i.t);/* un título partido en dos entradas */ind=ind.filter((i,j)=>{if(j&&/^\p{Ll}/u.test(i.t)&&i.p===ind[j-1].p){ind[j-1].t+=' '+i.t;return false}return true});ind=ind.filter(i=>!malo(i.t,i.n));
  /* número impreso: la diferencia más común con el orden del PDF */
  const df=new Map();P.forEach((p,i)=>{if(p?.num)df.set(i+1-p.num,(df.get(i+1-p.num)||0)+1)});const o=[...df].sort((a,b)=>b[1]-a[1])[0],dif=o&&o[1]>P.length*.2?o[0]:0;
  ind.push(...faltan(ind,P,dif));
  if(!ind.length)ind=[{t:d.titulo||'Comienzo',n:0,p:1}];
  /* capítulos: se cortan en las entradas de arriba; si salen muy largos, también en las siguientes */
  /* la página del sumario repite los títulos: se queda el último */
  const nt=t=>t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');{const u=new Map();for(const i of ind)if(nt(i.t).length>9)u.set(nt(i.t),i);ind=ind.filter(i=>nt(i.t).length<10||u.get(nt(i.t))===i)}
  const pon=i=>{let k=i.b?B.indexOf(i.b):-1;if(k<0){k=B.findIndex(b=>b.pg>=i.p);const q=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z]/g,''),t=q(i.t);if(t.length>3)for(let j=Math.max(0,k);j<B.length&&B[j].pg===i.p;j++)if(B[j].x&&B[j].x.length<120&&q(B[j].x).includes(t)){k=j;break}}return k<0?B.length-1:k};
  for(const i of ind)i.at=pon(i);ind=ind.filter((x,i)=>!i||x.at>=0).sort((a,b)=>a.at-b.at);
  let niv=0;const cortes=()=>[...new Set([0,...ind.filter(i=>i.n<=niv).map(i=>i.at)])];while(niv<3&&B.length/cortes().length>160)niv++;
  let C=cortes();/* lo que siga siendo enorme, por páginas */
  C=C.flatMap((a,i)=>{const z=C[i+1]??B.length,o=[a];let u=a;for(let j=a+1;j<z;j++)if(j-u>300&&B[j].pg!==B[j-1].pg&&!B[j-1].ab){o.push(j);u=j}return o});
  const caps=C.map((a,i)=>({h:'c'+i,b:B.slice(a,C[i+1]??B.length)})).filter(c=>c.b.length);let n=0;
  const de=k=>{let r=0;C.forEach((a,i)=>{if(a<=k)r=i});return 'c'+r};
  const I=ind.map((i,j)=>{const b=B[i.at];b.id=[...(b.id||[]),'i'+j];return {t:i.t,n:i.n,h:de(i.at),a:C.includes(i.at)&&0?'':'i'+j}});
  for(const c of caps){c.ini=n;c.hs=[c.h];c.t=I.find(i=>i.h===c.h)?.t||caps[caps.indexOf(c)-1]?.t||'';for(const b of c.b){delete b.col;delete b.ab;delete b.pgf;n+=b.x?b.x.length:b.hoja?1500:500}}
  return {caps,ind:I,letras:n,dif}}
/* diagramas numerados de antes de un capítulo, para que las soluciones sepan de qué posición hablan */
export function ejercicios(caps,c){const M=new Map();for(const k of caps){if(k===c)break;k.b.forEach(b=>{const n=clave(b);if(n)M.set(n,b)})}return M}
export const clave=b=>b.k!=='d'||!b.fen?'':b.num?String(b.num):(/^(?:Ejercicio |Diagrama )?(\d{1,2}[.,]\d{1,2})(?!\d)/.exec(b.pie||'')||[])[1]?.replace(',','.')||'';
/* el libro tal como lo pide la pantalla de lectura; m: lo que devolvió monta() */
export function abrePdf(buf,m,ficha){
  let w=null;const url=new Map(),E=crea(),es=E.idioma(m.caps.flatMap(c=>c.b)),ini=[];{let n=0,u=0;for(const c of m.caps)for(const b of c.b){while(u<b.pg){u++;ini[u]=n}n+=b.x?b.x.length:b.hoja?1500:500}}
  const obra=()=>w||=(async()=>{const o=obrero();await o.pide('abre',{buf:buf.slice(0)});return o})();
  return {lento:true,titulo:ficha.titulo,autor:ficha.autor,ind:m.ind,caps:m.caps,letras:m.letras,pag(l){let a=1,z=ini.length;while(a<z){const k=(a+z)>>1;ini[k]<=l?a=k+1:z=k}return Math.max(1,a-1-m.dif)},
    img(s){if(!url.has(s))url.set(s,(async()=>URL.createObjectURL(await (await obra()).pide('imagen',{src:s})))().catch(e=>{url.delete(s);throw e}));return url.get(s)},
    dia:async s=>m.caps.flatMap(c=>c.b).find(b=>b.src===s)?.r,
    async lee(c){return c.enl||=E.enlaza(c.b,es,ejercicios(m.caps,c))},cierra(){w?.then(o=>o.fin());for(const u of url.values())u.then(u=>URL.revokeObjectURL(u),()=>{})}}}
