/* Abre un EPUB en el propio dispositivo: descomprime, sigue el orden del libro y lo deja en capítulos de bloques
   {k:'h',n,x} título · {k:'p',x,f,neg,cen} párrafo · {k:'d',src} imagen. f: [desde,hasta,'b'|'i'] */
const dec=new TextDecoder();
export async function zip(buf){
  const d=new DataView(buf),u=new Uint8Array(buf);let e=u.length-22;const tope=Math.max(0,e-65536);while(e>=tope&&d.getUint32(e,true)!==0x06054b50)e--;
  if(e<tope)throw Error('No es un EPUB');
  const M=new Map();let o=d.getUint32(e+16,true);for(let n=d.getUint16(e+10,true);n--;){if(d.getUint32(o,true)!==0x02014b50)break;const l=d.getUint16(o+28,true);M.set(dec.decode(u.subarray(o+46,o+46+l)),{m:d.getUint16(o+10,true),c:d.getUint32(o+20,true),t:d.getUint32(o+24,true),o:d.getUint32(o+42,true)});o+=46+l+d.getUint16(o+30,true)+d.getUint16(o+32,true)}
  const lee=async n=>{const x=M.get(n);if(!x)return null;const i=x.o+30+d.getUint16(x.o+26,true)+d.getUint16(x.o+28,true),b=u.subarray(i,i+x.c);if(x.t>6e7)throw Error('Archivo demasiado grande');
    if(x.m===0)return b;return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())};
  return {hay:n=>M.has(n),nombres:()=>[...M.keys()],lee,txt:async n=>{const b=await lee(n);return b&&dec.decode(b)}}}
