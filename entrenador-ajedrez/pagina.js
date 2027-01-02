/* Lee una página de un PDF: letras con su sitio exacto y tableros. Sin nada de pantalla, para poder probarlo aparte. */
const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
/* cada letra: {c, x0, x1, y (línea base), t (tamaño), f (fuente), g (dibujo)} en píxeles de la imagen */
export async function letras(pag,vp,OPS){
  const op=await pag.getOperatorList(),L=[],P=[];let m=vp.transform.slice(),tm=[1,0,0,1,0,0],lx=0,ly=0,x=0,y=0,f=null,fn='',tam=0,cs=0,ws=0,hs=1,lead=0,rise=0;
  const {fnArray:F,argsArray:A}=op;
  for(let i=0;i<F.length;i++){const a=A[i];switch(F[i]){
    case OPS.save:P.push([m,f,fn,tam,cs,ws,hs,lead,rise]);break;
    case OPS.restore:if(P.length)[m,f,fn,tam,cs,ws,hs,lead,rise]=P.pop();break;
    case OPS.transform:m=mul(m,a);break;
    case OPS.paintFormXObjectBegin:P.push([m,f,fn,tam,cs,ws,hs,lead,rise]);if(a[0])m=mul(m,a[0]);break;
    case OPS.paintFormXObjectEnd:if(P.length)[m,f,fn,tam,cs,ws,hs,lead,rise]=P.pop();break;
    case OPS.beginText:tm=[1,0,0,1,0,0];x=y=lx=ly=0;break;
    case OPS.setTextMatrix:tm=a.length===1?a[0]:a;x=y=lx=ly=0;break;
    case OPS.moveText:x=lx+=a[0];y=ly+=a[1];break;
    case OPS.setLeadingMoveText:lead=-a[1];x=lx+=a[0];y=ly+=a[1];break;
    case OPS.nextLine:x=lx;y=ly-=lead;break;
    case OPS.setLeading:lead=-a[0];break;
    case OPS.setCharSpacing:cs=a[0];break;
    case OPS.setWordSpacing:ws=a[0];break;
    case OPS.setHScale:hs=a[0]/100;break;
    case OPS.setTextRise:rise=a[0];break;
    case OPS.setFont:fn=a[0];tam=a[1];try{f=pag.commonObjs.get(fn)}catch{f=null}break;
    case OPS.showText:{const M=mul(m,tm),dir=tam<0?-1:1,e=Math.abs(tam)*(f?.fontMatrix?.[0]||.001);
      for(const g of a[0]){if(typeof g==='number'){x-=g*Math.abs(tam)/1000*hs;continue}
        const w=g.width*e,ad=(w+((g.isSpace?ws:0)+cs)*dir)*hs,X0=x,X1=x+w*hs,Y=y+rise;
        const q=[M[0]*X0+M[2]*Y+M[4],M[1]*X0+M[3]*Y+M[5]],r=[M[0]*X1+M[2]*Y+M[4],M[1]*X1+M[3]*Y+M[5]];
        L.push({c:g.unicode,x0:q[0],x1:r[0],y:q[1],t:Math.hypot(M[2],M[3])*Math.abs(tam),f:fn,g:g.fontChar,inc:Math.abs(r[1]-q[1])>Math.abs(r[0]-q[0])});x+=ad}
      break}}}
  return L}

