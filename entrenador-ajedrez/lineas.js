/* Del montón de letras de una página a líneas ordenadas, y de la imagen a los dibujos de pieza que hay delante de cada casilla. */
const med=a=>{a=a.slice().sort((x,y)=>x-y);return a[a.length>>1]||0};
/* líneas: {x0,x1,y,t,s,p} — s texto, p[i] la letra (con su sitio) de cada carácter de s, o null si es un espacio añadido */
export function lineas(L,ancho){
  L=L.filter(c=>c.c&&c.c.trim()&&!c.inc&&c.t>ancho*.006&&c.t<ancho*.12&&c.x1>c.x0).sort((a,b)=>a.y-b.y||a.x0-b.x0);const R=[];
  for(const c of L){let q=null;for(let i=R.length-1;i>=0&&i>R.length-5;i--)if(Math.abs(R[i].y-c.y)<Math.min(c.t,R[i].t)*.38){q=R[i];break}if(!q)R.push(q={y:c.y,t:c.t,l:[]});q.l.push(c);q.y=(q.y*(q.l.length-1)+c.y)/q.l.length}
  const O=[];for(const q of R){q.l.sort((a,b)=>a.x0-b.x0);let s='',p=[],e=null;const t=med(q.l.map(c=>c.t)),cierra=()=>{if(s.trim())O.push({x0:p.find(Boolean).x0,x1:p.findLast(Boolean).x1,y:med(p.filter(Boolean).map(c=>c.y)),t:med(p.filter(Boolean).map(c=>c.t)),s,p});s='';p=[]};
    for(const c of q.l){if(e!=null){if(c.x0-e>t*1.15)cierra();else if(c.x0-e>t*.16){s+=' ';p.push(null)}}for(const k of c.c){s+=k;p.push(c)}e=Math.max(c.x1,e&&s?e:0)}cierra()}
  return O}
/* trozos de tinta de una línea, de izquierda a derecha: [x0,x1,y0,y1] */
export function tramos(im,l,a=l.x0-l.t,z=l.x1+l.t*.6,U=105){const {t,w,h}=im,y0=Math.max(0,l.y-l.t*.95|0),y1=Math.min(h,l.y+l.t*.3|0),R=[];a=Math.max(0,a|0);z=Math.min(w,z|0);let r=null;
  for(let x=a;x<=z;x++){let p=-1,q=-1;if(x<z)for(let y=y0;y<y1;y++)if(t[y*w+x]>U){if(p<0)p=y;q=y}if(p>=0){if(!r)r=[x,x+1,p,q+1];else{r[1]=x+1;r[2]=Math.min(r[2],p);r[3]=Math.max(r[3],q+1)}}else if(r){R.push(r);r=null}}return R}
/* recorte de 32×32 con el dibujo centrado */
export function recorta(im,[a,b,c,d]){const {t,w}=im,W=b-a,H=d-c,e=28/Math.max(W,H),ox=(32-W*e)/2,oy=(32-H*e)/2,o=new Uint8Array(1024);
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){const X0=a+(x-ox)/e,X1=a+(x+1-ox)/e,Y0=c+(y-oy)/e,Y1=c+(y+1-oy)/e;let s=0,n=0;for(let v=Math.floor(Y0);v<Y1;v++)for(let u=Math.floor(X0);u<X1;u++){n++;if(u>=a&&u<b&&v>=c&&v<d)s+=t[v*w+u]}o[y*32+x]=n?s/n:0}return o}
/* casillas escritas en la línea y el dibujo que llevan delante: {i, z, x, cas, caja} */
const CAS=/([xX×:]\s?)?([a-h])\s?([1-8]|[lIS](?![\p{L}\d]))(?![\d])/gu;
export function candidatas(im,l){const T=tramos(im,l),O=[];
  for(const m of l.s.matchAll(CAS)){const k=m.index,xi=m[1]?k:k+m[0].indexOf(m[2]),c=l.p[xi];if(!c)continue;const cx=(c.x0+c.x1)/2;let j=-1,d=1e9;T.forEach((r,i)=>{const q=cx<r[0]?r[0]-cx:cx>r[1]?cx-r[1]:0;if(q<d){d=q;j=i}});if(j<0||d>l.t*.5)continue;
    const r=T[j];let b=T[j-1],caja=null;if(r[1]-r[0]>l.t*1.1)b=[r[0],Math.min(r[1],Math.round(c.x0)),r[2],r[3]];
    if(b&&r[0]-b[1]<l.t*.3){const W=b[1]-b[0],H=b[3]-b[2];if(W>l.t*.38&&H>l.t*.42)caja=W>l.t*1.25?[b[1]-Math.round(l.t*.95),b[1],b[2],b[3]]:b.slice()}
    O.push({i:xi,z:k+m[0].length,x:!!m[1],cas:m[2]+({l:1,I:1,S:5}[m[3]]||m[3]),caja})}
  return O}
