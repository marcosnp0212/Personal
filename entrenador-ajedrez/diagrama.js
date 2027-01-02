/* Lee las piezas de un diagrama. Entra la tinta (0 blanco, 255 negro) de un tablero de 256×256; sale la posición y lo segura que está. */
import W from './piezas-red.js';import M2 from './marcas-red.js';import {pesos,conv} from './red.js';
const S='.PNBRQKpnbrqk*ox';let R=null,R2=null;
const CA=[[300,12],[2592,24],[8640,40],[16000,16]];function carga(){R=pesos(W,CA);R2=pesos(M2,CA)}
function red(R,x){const D=R[3][0],h=conv(conv(conv(x,40,1,...R[0],5,12,1),20,12,...R[1],3,24,0),10,24,...R[2],3,40,0);let mx=-1e9;const z=Float32Array.from(R[3][1]);for(let i=0;i<1000;i++){const v=h[i];if(v)for(let c=0;c<16;c++)z[c]+=v*D[i*16+c]}
  for(const v of z)if(v>mx)mx=v;let s=0;for(let c=0;c<16;c++)s+=z[c]=Math.exp(z[c]-mx);for(let c=0;c<16;c++)z[c]/=s;return z}
/* probabilidades de las 64 casillas */
export function casillas(t){
  if(!R)carga();const M=[];for(let y=0;y<256;y+=3)for(let x=0;x<256;x+=3)M.push(t[y*256+x]);M.sort((a,b)=>a-b);const pc=q=>{const i=(M.length-1)*q,k=i|0;return M[k]+(M[Math.min(k+1,M.length-1)]-M[k])*(i-k)},lo=pc(.04),e=Math.max(pc(.996)-lo,12);
  const P=new Float32Array(64*16),x=new Float32Array(1600);
  for(let q=0;q<64;q++){const Y=(q>>3)*32-4,X=(q&7)*32-4;for(let i=0;i<40;i++)for(let j=0;j<40;j++){const r=Y+i,c=X+j;x[i*40+j]=r<0||c<0||r>255||c>255?0:Math.max(0,Math.min(1,(t[r*256+c]-lo)/e))}
    const z=red(R,x);let b=0;for(let c=1;c<16;c++)if(z[c]>z[b])b=c;
    /* si duda, o si es una figura que se parece a una estrella, decide la segunda red */
    if(b&&(z[b]<.85||b===8||b===5)){const y=red(R2,x);if(y[13]>.3&&y.every(v=>v<=y[13])){z.fill(0);z[13]=1}}P.set(z,q*16)}
  return P}
/* luz que hay dentro de la corona de una dama: mucha en la blanca, poca en la negra. Sirve para comparar las de un mismo libro */
function corona(t,q){const X=(q&7)*32,Y=(q>>3)*32,v=(y,x)=>t[(Y+y)*256+X+x],O=[];for(let y=0;y<32;y++)for(let x=0;x<32;x++)O.push(v(y,x));O.sort((a,b)=>a-b);const hi=Math.max(O[983],76),d=(y,x)=>v(y,x)>hi*.62;
  let y1=-1;for(let y=3;y<31;y++){let n=0;for(let x=8;x<24;x++)if(d(y,x))n++;if(n>8)y1=y}if(y1<0)return null;const ya=Math.max(0,y1-14),yb=y1-6;if(yb<ya)return null;
  let s=0,n=0;for(let y=ya;y<=yb;y++){for(let x=8;x<24;x++){n++;let a=0,b=0,c=0,e=0;for(let k=0;k<32;k++){if(d(y,k)){if(k<=x)a=1;if(k>=x)b=1}if(d(k,x)){if(k<=y)c=1;if(k>=y)e=1}}if(a&&b&&c&&e)s+=1-Math.min(1,v(y,x)/hi)}}return Math.round(s/n*1000)/1000}
/* {pos, marcas:[[casilla,tipo]], seg: la casilla menos segura, ok: posición posible} */
export function diagrama(t){
  const P=casillas(t),A=[],L=(q,c)=>Math.log(P[q*16+c]+1e-6);
  for(let q=0;q<64;q++){if(q<8||q>55)P[q*16+1]=P[q*16+7]=0;let b=0;for(let c=1;c<16;c++)if(P[q*16+c]>P[q*16+b])b=c;A.push(b)}
  /* un rey por bando: el cambio que menos cuesta */
  for(const k of [6,12]){const w=A.flatMap((a,q)=>a===k?[q]:[]);if(w.length>1){const b=w.reduce((a,q)=>L(q,k)>L(a,k)?q:a);for(const q of w)if(q!==b){let m=0;for(let c=1;c<16;c++)if(c!==6&&c!==12&&L(q,c)>L(q,m))m=c;A[q]=m}}
    else if(!w.length){let m=-1,v=-3;for(let q=0;q<64;q++){if(A[q]===6||A[q]===12)continue;const c=L(q,k)-L(q,A[q]);if(c>v){v=c;m=q}}if(m>=0)A[m]=k}}
  let seg=1,pos='',e=0;const marcas=[],n={};A.forEach((a,q)=>{seg=Math.min(seg,P[q*16+a]);if(q&&!(q&7)){if(e)pos+=e;e=0;pos+='/'}if(a>12)marcas.push([q,S[a]]);if(!a||a>12)e++;else{if(e)pos+=e;e=0;pos+=S[a];n[S[a]]=(n[S[a]]||0)+1}});if(e)pos+=e;
  const dm=A.flatMap((a,q)=>a===5||a===11?[[q,corona(t,q)]]:[]);
  return {pos,marcas,seg,dm,ok:n.K===1&&n.k===1&&(n.P||0)<9&&(n.p||0)<9}}
