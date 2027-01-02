/* De una página (imagen + letras) a trozos de texto y diagramas en orden de lectura. */
import {tableros} from './pagina.js';import {lineas,tramos,recorta} from './lineas.js';import {figura} from './figuras.js';
const med=a=>{a=a.slice().sort((x,y)=>x-y);return a[a.length>>1]||0},PZ={K:'R',Q:'D',R:'T',B:'A',N:'C',P:''};
/* escribe la línea: donde la imagen enseña una pieza se leen de la imagen ella y su casilla; el resto es el texto del PDF */
const FI='KQRBNP',JU=/^([a-h1-8]?)(x?)([a-h])([1-8])/;
function escribe(im,l){const T=tramos(im,l),s=[...l.s],P=l.p,t=l.t,C=[],V=new Map();
  const mira=(r)=>{const k=r.join();if(!V.has(k))V.set(k,figura(recorta(im,ajusta(im,r))));return V.get(k)};
  const parte=c=>{let b=null;const W=c[1]-c[0];for(let x=c[0]+W*.3|0;x<=c[0]+W*.72;x+=Math.max(1,t/16|0)){const a=mira([c[0],x,c[2],c[3]]),z=mira([x,c[1],c[2],c[3]]);if(a[0]&&z[0]&&/^(?:[a-h][1-8]|x[a-h]|[a-h]x)$/.test(a[0]+z[0])){const v=a[1]*z[1];if(!b||v>b[1])b=[a[0]+z[0],v]}}return b&&b[1]>.6?b:null};
  for(let i=0;i<T.length;i++){let r=T[i];const W=r[1]-r[0],H=r[3]-r[2];if(W<t*.44||H<t*.62)continue;let q=null,resto=null;
    if(W<t*1.12)q=mira(r);
    if(!q||!FI.includes(q[0]||'-')||q[1]<.6){if(W<t*.95)continue;/* pegada a la letra de al lado o al punto de antes */q=null;for(const [a,z] of [[0,.82],[.2,1.02],[0,.9],[.3,1.15]]){const c=[r[0]+t*a|0,Math.min(r[1],r[0]+t*z|0),r[2],r[3]];if(c[1]-c[0]<t*.5)continue;const f=mira(c);if(f[0]&&FI.includes(f[0])&&f[1]>.85&&(!q||f[1]>q[1])){q=f;resto=[c[1],r[1],r[2],r[3]];r=c}}if(!q)continue;if(resto[1]-resto[0]<t*.15)resto=null}
    const S=[...(resto?[resto]:[]),...T.slice(i+1,i+7)];let o='',e=r[1],fin=e,j=null;for(const c of S){if(c[0]-e>t*.42)break;if(c[3]-c[2]<t*.3){/* mota o punto */if(c[1]-c[0]>t*.1)break;continue}let f=mira(c);if(c[1]-c[0]>t*.62&&(f[1]<.9||!f[0])){const d=parte(c);if(d)f=d}if(!f[0]||FI.includes(f[0])||f[1]<.45)break;o+=f[0];e=c[1];const m=JU.exec(o);if(m&&m[0].length===o.length){j=m[0];fin=e}if(o.length>5)break}
    C.push({x0:r[0],x1:j?fin:r[1],j:PZ[q[0]]+(j||''),sin:!j});if(j)while(i+1<T.length&&T[i+1][0]<fin)i++}
  for(const c of C.reverse()){let a=-1,z=-1;for(let i=0;i<s.length;i++){const p=P[i];if(!p)continue;const m=(p.x0+p.x1)/2;if(m>c.x0-t*.08&&m<c.x1+t*.05){if(a<0)a=i;z=i+1}}
    if(a<0){/* el PDF no escribió nada ahí */a=P.findIndex(p=>p&&p.x0>=c.x0);if(a<0)a=s.length;z=a}
    /* basura pegada delante: una pieza siempre va tras espacio, punto, número o paréntesis */while(a>0&&a<=z&&P[a-1]&&!/[\s.…(\[,;:\/–\-\d=»«]/.test(s[a-1])&&c.x0-P[a-1].x1<t*.5)a--;
    /* el punto del número de jugada no es parte del dibujo */while(a<z&&/[.…]/.test(s[a])&&P[a].x1<c.x0+t*.3)a++;
    if(c.sin){/* pieza sin casilla legible: la casilla, del texto */const m=/^\s?([a-h1-8]?[x:]?\s?[a-h]\s?[1-8l])/.exec(s.slice(z).join(''));if(m){c.j+=m[1].replace(/\s/g,'').replace('l','1').replace(':','x');z+=m[0].length}else if(!c.j)continue}
    s.splice(a,z-a,...c.j);P.splice(a,z-a,...[...c.j].map(()=>null))}
  /* jugadas de peón: el texto del PDF confunde c con e, 5 con s… y la imagen no */
  const en=p=>{const m=(p.x0+p.x1)/2,q=T.find(q=>q[0]-1<=m&&q[1]+1>=m);return q&&q[1]-q[0]<t*.68&&q[3]-q[2]>t*.3?mira(q):['',0]};
  for(let i=0;i<s.length-1;i++){const a=P[i],b=P[i+1];if(!a||!b||!/[a-hoGC]/.test(s[i])||!/[1-8sSlIi]/.test(s[i+1])||/[\p{L}\d]/u.test(s[i+2]||'')||/\p{L}/u.test(s[i-1]||'')&&s[i-1]!=='x')continue;const num=/[1-8]/.test(s[i+1]),x=en(a),y=en(b);
    if(!num){if(!/[a-h]/.test(x[0]||'-')||!/[1-8]/.test(y[0]||'-')||x[1]*y[1]<.9||!/(?:[\d.…x]|[a-h][1-8][+!?#]*\s)$/.test(s.slice(Math.max(0,i-5),i).join('')))continue;s[i]=x[0];s[i+1]=y[0];continue}
    if(/[a-h]/.test(x[0]||'-')&&x[0]!==s[i]&&x[1]>.9)s[i]=x[0];if(/[1-8]/.test(y[0]||'-')&&y[0]!==s[i+1]&&y[1]>.95)s[i+1]=y[0];
    if(s[i-1]==='x'&&P[i-2]&&/[a-hoGC]/.test(s[i-2])&&!/\p{L}/u.test(s[i-3]||'')){const z=en(P[i-2]);if(/[a-h]/.test(z[0]||'-')&&z[1]>.9)s[i-2]=z[0]}}
  /* letras de columna entre comillas: "f" que llega como "1" */
  for(let i=1;i<s.length-1;i++)if(P[i]&&/["“”«'’]/.test(s[i-1])&&/["“”»'’]/.test(s[i+1])&&/[1lI]/.test(s[i])){const x=en(P[i]);if(/[a-h]/.test(x[0]||'-')&&x[1]>.8)s[i]=x[0]}
  let u=s.join('');
  u=u.replace(/(?<![\p{L}\d])l(?=\s?\d?l?\s?\.\s?(?:[a-hRDTAC0O.…]))/gu,'1').replace(/(?<=\d)\s?l(?=\s?\.)/g,'1').replace(/(?<![\p{L}\d])(\d)\s(\d)\s?\.(?=\s?[a-hRDTAC0O.…])/gu,'$1$2.')
   .replace(/\.\s?\.\s?\.?(?=\s?[a-hRDTAC0O])/g,'...').replace(/(?<!\p{L})([a-h])\s?x\s?([a-h])\s?([1-8l])(?!\p{L})/gu,(_,a,b,c)=>a+'x'+b+(c==='l'?1:c)).replace(/(?<![\p{L}])([a-h])\s([1-8])(?![\d])/gu,'$1$2').replace(/(?<=(?:\d\.\s?|[….]|\s-)[a-h])l(?!\p{L})/gu,'1').replace(/(?<=(?:\d\.\s?|[….]|[RDTAC]|x)[a-h])S(?!\p{L})/gu,'5')
   .replace(/[Oo0]\s?[-–]\s?[Oo0]\s?[-–]\s?[Oo0]/g,'0-0-0').replace(/(?<![-\d])[Oo0]\s?[-–]\s?[Oo0](?![-–\d])/g,'0-0').replace(/(?<=[a-h][1-8][+#]?)\s(?=[!?+]{1,2}(?:\s|$))/g,'').replace(/\u00ad(?=.)/g,'').replace(/\s+/g,' ').trim();
  u=u.replace(/(?<![\p{L}\d])(\d)A(?=\s?(?:\.\.\.|\.\s?[RDTACa-h]))/gu,'$14').replace(/(?<=\b[a-h][1-8]\s?[-–]\s?[a-h])[lI](?![\p{L}\d])/gu,'1').replace(/(?<=["“«][a-h])[lI](?=["”»])/g,'1');
  /* números de jugada y filas que el PDF confundió con letras: «t.h3» es 1.h3, «7.gs» es 7.g5 */
  const N=q=>q.replace(/\s/g,'').replace(/[ltIi]/g,'1').replace(/[sS]/g,'5').replace(/[oO]/g,'0');
  u=u.replace(/(?<![\p{L}\d.–-])((?:\d\s?|[ltIisS]\s?|(?<=[\dlI]\s?)[oO]\s?){1,2})(\s?\.(?:\s?\.\.)?\s?)(?=(?:[RDTAC][a-h1-8]?x?|[a-h]x)?[a-h][1-8sSl](?!\p{L})|0-0)/gu,(_,n,p)=>N(n)+p.replace(/\s/g,'')).replace(/(?<=\d\.(?:\.\.)?(?:[RDTAC]?[a-h]?x)?[a-h])[sS](?!\p{L})/gu,'5').replace(/(?<=[a-h][1-8][+#!?]{0,3} [a-h])[sS](?!\p{L})/gu,'5').replace(/(?<=")([a-h])l(?=")/g,'$11').replace(/(?<=[!?]) (?=[!?](?:\s|$))/g,'');
  u=u.replace(/(?<![\p{L}\d.–-])(\d{1,2})(?=[RDTAC][a-h1-8]?x?[a-h][1-8])/gu,'$1.');
  /* el cuadradito de «única jugada» llega como D o 0; enroques a medias */
  u=u.replace(/(?<=[a-h][2-7][+#]?)[D0](?![\p{L}\d])/gu,'').replace(/(?<=[a-h][18][+#]?)0(?![\p{L}\d])/gu,'').replace(/(?<=0-0)(?=\d{1,2}\s?\.)/g,' ').replace(/(?<=\d\.(?:\.\.)?)0(?=\s+(?:[RDTAC]|[a-h][1-8x]|0-0))/g,'0-0');
  return {t:u,n:C.length}}
/* quita el blanco de alrededor */
function ajusta(im,[a,b,c,d]){const {t,w}=im;let x0=b,x1=a,y0=d,y1=c;for(let y=c;y<d;y++)for(let x=a;x<b;x++)if(t[y*w+x]>105){if(x<x0)x0=x;if(x>=x1)x1=x+1;if(y<y0)y0=y;if(y>=y1)y1=y+1}return x1>x0?[x0,x1,y0,y1]:[a,b,c,d]}
/* grueso del trazo: cuánto mide de ancho, de media, cada raya de tinta */
function trazo(im,l){const {t,w}=im;let n=0,s=0;for(const y of [.18,.28,.38].map(k=>Math.round(l.y-l.t*k))){if(y<0||y>=im.h)continue;let r=0;for(let x=Math.round(l.x0);x<l.x1;x++){if(t[y*w+x]>120)r++;else if(r){if(r<l.t*.3){s+=r;n++}r=0}}}return n>5?s/n/l.t:0}
/* la letra B o N que algunos libros ponen a la izquierda del tablero: la B encierra dos huecos y la N ninguno */
function letraTurno(im,d){const {t,w}=im,n=d.n/8,X0=Math.max(0,d.x-n*1.75|0),X1=d.x-n*.12|0,Y0=d.y|0,Y1=d.y+n*3|0;if(X1-X0<n*.5)return null;
  const W=X1-X0,H=Y1-Y0,V=new Uint8Array(W*H),C=[];const llena=(i0,f)=>{const P=[i0],r=[W,0,H,0,0];V[i0]=1;while(P.length){const i=P.pop(),x=i%W,y=i/W|0;r[0]=Math.min(r[0],x);r[1]=Math.max(r[1],x);r[2]=Math.min(r[2],y);r[3]=Math.max(r[3],y);r[4]++;for(const [a,b] of f?[[1,0],[-1,0],[0,1],[0,-1]]:[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const u=x+a,v=y+b,j=v*W+u;if(u<0||v<0||u>=W||v>=H||V[j]||(t[(v+Y0)*w+u+X0]>95)===f)continue;V[j]=1;P.push(j)}}return r};
  for(let i=0;i<V.length;i++)if(!V[i]&&t[((i/W|0)+Y0)*w+i%W+X0]>95){const r=llena(i,false),a=r[1]-r[0]+1,b=r[3]-r[2]+1;if(b>n*.24&&b<n*.7&&a>n*.2&&a<n*.75)C.push(r);else if(r[4]>n*n*.03)return null}
  if(C.length!==1)return null;const [x0,x1,y0,y1]=C[0];if(x0<2||x1>W-3)return null;
  /* huecos: blanco encerrado dentro de la letra */let h=0;llena(0,true);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*W+x;if(!V[i]&&t[(y+Y0)*w+x+X0]<=95){const r=llena(i,true);if(r[4]>n*n*.004)h++}}
  return h===2?'B':h===0?'N':null}
export function trozos(im,L){
  const A=im.w,H=im.h;let l=lineas(L,A);
  /* los tableros se buscan donde no hay texto: más rápido y sin confusiones */
  const li={t:im.t.slice(),w:A,h:H};let resto=0;if(l.length>6)for(const q of l){const a=Math.max(0,q.x0-3|0),b=Math.min(A,q.x1+4|0),c=Math.max(0,q.y-q.t*.95|0),d=Math.min(H,q.y+q.t*.3|0);if(q.s.replace(/[^\p{L}\d]/gu,'').length<3)continue;for(let y=c;y<d;y++)li.t.fill(0,y*A+a,y*A+b)}
  for(let i=0;i<li.t.length;i+=7)if(li.t[i]>60)resto++;
  const T=resto*7>A*A*.004?tableros(li):[];/* tinta que no es ni texto ni tablero */let suelta=resto;for(const t of T){const m=t.n*.07|0;for(let y=Math.max(0,t.y-m);y<Math.min(H,t.y+t.n+m);y+=1)for(let x=Math.max(0,t.x-m),j=y*A+x,k=j+(7-j%7)%7;k<y*A+Math.min(A,t.x+t.n+m);k+=7)if(li.t[k]>60)suelta--}suelta*=7;const foto=suelta>A*A*.012;const D=T.map(t=>({d:t,x0:t.x,x1:t.x+t.n,y0:t.y,y1:t.y+t.n}));
  const t0=med(l.flatMap(q=>Array(Math.min(60,q.s.length)).fill(q.t)))||A*.018;
  /* rótulos pegados al tablero: a quién le toca, número del diagrama, coordenadas */
  l=l.filter(q=>{for(const d of D){const n=d.d.n/8;if(q.x1>d.x0-n*.2&&q.x0<d.x1+n*.2&&q.y>d.y0&&q.y-q.t*.6<d.y1)return false;
    if(q.y>d.y0-n*.6&&q.y<d.y1+n*.4&&(q.x1<=d.x0+n*.2&&q.x1>d.x0-n*2||q.x0>=d.x1-n*.2&&q.x0<d.x1+n*2)){const s=q.s.trim();if(/^\d{1,3}$/.test(s)&&q.y<d.y0+n*1.5&&!d.num){d.num=+s;return false}if(/^[BNWA]$/.test(s)&&!d.turno){d.turno=s;return false}if(s.length<3)return false}
    if(q.y>d.y1&&q.y<d.y1+n&&/^(?:[a-hA-H1]\s?){6,}$/.test(q.s))return false}return true});
  l=l.filter(q=>{for(const d of D){const n=d.d.n/8;if(q.y<d.y1||q.y-q.t>d.y1+n*1.1||q.x1<d.x0-n*1.3||q.x0>d.x1+n*.3)continue;const s=q.s.trim();if(/^[*✶★\s]{1,7}$/.test(s)){d.dif=s.replace(/\s/g,'').length;return false}if(/^\d(?:\s?\d)?$/.test(s)&&q.x1<d.x0+n*1.4&&!d.num){d.num=+s.replace(/\s/,'');return false}}return true});
  for(const d of D)d.turno||=letraTurno(im,d.d);
  /* el pie de un diagrama: líneas cortas y centradas justo debajo, también si hay varios tableros en fila */
  for(const d of D){let y=d.y1;const cap=[];for(const q of l.slice().sort((a,b)=>a.y-b.y)){if(q.y<y+t0*.3||q.y-y>t0*(cap.length?1.75:2.7))continue;const n=d.d.n,cen=Math.abs((q.x0+q.x1)/2-(d.x0+d.x1)/2)<t0*(D.some(o=>o!==d&&Math.abs(o.y0-d.y0)<n*.3)?3:1.3);if(!cen||q.x1-q.x0>n*.92||q.x0<d.x0-t0*2)break;cap.push(q);y=q.y;if(cap.length>3)break}d.cap=cap;for(const q of cap)l.splice(l.indexOf(q),1)}
  /* cabecera y pie: líneas sueltas pegadas al borde */
  l.sort((a,b)=>a.y-b.y);let num=null;const fuera=(q,v)=>{const s=q.s.trim();if(s.length<70&&(!v||Math.abs(q.y-v.y)>t0*1.1)){const m=/^(\d{1,3})(?!\S)|(?<!\S)(\d{1,3})$/.exec(s);if(m){num=+(m[1]||m[2]);return true}}return false};
  const cab=l.filter(q=>q.y<H*.075),pie=l.filter(q=>q.y>H*.915),ce=l.filter(q=>!cab.includes(q)&&!pie.includes(q));const F=new Set();for(const q of cab)if(fuera(q,ce[0]))F.add(q);for(const q of pie)if(fuera(q,ce.at(-1)))F.add(q);const Y=[...F].map(q=>q.y);l=l.filter(q=>!F.has(q)&&!Y.some(y=>Math.abs(y-q.y)<t0*.5));
  for(const q of [...l,...D.flatMap(d=>d.cap)]){const e=escribe(im,q);q.txt=e.t;q.fig=e.n;q.g=trazo(im,q)}l=l.filter(q=>q.txt&&!/^Ver (?:el )?diagrama (?:siguiente|anterior)\.?$/i.test(q.txt));
  /* «2   El bloqueo»: el número del apartado vuelve con su título */
  for(const q of l.slice())if(/^\d{1,2}(?:\.\d{1,2})?\.?$/.test(q.txt)){const m=l.find(o=>o!==q&&Math.abs(o.y-q.y)<t0*.4&&o.x0>q.x1&&o.x0-q.x1<t0*4);if(m){m.txt=q.txt+' '+m.txt;m.x0=q.x0;l.splice(l.indexOf(q),1)}}
  /* medianil: la vertical que menos líneas cruzan */
  const I=[...l.map(q=>({q,x0:q.x0,x1:q.x1,y0:q.y-q.t,y1:q.y})),...D];if(!I.length)return {b:[],num,foto};
  const X0=Math.min(...I.map(i=>i.x0)),X1=Math.max(...I.map(i=>i.x1));let g=null;for(let x=X0+(X1-X0)*.36;x<X0+(X1-X0)*.64;x+=3){let c=0,a=0,b=0;for(const i of I){if(i.x0<x&&i.x1>x)c+=i.q?1:3;else if(i.x1<=x)a+=i.q?1:3;else b+=i.q?1:3}const v=c-Math.min(a,b)*.02;if(!g||v<g.v)g={x,c,a,b,v}}
  const dos=g&&X1-X0>A*.5&&g.a>=3&&g.b>=3&&g.c<(g.a+g.b)*.3;
  const O=[];if(dos){I.sort((a,b)=>a.y0-b.y0);const cruza=i=>i.x0<g.x-t0&&i.x1>g.x+t0;for(const i of I)i.an=cruza(i);/* un título corto justo encima de un texto ancho va con él */for(let k=I.length-1;k>0;k--){const i=I[k-1],s=I.slice(k).find(o=>o.y0>i.y0+1);if(i.q&&!i.an&&s?.an&&s.y0-i.y1<t0*2.6&&!I.some(o=>o!==i&&!o.an&&o.y0<i.y1&&o.y1>i.y0&&(o.x0>g.x)!==(i.x0>g.x)))i.an=true}let L1=[],R1=[];const echa=()=>{O.push(L1,R1);L1=[];R1=[]};let F1=[];for(const i of I){if(i.an){if(!F1.length)echa();F1.push(i)}else{if(F1.length){O.push(F1);F1=[]}(i.x1<=g.x+t0?L1:R1).push(i)}}if(F1.length)O.push(F1);echa()}else O.push(I);
  /* párrafos dentro de cada columna */
  const gr=med(l.filter(q=>q.g).map(q=>q.g)),B=[];
  for(const C of O){if(!C.length)continue;C.sort((a,b)=>a.y0-b.y0);const q=C.filter(i=>i.q),cx0=med(q.filter((_,k)=>1).map(i=>i.x0)),cx1=q.length?q.map(i=>i.x1).sort((a,b)=>a-b)[q.length*.8|0]:X1,an=cx1-Math.min(cx0,cx1-1),sal=med(q.slice(1).map((i,k)=>i.y1-q[k].y1).filter(d=>d>t0*.8&&d<t0*2))||t0*1.25;let u=null,ult=null;
    for(const i of C){if(i.d){B.push({k:'d',t:i.d,num:i.num,turno:i.turno,dif:i.dif,pie:i.cap.map(q=>q.txt).filter(Boolean).join(' ')||undefined,col:O.indexOf(C)});u=null;ult=i;continue}
      const k=i.q,neg=k.g>gr*1.22&&k.g>0,gran=k.t>t0*1.18,sg=i.x0-cx0>t0*.7,cen=sg&&Math.abs((i.x0+i.x1)/2-(cx0+cx1)/2)<t0*1.2&&i.x1-i.x0<an*.86,co=ult?.q?ult.x1<cx1-t0*2.2:false,hu=ult?i.y1-ult.y1>sal*1.45:false;
      const pie=cen&&ult?.d&&i.y0-ult.y1<t0*2.2||cen&&u?.pie&&!hu;
      const nuevo=!u||hu||gran!==u.gran||neg!==u.neg&&(co||u.neg&&/[\d+#!?]$/.test(u.x)||neg&&/^\d{1,3}\s?[.…]/.test(k.txt))||cen!==u.cen&&!(u.cen&&!co&&!u.pie&&u.n>1&&0)||sg&&!cen&&!u.sg1&&true||!cen&&co&&!/[,\p{Ll}-]$/u.test(u.x);
      /* la partida en negrita no llena las líneas: dos seguidas son el mismo párrafo */
      const sigue=u&&u.neg&&neg&&!hu&&!cen&&!gran&&/[a-h][1-8][+#!?]*$|0-0[+#!?]*$|\d\.(?:\.\.)?$/.test(u.x)&&/^(?:\d{1,3}\s?\.|[RDTAC]?[a-h]?x?[a-h][1-8]|0-0)/.test(k.txt);
      if(nuevo&&!sigue){u={k:'p',x:k.txt,neg,gran,cen,pie,sg1:sg&&!cen,n:1,col:O.indexOf(C),x0:i.x0-cx0,t:k.t/t0,fin:co};B.push(u)}
      else{u.n++;u.sg1=sg&&!cen;const a=u.x;if(/[\u00ad]$/.test(a)||/\p{Ll}[-¬]$/u.test(a)&&/^\p{Ll}/u.test(k.txt))u.x=a.slice(0,-1)+k.txt;else u.x=a+(/[-.(]$/.test(a)&&/^[a-hRDTAC\d]/.test(k.txt)&&/\d[-.]$|\($/.test(a)?'':' ')+k.txt}
      u.ab=!(i.x1<cx1-t0*2.2)&&!/[.:!?]["»”)]?$/.test(u.x);ult=i}}
  /* un esquema con flechas y recuadros no se puede contar como texto: se enseña la página */
  if(B.filter(b=>b.k==='p'&&b.gran&&b.x.length<4).length>3&&!D.length)return {b:[],num,foto:true};
  return {b:B,num,foto:foto&&l.reduce((a,q)=>a+q.s.length,0)<60,sue:Math.round(suelta/A/A*1e4)/1e4,t0,gr}}
