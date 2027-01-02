/* Trabajador: abre un PDF y devuelve cada página ya convertida en texto y diagramas, sin frenar la pantalla. */
/* la librería de PDF espera una página web alrededor: se le da lo mínimo */
globalThis.document??={fonts:{add(){},delete(){}},createElement:()=>({sheet:{insertRule(){},cssRules:[]},remove(){},style:{}}),documentElement:{getElementsByTagName:()=>[{append(){}}]},baseURI:self.location.href};
const P=await import('./pdf-lib.js'),{letras,tinta}=await import('./pagina.js'),{trozos}=await import('./pdf-pagina.js'),{diagrama}=await import('./diagrama.js');
P.GlobalWorkerOptions.workerPort=new Worker(new URL('pdf-lib-obra.js',import.meta.url),{type:'module'});
class Lienzos{create(w,h){const canvas=new OffscreenCanvas(Math.max(1,w),Math.max(1,h));return {canvas,context:canvas.getContext('2d',{willReadFrequently:true})}}reset(c,w,h){c.canvas.width=w;c.canvas.height=h}destroy(c){c.canvas.width=c.canvas.height=0;c.canvas=c.context=null}}
class Filtros{addFilter(){return 'none'}addHCMFilter(){return 'none'}addAlphaFilter(){return 'none'}addLuminosityFilter(){return 'none'}addHighlightHCMFilter(){return 'none'}destroy(){}}
let D=null;
async function pinta(n,ancho){const p=await D.getPage(n),v0=p.getViewport({scale:1}),v=p.getViewport({scale:ancho/v0.width}),c=new OffscreenCanvas(v.width|0,v.height|0),x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);await p.render({canvasContext:x,viewport:v}).promise;return {p,v,c,x}}
const baja=(im,t)=>{const z=new Uint8Array(65536);for(let y=0;y<256;y++){const Y0=t.y+y*t.n/256|0,Y1=Math.max(Y0+1,t.y+(y+1)*t.n/256|0);for(let x=0;x<256;x++){const X0=t.x+x*t.n/256|0,X1=Math.max(X0+1,t.x+(x+1)*t.n/256|0);let s=0;for(let v=Y0;v<Y1;v++)for(let w=X0;w<X1;w++)s+=im.t[v*im.w+w];z[y*256+x]=s/((X1-X0)*(Y1-Y0))}}return z};
const H={
  async abre({buf}){D=await P.getDocument({data:new Uint8Array(buf),isEvalSupported:false,disableFontFace:true,useSystemFonts:false,CanvasFactory:Lienzos,FilterFactory:Filtros}).promise;
    const m=(await D.getMetadata().catch(()=>null))?.info||{},ind=[];
    const baja=async(l,n)=>{for(const i of l){let p=null;try{const d=typeof i.dest==='string'?await D.getDestination(i.dest):i.dest;if(d)p=typeof d[0]==='object'?await D.getPageIndex(d[0])+1:d[0]+1}catch{}ind.push({t:i.title.replace(/\s+/g,' ').trim(),n,p});if(ind.length<3000)await baja(i.items||[],n+1)}};
    await baja(await D.getOutline().catch(()=>null)||[],0);return {n:D.numPages,titulo:m.Title||'',autor:m.Author||'',ind}},
  async pagina({n}){const {p,v,c,x}=await pinta(n,1500),L=await letras(p,v,P.OPS),im=tinta(x.getImageData(0,0,c.width,c.height)),r=trozos(im,L);
    for(const b of r.b)if(b.k==='d'){const t=b.t,d=diagrama(baja(im,t));b.r={pos:d.pos,marcas:d.marcas,dm:d.dm,seg:Math.round(d.seg*100)/100,ok:d.ok};const e=t.n*.06,X=Math.max(0,t.x-e),Y=Math.max(0,t.y-e);b.src=[n,X/im.w,Y/im.w,Math.min(im.w-X,t.n+2*e)/im.w].map(v=>+(+v).toFixed(4)).join(',');delete b.t}
    c.width=c.height=0;p.cleanup();return {b:r.b,num:r.num,foto:r.foto,t0:r.t0,im:+(im.h/im.w).toFixed(3)}},
  /* un trozo cuadrado de la página, o la página entera */
  async imagen({src}){const [n,X,Y,W]=src.split(',').map(Number),{p,c}=await pinta(n,W?Math.min(2400,900/W):1400);let o=c;if(W){const s=W*c.width;o=new OffscreenCanvas(s|0,s|0);o.getContext('2d').drawImage(c,X*c.width,Y*c.width,s,s,0,0,s|0,s|0)}const b=await o.convertToBlob({type:'image/webp',quality:.85});p.cleanup();return b}};
let cola=Promise.resolve();
onmessage=({data:m})=>{cola=cola.then(async()=>{try{postMessage({id:m.id,r:await H[m.q](m)})}catch(e){postMessage({id:m.id,e:e?.name==='PasswordException'?'Este PDF tiene contraseña y no se puede abrir':String(e?.message||e)})}})};
postMessage({listo:1});