/* imagen de la página: tinta de 0 (papel) a 255 (negro) */
export function tinta(img){const {data:d,width:w,height:h}=img,t=new Uint8Array(w*h);for(let i=0,j=0;j<t.length;i+=4,j++)t[j]=255-((d[i]*77+d[i+1]*151+d[i+2]*28)>>8);return {t,w,h}}
export function suma({t,w,h},tope=255){const I=new Float64Array((w+1)*(h+1));for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++){s+=Math.min(tope,t[y*w+x]);I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+s}}return I}
function reduce({t,w,h},k){const W=w/k|0,H=h/k|0,o=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0;for(let b=0;b<k;b++)for(let a=0;a<k;a++)s+=t[(y*k+b)*w+x*k+a];o[y*W+x]=s/(k*k)}return {t:o,w:W,h:H}}
/* damero: cuánto más oscuras son las casillas negras que sus vecinas. Devuelve [contraste, casillas que cumplen de 64] */
export function damero(I,w,x,y,n){const W=w+1,c=n/8,M=[],q=c*.12;for(let r=0;r<8;r++)for(let k=0;k<8;k++){const a=Math.round(x+k*c+q),b=Math.round(x+(k+1)*c-q),u=Math.round(y+r*c+q),v=Math.round(y+(r+1)*c-q);M.push((I[v*W+b]-I[u*W+b]-I[v*W+a]+I[u*W+a])/((b-a)*(v-u)||1))}
  let s=0,ok=0;for(let r=0;r<8;r++)for(let k=0;k<8;k++){const i=r*8+k,o=(r+k)%2?1:-1;s+=o*M[i];let d=0;if(k<7)d+=o*(M[i]-M[i+1])>0?1:-1;if(r<7)d+=o*(M[i]-M[i+8])>0?1:-1;if(d>0||d===0&&i===63)ok++}
  return [s/64,ok]}
/* lo mismo mirando solo las esquinas de cada casilla, donde asoma el fondo aunque haya pieza */
function fondo(I,w,x,y,n){const W=w+1,c=n/8,M=[],q=c*.1,l=Math.max(1,c*.2);const m=(a,u)=>{const a0=Math.round(a),u0=Math.round(u),a1=Math.round(a+l),u1=Math.round(u+l);return (I[u1*W+a1]-I[u0*W+a1]-I[u1*W+a0]+I[u0*W+a0])/((a1-a0)*(u1-u0)||1)};
  for(let r=0;r<8;r++)for(let k=0;k<8;k++){const a=x+k*c+q,b=x+(k+1)*c-q-l,u=y+r*c+q,v=y+(r+1)*c-q-l,e=[m(a,u),m(b,u),m(a,v),m(b,v)].sort((a,b)=>a-b);M.push((e[0]+e[1]*2+e[2])/4)}
  let s=0,ok=0;for(let r=0;r<8;r++)for(let k=0;k<8;k++){const i=r*8+k,o=(r+k)%2?1:-1;s+=o*M[i];let d=0;if(k<7)d+=o*(M[i]-M[i+1])>0?1:-1;if(r<7)d+=o*(M[i]-M[i+8])>0?1:-1;if(d>0||d===0&&i===63)ok++}return [s/64,ok]}
