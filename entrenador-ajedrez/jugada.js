/* Juega una jugada escrita (Nf3, exd5, O-O, e8=Q) sobre una posición FEN, solo si es legal y no hay duda de qué pieza es. Muy rápido. */
const SAL={N:[-17,-15,-10,-6,6,10,15,17],K:[-9,-8,-7,-1,1,7,8,9],B:[-9,-7,7,9],R:[-8,-1,1,8]};SAL.Q=SAL.K;
const col=i=>i&7,nom=i=>'abcdefgh'[i&7]+(8-(i>>3));
const abre=f=>{const T=new Array(64).fill('');let i=0;for(const c of f){if(c==='/')continue;const n=+c;if(n)i+=n;else T[i++]=c}return T};
const cierra=T=>{let s='';for(let r=0;r<64;r+=8){let e=0;for(let c=0;c<8;c++){const x=T[r+c];if(x){if(e)s+=e;e=0;s+=x}else e++}if(e)s+=e;if(r<56)s+='/'}return s};
const ok=(a,b)=>b>=0&&b<64&&Math.abs(col(a)-col(b))<=2;
/* casillas desde las que una pieza de tipo t y color b llega a la casilla d */
function desde(T,d,t,b){const o=[],q=b?t:t.toLowerCase(),L=t==='N'||t==='K';for(const s of SAL[t]){let a=d;for(;;){const n=a+s;if(!ok(a,n))break;if(!L&&Math.abs(col(a)-col(n))>1)break;if(T[n]){if(T[n]===q)o.push(n);break}if(L)break;a=n}}return o}
export function ataca(T,d,b){for(const t of ['N','K','B','R','Q'])if(desde(T,d,t,b).length)return true;const s=b?8:-8,q=b?'P':'p';for(const k of [-1,1]){const n=d+s+k;if(n>=0&&n<64&&Math.abs(col(n)-col(d))===1&&T[n]===q)return true}return false}
const jaque=(T,b)=>{const k=T.indexOf(b?'K':'k');return k>=0&&ataca(T,k,!b)};
export function jugada(fen,san){
  const P=fen.split(' '),T=abre(P[0]),b=P[1]==='w',R=san.replace(/[+#!?]/g,'');let cas=P[2]||'-',de,a,cor='',ep=-1,cap=false,t;
  if(R==='O-O'||R==='O-O-O'){const l=R==='O-O-O',k=b?60:4,q=l?(b?'Q':'q'):(b?'K':'k');if(!cas.includes(q)||T[k]!==(b?'K':'k'))return null;for(const i of l?[k-1,k-2,k-3]:[k+1,k+2])if(T[i])return null;for(const i of l?[k,k-1,k-2]:[k,k+1,k+2])if(ataca(T,i,!b))return null;
    const r=l?k-4:k+3;if(T[r]!==(b?'R':'r'))return null;de=k;a=l?k-2:k+2;T[a]=T[k];T[k]='';T[l?k-1:k+1]=T[r];T[r]='';t='K'}
  else{const m=/^([KQRBN]?)([a-h]?)([1-8]?)(x?)([a-h])([1-8])(?:=?([QRBN]))?$/.exec(R);if(!m)return null;t=m[1]||'P';a='abcdefgh'.indexOf(m[5])+(8-m[6])*8;const mio=x=>x&&(x===x.toUpperCase())===b;if(mio(T[a]))return null;cap=!!T[a];let C;
    if(t==='P'){const s=b?8:-8;C=[];cor=m[7]||'';const fin=m[6]==='8'||m[6]==='1';if(fin!==!!cor){if(fin)cor='Q';else return null}
      if(m[4]||m[2]){const e=P[3]!=='-'&&nom(a)===P[3];if(!cap&&!e)return null;for(const k of [-1,1]){const n=a+s+k;if(n>=0&&n<64&&Math.abs(col(n)-col(a))===1&&T[n]===(b?'P':'p'))C.push(n)}if(!cap){ep=a+s;if(T[ep]!==(b?'p':'P'))return null}cap=true}
      else{if(T[a])return null;if(T[a+s]===(b?'P':'p'))C.push(a+s);else if(!T[a+s]&&(a>>3)===(b?4:3)&&T[a+2*s]===(b?'P':'p'))C.push(a+2*s)}}
    else{if(m[4]&&!cap)return null;C=desde(T,a,t,b)}
    C=C.filter(i=>(!m[2]||nom(i)[0]===m[2])&&(!m[3]||nom(i)[1]===m[3]));const val=[];for(const i of C){const U=T.slice();U[a]=cor?(b?cor:cor.toLowerCase()):U[i];U[i]='';if(ep>=0)U[ep]='';if(!jaque(U,b))val.push([i,U])}
    if(val.length!==1)return null;de=val[0][0];for(let i=0;i<64;i++)T[i]=val[0][1][i]}
  for(const [i,q] of [[60,'KQ'],[4,'kq'],[63,'K'],[56,'Q'],[7,'k'],[0,'q']])if(de===i||a===i)for(const c of q)cas=cas.replace(c,'');
  let e='-';if(t==='P'&&Math.abs(a-de)===16)e=nom((a+de)/2);
  return {fen:`${cierra(T)} ${b?'b':'w'} ${cas||'-'} ${e} ${t==='P'||cap?0:+P[4]+1} ${+P[5]+(b?0:1)}`,de:nom(de),a:nom(a),san:R+(jaque(T,!b)?'+':''),ant:fen}}
/* Jugadas legales de la pieza que está en «de»: [{a, san, cor}] (san corta, como se escribe) */
export function legales(fen,de){
  const P=fen.split(' '),T=abre(P[0]),i='abcdefgh'.indexOf(de[0])+(8-de[1])*8,x=T[i],b=P[1]==='w';if(!x||(x===x.toUpperCase())!==b)return [];const t=x.toUpperCase(),O=[];
  const prueba=s=>{const r=jugada(fen,s);if(r&&r.de===de)O.push({...r,san:corta(fen,t,r)})};
  if(t==='K')for(const s of ['O-O','O-O-O'])prueba(s);
  for(let k=0;k<64;k++){if(k===i)continue;const a=nom(k);if(t!=='P'){if(SAL[t].length===8||col(i)===col(k)||i>>3===k>>3||Math.abs(col(i)-col(k))===Math.abs((i>>3)-(k>>3)))prueba(t+de+(T[k]?'x':'')+a)}
    else if(Math.abs(col(i)-col(k))<=1){const s=(col(i)===col(k)?'':de[0]+'x')+a,f=a[1]==='8'||a[1]==='1';for(const c of f?'QRBN':' ')prueba(s+(f?'='+c:''))}}
  return O}
/* quita del nombre lo que no hace falta para saber qué pieza es */
function corta(fen,t,r){if(t==='P'||r.san[0]==='O')return r.san;const x=r.san.includes('x')?'x':'',m=r.san.endsWith('+')?'+':'';for(const d of ['',r.de[0],r.de[1]]){const q=jugada(fen,t+d+x+r.a);if(q)return t+d+x+r.a+m}return r.san}
export const hayJugada=fen=>{const P=fen.split(' ')[0],T=abre(P);for(let i=0;i<64;i++)if(T[i]&&legales(fen,nom(i)).length)return true;return false};
export const enJaque=fen=>jaque(abre(fen.split(' ')[0]),fen.split(' ')[1]==='w');
