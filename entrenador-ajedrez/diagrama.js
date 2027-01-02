/* Lee las piezas de un diagrama. Entra la tinta (0 blanco, 255 negro) de un tablero de 256×256; sale la posición y lo segura que está. */
import W from './piezas-red.js';
const S='.PNBRQKpnbrqk*ox';let R=null;
function carga(){const b=Uint8Array.from(atob(W),c=>c.charCodeAt(0)),d=b.buffer;let o=0;const f=n=>{const r=new Float32Array(d.slice(o,o+4*n));o+=4*n;return r},w=(n,c)=>{const s=f(c),q=new Int8Array(d,o,n),r=new Float32Array(n);for(let i=0;i<n;i++)r[i]=q[i]*s[i%c];o+=n+((4-n%4)%4);return r};
  R={a:w(300,12),ab:f(12),b:w(2592,24),bb:f(24),c:w(8640,40),cb:f(40),d:w(16000,16),db:f(16)}}
/* convolución con paso 2; las entradas a cero se saltan */
function conv(x,n,ci,w,b,k,co,p){const m=n/2,y=new Float32Array(m*m*co);for(let i=0;i<m;i++)for(let j=0;j<m;j++){const o=(i*m+j)*co;for(let c=0;c<co;c++)y[o+c]=b[c];for(let u=0;u<k;u++){const r=i*2+u-p;if(r<0||r>=n)continue;for(let v=0;v<k;v++){const s=j*2+v-p;if(s<0||s>=n)continue;for(let q=0;q<ci;q++){const e=x[(r*n+s)*ci+q];if(e===0)continue;const t=((u*k+v)*ci+q)*co;for(let c=0;c<co;c++)y[o+c]+=e*w[t+c]}}}for(let c=0;c<co;c++)if(y[o+c]<0)y[o+c]=0}return y}
/* probabilidades de las 64 casillas */
export function casillas(t){
  if(!R)carga();const M=[];for(let y=0;y<256;y+=3)for(let x=0;x<256;x+=3)M.push(t[y*256+x]);M.sort((a,b)=>a-b);const pc=q=>{const i=(M.length-1)*q,k=i|0;return M[k]+(M[Math.min(k+1,M.length-1)]-M[k])*(i-k)},lo=pc(.04),e=Math.max(pc(.996)-lo,12);
  const P=new Float32Array(64*16),x=new Float32Array(1600);
  for(let q=0;q<64;q++){const Y=(q>>3)*32-4,X=(q&7)*32-4;for(let i=0;i<40;i++)for(let j=0;j<40;j++){const r=Y+i,c=X+j;x[i*40+j]=r<0||c<0||r>255||c>255?0:Math.max(0,Math.min(1,(t[r*256+c]-lo)/e))}
    const h=conv(conv(conv(x,40,1,R.a,R.ab,5,12,1),20,12,R.b,R.bb,3,24,0),10,24,R.c,R.cb,3,40,0);let mx=-1e9;const z=Float32Array.from(R.db);for(let i=0;i<1000;i++){const v=h[i];if(v)for(let c=0;c<16;c++)z[c]+=v*R.d[i*16+c]}
    for(const v of z)if(v>mx)mx=v;let s=0;for(let c=0;c<16;c++)s+=z[c]=Math.exp(z[c]-mx);for(let c=0;c<16;c++)P[q*16+c]=z[c]/s}
  return P}
/* {pos, marcas:[[casilla,tipo]], seg: la casilla menos segura, ok: posición posible} */
export function diagrama(t){
  const P=casillas(t),A=[],L=(q,c)=>Math.log(P[q*16+c]+1e-6);
  for(let q=0;q<64;q++){if(q<8||q>55)P[q*16+1]=P[q*16+7]=0;let b=0;for(let c=1;c<16;c++)if(P[q*16+c]>P[q*16+b])b=c;A.push(b)}
  /* un rey por bando: el cambio que menos cuesta */
  for(const k of [6,12]){const w=A.flatMap((a,q)=>a===k?[q]:[]);if(w.length>1){const b=w.reduce((a,q)=>L(q,k)>L(a,k)?q:a);for(const q of w)if(q!==b){let m=0;for(let c=1;c<16;c++)if(c!==6&&c!==12&&L(q,c)>L(q,m))m=c;A[q]=m}}
    else if(!w.length){let m=-1,v=-3;for(let q=0;q<64;q++){if(A[q]===6||A[q]===12)continue;const c=L(q,k)-L(q,A[q]);if(c>v){v=c;m=q}}if(m>=0)A[m]=k}}
  let seg=1,pos='',e=0;const marcas=[],n={};A.forEach((a,q)=>{seg=Math.min(seg,P[q*16+a]);if(q&&!(q&7)){if(e)pos+=e;e=0;pos+='/'}if(a>12)marcas.push([q,S[a]]);if(!a||a>12)e++;else{if(e)pos+=e;e=0;pos+=S[a];n[S[a]]=(n[S[a]]||0)+1}});if(e)pos+=e;
  return {pos,marcas,seg,ok:n.K===1&&n.k===1&&(n.P||0)<9&&(n.p||0)<9}}