export function tableros(im){const k=Math.max(1,Math.round(im.w/480)),R=reduce(im,k),{t,w,h}=R,I=suma(R,90),C=[];
  /* manchas grandes y cuadradas: el marco del diagrama */
  const L=new Int32Array(w*h),pila=new Int32Array(w*h);let n=0;
  for(let i=0;i<t.length;i++)if(t[i]>38&&!L[i]){n++;let p=0,x0=w,x1=0,y0=h,y1=0;pila[p++]=i;L[i]=n;while(p){const j=pila[--p],x=j%w,y=j/w|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=h)continue;const z=Y*w+X;if(t[z]>38&&!L[z]){L[z]=n;pila[p++]=z}}}
    const a=x1-x0+1,b=y1-y0+1;if(a>w*.13&&b>w*.13&&a<w*.97&&a/b>.8&&a/b<1.25)C.push([x0,y0,Math.max(a,b)]);/* marco pegado a un rótulo de abajo o de al lado */else if(Math.min(a,b)>w*.13&&Math.max(a,b)<Math.min(a,b)*2.2&&a<w*.97){const m=Math.min(a,b);C.push([x0,y0,m],[x1-m+1,y1-m+1,m])}}
  const Ib=suma(R,34),mejor=(cs,F=damero,I0=I)=>{let m=null;for(const [x,y,n] of cs){if(x<0||y<0||x+n>=w||y+n>=h)continue;const [s,o]=F(I0,w,x,y,n),v=F===fondo?o+Math.min(s,20)/4:s*(o/64);if(!m||v>m.v)m={x,y,n,s,o,v,pal:F===fondo}}return m};
  const S=[];const mete=m=>{if(!m||(m.pal?m.s<1.8||m.o<55:m.s<5||m.o<50))return;const i=S.findIndex(q=>Math.max(q.x,m.x)<Math.min(q.x+q.n,m.x+m.n)&&Math.max(q.y,m.y)<Math.min(q.y+q.n,m.y+m.n));if(i<0)S.push(m);else if(S[i].pal===m.pal&&Math.abs(S[i].o-m.o)<4?S[i].v<m.v:S[i].o<m.o)S[i]=m};
  /* primero a pasos de 2 y luego fino alrededor del mejor */
  const busca=(x,y,n,F,I0)=>{const q=[];for(let d=n;d>=Math.round(n*.84);d-=2)for(let b=y;b<=y+n-d;b+=2)for(let a=x;a<=x+n-d;a+=2)q.push([a,b,d]);const m=mejor(q,F,I0);if(!m||m.o<40)return m;const r=[];for(let d=-2;d<3;d++)for(let b=-2;b<3;b++)for(let a=-2;a<3;a++)r.push([m.x+a,m.y+b,m.n+d]);return mejor(r,F,I0)||m};
  for(const [x,y,n] of C){if(S.some(m=>m.o>62&&m.x>=x-3&&m.y>=y-3&&m.x+m.n<=x+n+3&&m.y+m.n<=y+n+3))continue;const g=busca(x,y,n,damero,I);
    /* casillas bien oscuras: manda el damero, mirado al detalle; si son pálidas o rayadas, las esquinas */
    if(g&&g.s>=12&&g.o>=62){const q=[];for(let d=Math.round(n*.84);d<=n;d++)for(let b=y;b<=y+n-d;b++)for(let a=x;a<=x+n-d;a++)q.push([a,b,d]);mete(mejor(q));continue}
    const f=busca(x,y,n,fondo,Ib);if(f&&f.s>=1.8&&f.s<13&&f.o>=55)mete(f);else mete(g)}
  /* sin marco: busca el damero por toda la página, a grandes pasos */
  const R2=reduce(R,2),J=suma(R2,90),w2=R2.w,h2=R2.h;
  for(let d=w2*.15;d<w2*.8;d*=1.05){const D=Math.round(d),p=Math.max(1,D/26|0);let u=null;for(let y=0;y+D<h2;y+=p)for(let x=0;x+D<w2;x+=p){const W=w2+1,tot=(J[(y+D)*W+x+D]-J[y*W+x+D]-J[(y+D)*W+x]+J[y*W+x])/(D*D);if(tot<7||tot>70)continue;
      if(S.some(m=>x*2<m.x+m.n&&m.x<(x+D)*2&&y*2<m.y+m.n&&m.y<(y+D)*2))continue;
      const [s,o]=damero(J,w2,x,y,D);if(s>4.5&&o>=48&&(!u||s*o>u[3]))u=[x,y,D,s*o]}
    if(u){const q=[],[X,Y,Q]=u.map(v=>v*2),p2=p*2;for(let e=Q-p2-2;e<=Q+p2+2;e++)for(let b=Y-p2;b<=Y+p2;b++)for(let a=X-p2;a<=X+p2;a++)q.push([a,b,e]);mete(mejor(q))}}
  /* ajuste fino, ya en la imagen grande */
  const Ga=suma(im,90),Gb=S.some(m=>m.pal)&&suma(im,34);return S.map(m=>{const G=m.pal?Gb:Ga;let b=null;for(let d=-k*2;d<=k*2;d+=k>2?1:1)for(let a=-k;a<=k*2;a+=1)for(let c=-k;c<=k*2;c+=1){const x=m.x*k+a,y=m.y*k+c,n=m.n*k+d;if(x<0||y<0||x+n>=im.w||y+n>=im.h)continue;const [s,o]=(m.pal?fondo:damero)(G,im.w,x,y,n),v=m.pal?o+Math.min(s,20)/4:s*o;if(!b||v>b.v)b={x,y,n,s,o,v}}return b}).filter(Boolean)}