const junta=(base,h)=>{h=decodeURIComponent(h.split('#')[0]);const p=(h[0]==='/'?'':base)+h,o=[];for(const x of p.split('/'))if(x==='..')o.pop();else if(x&&x!=='.')o.push(x);return o.join('/')};
const dir=n=>n.slice(0,n.lastIndexOf('/')+1);
const xml=t=>{let r=new DOMParser().parseFromString(t,'application/xhtml+xml');if(r.querySelector('parsererror'))r=new DOMParser().parseFromString(t,'text/html');return r};
const T=(r,n)=>[...r.getElementsByTagNameNS('*',n)];
export async function abre(buf){
  const z=await zip(buf);if(z.hay('META-INF/encryption.xml')){const e=await z.txt('META-INF/encryption.xml');/* las letras incrustadas pueden ir ofuscadas; el texto no */if(/\.(x?html?|opf)"/i.test(e))throw Error('Este EPUB tiene protección y no se puede abrir')}
  const c=xml(await z.txt('META-INF/container.xml')),opf=T(c,'rootfile')[0].getAttribute('full-path'),b=dir(opf),o=xml(await z.txt(opf)),I={};
  for(const i of T(o,'item'))I[i.getAttribute('id')]={h:junta(b,i.getAttribute('href')),p:i.getAttribute('properties')||'',t:i.getAttribute('media-type')};
  const orden=T(o,'itemref').map(x=>I[x.getAttribute('idref')]?.h).filter(h=>h&&z.hay(h)),dat=n=>T(o,n)[0]?.textContent.trim()||'';
  let tapa=Object.values(I).find(i=>/cover-image/.test(i.p))?.h;if(!tapa){const m=T(o,'meta').find(m=>m.getAttribute('name')==='cover');tapa=m&&I[m.getAttribute('content')]?.h}
  if(!tapa)tapa=Object.values(I).find(i=>/^image\//.test(i.t)&&/cover|cubierta|portada/i.test(i.h))?.h;
  /* índice: toc.ncx o nav */
  const ind=[];const ncx=Object.values(I).find(i=>/ncx/.test(i.t)),nav=Object.values(I).find(i=>/\bnav\b/.test(i.p));
  if(ncx){const baja=(p,n)=>{for(const x of p.children)if(x.localName==='navPoint'){const t=T(x,'text')[0]?.textContent.replace(/\s+/g,' ').trim(),s=T(x,'content')[0]?.getAttribute('src')||'';if(t)ind.push({t,n,h:junta(dir(ncx.h),s),a:s.split('#')[1]||''});baja(x,n+1)}};const r=T(xml(await z.txt(ncx.h)),'navMap')[0];r&&baja(r,0)}
  else if(nav){const r=xml(await z.txt(nav.h));for(const a of r.querySelectorAll('nav a')){let n=-1,p=a;while(p=p.parentElement)if(p.localName==='ol')n++;ind.push({t:a.textContent.replace(/\s+/g,' ').trim(),n:Math.max(0,n),h:junta(dir(nav.h),a.getAttribute('href')||''),a:(a.getAttribute('href')||'').split('#')[1]||''})}}
  /* estilos: qué clases son negrita, cursiva o centradas */
  const css={};for(const i of Object.values(I))if(/css/.test(i.t)&&z.hay(i.h)){const t=(await z.txt(i.h)).replace(/\/\*[\s\S]*?\*\//g,'');for(const m of t.matchAll(/([^{}]+)\{([^{}]*)\}/g)){const s={};if(/font-weight\s*:\s*(bold|[6-9]00)/i.test(m[2]))s.b=1;if(/font-style\s*:\s*italic/i.test(m[2]))s.i=1;if(/text-align\s*:\s*center/i.test(m[2]))s.c=1;if(/display\s*:\s*none/i.test(m[2]))s.no=1;const fs=/font-size\s*:\s*([\d.]+)(em|rem|%)/i.exec(m[2]);if(fs)s.g=fs[2]==='%'?fs[1]/100:+fs[1];
      if(Object.keys(s).length)for(const q of m[1].split(',')){const k=/^\s*[\w]*\.([\w-]+)\s*$/.exec(q);if(k)css[k[1]]={...css[k[1]],...s}}}}
  return {z,titulo:dat('title'),autor:dat('creator'),idioma:dat('language'),tapa,orden,ind,cap:async n=>bloques(await z.txt(n),dir(n),css)}}
const BLO=new Set(['p','div','h1','h2','h3','h4','h5','h6','li','ul','ol','blockquote','section','article','table','tr','td','th','figure','figcaption','body','center','dl','dt','dd','aside','header','footer','pre','hr']);
export function bloques(t,base,css={}){
  const r=xml(t),B=[];let x='',f=[],ids=[],abre=null;
  const est=n=>{const s={};for(const c of (n.getAttribute('class')||'').split(/\s+/))Object.assign(s,css[c]||{});const q=n.getAttribute('style')||'';if(/bold/.test(q))s.b=1;if(/italic/.test(q))s.i=1;return s};
  const cierra=()=>{const L=x.length-x.trimStart().length,tx=x.trim();if(tx){const e=abre||{},F=[];for(const [a,b,k] of f){const A=Math.max(0,a-L),Z=Math.min(tx.length,b-L);if(Z>A){const u=F.findLast?.(q=>q[2]===k);if(u&&u[1]===A)u[1]=Z;else F.push([A,Z,k])}}
      const tod=F.some(q=>q[2]==='b'&&q[0]===0&&q[1]===tx.length);const b={k:e.h?'h':'p',x:tx};if(e.h)b.n=e.h;if(F.length)b.f=F;if(tod)b.neg=1;if(e.c)b.cen=1;if(e.li)b.li=1;if(e.g>1.15&&!e.h&&tx.length<90&&tod&&!/^\d{1,3}\s?[.…]/.test(tx)){b.k='h';b.n=5}if(ids.length)b.id=ids;B.push(b);ids=[]}x='';f=[]};
  const baja=(n,e)=>{for(const h of n.childNodes){if(h.nodeType===3){const s=h.data.replace(/[\s\u00a0]+/g,' ').replace(/\u00ad/g,'');if(!s)continue;if(s===' '&&(!x||x.endsWith(' ')))continue;const a=x.length;x+=x.endsWith(' ')||!x?s.trimStart():s;if(!abre)abre=e;if(e.b)f.push([a,x.length,'b']);if(e.i)f.push([a,x.length,'i'])}
      else if(h.nodeType===1){const t=h.localName.toLowerCase();if(t==='script'||t==='style'||t==='head')continue;const s=est(h);if(s.no)continue;if(h.id)ids.push(h.id);const q={...e,...s};
        if(t==='b'||t==='strong'||t==='th')q.b=1;if(t==='i'||t==='em'||t==='cite')q.i=1;if(s.g)q.g=(e.g||1)*s.g;
        if(t==='br'){if(x)x+=' ';continue}
        if(t==='img'||t==='image'){const src=h.getAttribute('src')||h.getAttribute('href')||h.getAttributeNS('http://www.w3.org/1999/xlink','href');if(src){if(h.closest('p,span')&&x.trim()&&!h.closest('figure')){/* imagen en mitad de la línea: dibujo de una pieza o adorno */}cierra();abre=null;const b={k:'d',src:junta(base,src)};const al=h.getAttribute('alt');if(al&&al.length>2)b.alt=al;if(ids.length){b.id=ids;ids=[]}B.push(b)}continue}
        if(BLO.has(t)){cierra();abre=null;if(/^h\d$/.test(t)){q.h=+t[1];q.b=0}if(t==='li')q.li=1;baja(h,q);cierra();abre=null}else baja(h,q)}}};
  baja(r.querySelector('body')||r.documentElement,{});cierra();
  /* letra capital suelta: «E» + «l ajedrez…» o imagen de la letra + resto en minúscula */
  for(let i=0;i<B.length-1;i++){const a=B[i],b=B[i+1];if(b.k!=='p'||!/^\p{L}/u.test(b.x))continue;let l='';if(a.k==='p'&&/^\p{Lu}$/u.test(a.x))l=a.x;else if(a.k==='d')l=(/(?:^|\/)([A-ZÑÁÉÍÓÚ])\.(?:png|jpe?g|gif|svg)$/.exec(a.src)||[])[1]||'';/* hay libros que ponen la letra dibujada y además la palabra entera: «D» + «desde» */
    if(l){const ya=b.x[0].toUpperCase()===l&&(b.x[0]===l||l!=='L');if(!ya&&/^\p{Lu}/u.test(b.x))continue;b.x=ya?l+b.x.slice(1):l+b.x;if(b.f&&!ya)b.f=b.f.map(([p,q,k])=>[p+1,q+1,k]);if(a.id)b.id=[...a.id,...(b.id||[])];B.splice(i,1)}}
  return B}
