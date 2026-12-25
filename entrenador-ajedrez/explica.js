/* Del análisis de Stockfish a palabras. Regla: cada frase se comprueba con las reglas del juego o con la línea del motor;
   si no se puede demostrar, no se dice. `mia` = la jugada es del alumno (se le habla de tú). */
const NOMP={p:'peones',n:'caballos',b:'alfiles',r:'torres',q:'damas'};
const de_=(t,sq)=>`${el_(t)} de ${sq}`,ye=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' y '+a.at(-1);
const a_=s=>s.startsWith('el ')?'al '+s.slice(3):'a '+s;
const del_=s=>s.startsWith('el ')?'del '+s.slice(3):'de '+s;
const lo_=t=>FEM[t]?'la':'lo';
const otro=c=>c==='w'?'b':'w',pun=s=>s?s[0].toUpperCase()+s.slice(1)+(/[.!?…]$/.test(s)?'':'.'):'';
const jaque=f=>new Chess(f).in_check();
/* ---------- geometría ---------- */
const tabl=fen=>{const o={};fen.split(' ')[0].split('/').forEach((r,i)=>{let x=0;for(const ch of r){if(ch>'0'&&ch<'9'){x+=+ch;continue}o['abcdefgh'[x]+(8-i)]={t:ch.toLowerCase(),c:ch<'a'?'w':'b'};x++}});return o};
const mueve_=(sq,dx,dy)=>{const x=sq.charCodeAt(0)-97+dx,y=+sq[1]+dy;return x<0||x>7||y<1||y>8?null:'abcdefgh'[x]+y};
const DIAG=[[1,1],[1,-1],[-1,1],[-1,-1]],RECT=[[1,0],[-1,0],[0,1],[0,-1]],SALT=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const dirs=t=>t==='b'?DIAG:t==='r'?RECT:t==='q'?[...DIAG,...RECT]:[];
function ataca(T,sq){const p=T[sq];if(!p)return [];if(p.t==='p')return [-1,1].map(d=>mueve_(sq,d,p.c==='w'?1:-1)).filter(Boolean);
  if(p.t==='n')return SALT.map(d=>mueve_(sq,...d)).filter(Boolean);if(p.t==='k')return [...DIAG,...RECT].map(d=>mueve_(sq,...d)).filter(Boolean);
  const r=[];for(const d of dirs(p.t)){let s=sq;while((s=mueve_(s,...d))){r.push(s);if(T[s])break}}return r}
/* en cada dirección de una pieza de largo alcance: primera pieza y la que hay detrás */
function rayos(T,sq){const p=T[sq],r=[];for(const d of dirs(p?.t)){let s=sq,v=[];while((s=mueve_(s,...d))&&v.length<2)if(T[s])v.push(s);if(v.length===2)r.push(v)}return r}
/* ---------- material ---------- */
/* lo que gana quien mueve capturando en sq, con todos los cambios que sigan en esa casilla */
function cambio(fen,sq){const L=legales(fen).filter(m=>m.to===sq&&m.captured);if(!L.length)return 0;
  const m=L.sort((a,b)=>(a.piece==='k'?99:VAL[a.piece])-(b.piece==='k'?99:VAL[b.piece])||(b.promotion==='q')-(a.promotion==='q'))[0],c=new Chess(fen);c.move(m);return Math.max(0,VAL[m.captured]+(m.promotion?VAL[m.promotion]-1:0)-cambio(c.fen(),sq))}
const rinde=(fen,m)=>{const c=new Chess(fen);if(!c.move(m))return 0;return VAL[m.captured]+(m.promotion?VAL[m.promotion]-1:0)-cambio(c.fen(),m.to)};
/* capturas rentables para `c` si le tocara mover (vacío si no se puede preguntar sin romper las reglas) */
function colgadas(fen,c){let f=fen;if(turno(fen)!==c){if(jaque(fen))return [];f=flipT(fen)}const b={};
  for(const m of legales(f))if(m.captured){const v=rinde(f,m);if(v>0&&(!b[m.to]||b[m.to].v<v))b[m.to]={sq:m.to,t:m.captured,v,por:m.piece,de:m.from}}return Object.values(b).sort((x,y)=>y.v-x.v)}
const mate1=(fen,c)=>{let f=fen;if(turno(fen)!==c){if(jaque(fen))return null;f=flipT(fen)}return legales(f).find(m=>m.san.includes('#'))||null};
/* cuentas de una línea para `c`, solo en momentos en que nadie tiene una captura rentable pendiente */
function balance(fen,pv,c,extra=null){
  const ls=juega(fen,pv,12),s=c==='w'?1:-1,m0=mater(fen),e0=extra?VAL[extra]:0,q=[];
  const mia_=[],suya=[];let cor=null,corR=null;const ev=[];
  ls.forEach((m,j)=>{if(m.captured)(m.color===c?mia_:suya).push(m.captured);if(m.promotion){if(m.color===c)cor=m.promotion;else corR=m.promotion}
    ev.push({G:[...mia_],P:[...suya],cor,corR});
    const fin=/#/.test(m.san),t=!fin&&(ls[j+1]?!!ls[j+1].captured||!!ls[j+1].promotion||/\+/.test(m.san):jaque(m.fen)||colgadas(m.fen,turno(m.fen)).some(x=>x.v>=1));if(!t)q.push({j,g:(mater(m.fen)-m0)*s+e0})});
  if(!q.length)return {g:null,ls};const g=q.at(-1).g;const T=Math.min(2,Math.abs(g)),sg=Math.sign(g);
  // primer momento tranquilo en que ya está lo principal y no se devuelve después
  let i=q.length-1;if(T)i=q.findIndex((x,n)=>x.g*sg>=T&&q.slice(n).every(y=>y.g*sg>=Math.max(T,x.g*sg-1)));else for(let j=i;j>=0&&q[j].g===0;j--)i=j;
  const x=ev[q[i].j],G=[...(extra?[extra]:[]),...x.G],P=[...x.P];
  // un peón al final de una línea larga no explica nada: se cuenta, pero no se usa como motivo
  return {g,k:q[i].j,lejos:q[i].j>(Math.abs(g)<2?5:7),da:entrega(ls,q[i].j,Math.abs(g)<2),G,P,cor:x.cor,corR:x.corR,ls,...neto(G,P)};
}
/* ¿la pieza más valiosa que cae en la línea la puso ahí su propio dueño, sin capturar nada? (entrega para retrasar algo peor) */
function entrega(ls,k,leve=false){let x=null;for(let j=1;j<=k;j++)if(ls[j]?.captured&&(!x||VAL[ls[j].captured]>VAL[x.m.captured]))x={m:ls[j],a:ls[j-1]};return x&&(VAL[x.m.captured]>=3||leve)&&x.a.to===x.m.to&&!x.a.captured&&(leve||ls.indexOf(x.m)>=2)?x:null}
function neto(G,P){const a=[...G],b=[...P],quita=f=>{for(let i=a.length-1;i>=0;i--){const j=b.findIndex(y=>f(a[i],y));if(j>=0){a.splice(i,1);b.splice(j,1)}}};quita((x,y)=>x===y);quita((x,y)=>VAL[x]===VAL[y]);return {ga:a,pe:b}}
const cuenta=a=>{const o={};a.forEach(t=>o[t]=(o[t]||0)+1);return ye(['q','r','b','n','p'].filter(t=>o[t]).map(t=>o[t]>1?`${['','','dos','tres','cuatro'][o[t]]||o[t]} ${NOMP[t]}`:`${FEM[t]?'una':'un'} ${NOM[t]}`))};
/* «un caballo», «la calidad», «una torre a cambio de un alfil» */
const trato=(g,p)=>g.length===1&&p.length===1&&g[0]==='r'&&'nb'.includes(p[0])?`la calidad (torre por ${NOM[p[0]]})`:cuenta(g)+(p.length?` a cambio de ${cuenta(p)}`:'');
const hasta=(fen,ls,k)=>numera(fen,ls.slice(0,Math.min(ls.length,k+1)));

/* ---------- qué consigue una jugada ---------- */
/* piezas valiosas que ataca de verdad la pieza de sq (le toca mover al rival) */
function blancos(fenT,sq){const T=tabl(fenT),p=T[sq];if(!p)return [];const f=jaque(fenT)?null:flipT(fenT),r=[];
  for(const x of ataca(T,sq)){const y=T[x];if(!y||y.c===p.c)continue;if(y.t==='k'){r.push({t:'k',sq:x});continue}
    if(f){const m=legales(f).find(m=>m.from===sq&&m.to===x);if(m&&rinde(f,m)>0)r.push({t:y.t,sq:x})}
    else if(VAL[y.t]>VAL[p.t]||(y.t!=='p'&&!Object.keys(T).some(z=>T[z].c===y.c&&z!==x&&ataca(T,z).includes(x))))r.push({t:y.t,sq:x})}
  return r.sort((a,b)=>(b.t==='k')-(a.t==='k')||VAL[b.t]-VAL[a.t])}
const nomb=x=>x.t==='k'?'el rey':de_(x.t,x.sq);
/* táctica de la jugada B, solo si la línea la confirma con la captura */
function tactica(fen,ls,k){
  const B=ls[0],c=B.color,T0=tabl(fen),T1=tabl(B.fen),A=ataca(T1,B.to).filter(x=>T1[x]&&T1[x].c!==c);
  // capturas posteriores de c, con la casilla que ocupaba la víctima tras B
  let v=null;for(let j=2;j<=k;j+=2){const m=ls[j];if(!m||!m.captured)continue;let o=m.to;for(let i=j-1;i>0;i-=2)if(ls[i].to===o)o=ls[i].from;
    if(T1[o]&&T1[o].c!==c&&(!v||VAL[m.captured]>VAL[v.t]))v={t:m.captured,sq:m.to,o,quieta:o===m.to,j,m}}
  if(!v||VAL[v.t]<1)return null;
  let pos=B.to,sigue=true;for(let j=2;j<v.j;j+=2)if(ls[j].from===pos){pos=ls[j].to;sigue=false}
  // pieza de largo alcance propia que B destapa contra algo que se puede ganar
  const ab=(()=>{const f=jaque(B.fen)?null:flipT(B.fen);if(!f)return null;for(const m of legales(f))if(m.captured&&m.from!==B.to&&dirs(m.piece).length&&T0[m.from]&&ataca(T1,m.from).includes(m.to)&&!ataca(T0,m.from).includes(m.to)&&VAL[m.captured]>1&&rinde(f,m)>0)return m;return null})();
  const misma=v.m.from===B.to&&sigue,bl=blancos(B.fen,B.to);
  if(misma&&v.quieta&&bl.length>1&&bl.some(x=>x.sq===v.o))return {n:'Ataque doble',t:`ataca a la vez ${ye(bl.slice(0,3).map(x=>a_(nomb(x))))}`,v};
  for(const [x,y] of rayos(T1,B.to)){const X=T1[x],Y=T1[y];if(X.c===c||Y.c===c)continue;
    if(misma&&v.o===y&&ls.slice(1,v.j).some(m=>m.from===x)&&(X.t==='k'||VAL[X.t]>=VAL[Y.t])&&X.t!=='p')return {n:'Enfilada',t:`ataca ${a_(nomb({t:X.t,sq:x}))} y, cuando se aparta, cae ${de_(Y.t,y)}`,v};
    if(v.o===x&&v.quieta&&v.t!=='p'&&(Y.t==='k'||VAL[Y.t]>VAL[X.t]))return {n:'Clavada',t:`clava ${de_(X.t,x)} contra ${nomb({t:Y.t,sq:y})}`,v}}
  const Q=T1[v.m.from];
  if(Q&&v.quieta&&v.m.from!==B.to&&dirs(Q.t).length&&ataca(T1,v.m.from).includes(v.o)&&T0[v.m.from]&&!ataca(T0,v.m.from).includes(v.o))
    return {n:'Ataque a la descubierta',t:`abre el ataque ${del_(de_(Q.t,v.m.from))} sobre ${de_(v.t,v.o)}${bl.some(x=>x.sq!==v.o)?` y a la vez ataca ${a_(nomb(bl.find(x=>x.sq!==v.o)))}`:''}`,v};
  if(B.captured&&v.quieta&&T0[B.to]&&ataca(T0,B.to).includes(v.o)&&VAL[v.t]>1)return {n:'Eliminar al defensor',t:`elimina una pieza que defendía ${de_(v.t,v.o)}`,v};
  if(v.quieta&&A.includes(v.o)&&!ataca(T0,B.from).includes(v.o)&&VAL[v.t]>1)return {n:'Material en pocas jugadas',t:`ataca ${a_(de_(v.t,v.o))}${ab&&ab.to!==v.o?` y a la vez abre el ataque ${del_(de_(ab.piece,ab.from))} sobre ${de_(ab.captured,ab.to)}`:''}`,v};
  return null;
}
const descub=B=>/[+#]/.test(B.san)&&!ataca(tabl(B.fen),B.to).some(x=>{const p=tabl(B.fen)[x];return p&&p.t==='k'&&p.c!==B.color})&&!/^O-O/.test(B.san);
const pasado=(T,sq)=>{const p=T[sq];if(p?.t!=='p')return false;const d=p.c==='w'?1:-1;for(const dx of [-1,0,1])for(let s=mueve_(sq,dx,d);s;s=mueve_(s,0,d))if(T[s]&&T[s].t==='p'&&T[s].c!==p.c)return false;return true};
const sinSacar=(T,c)=>['b','c','f','g'].map(x=>x+(c==='w'?1:8)).filter(s=>T[s]&&T[s].c===c&&T[s].t===('cf'.includes(s[0])?'b':'n')).length;
const rutaRey=(T,c)=>Object.keys(T).find(s=>T[s].t==='k'&&T[s].c===c);
const centro=s=>Math.max(Math.abs(s.charCodeAt(0)-100.5),Math.abs(+s[1]-4.5));
const recap=(prev,B)=>prev&&prev.captured&&B.captured&&prev.to===B.to?prev:null;
/* Qué consigue la mejor jugada: frase sin sujeto y sin posesivos ("gana el caballo de e5"), o '' si no hay nada demostrable.
   o.prev: jugada anterior; o.am: análisis de lo que haría el rival si pudiera mover otra vez */
function porque(fen,ev,o={}){return logro(fen,ev,o).t}
/* si la jugada captura algo, la frase siempre lo dice */
function logro(fen,ev,o={}){const l=logro0(fen,ev,o),B=juega(fen,ev?.pv,1)[0];
  if(l.t&&B?.captured&&!l.t.includes(B.to)&&!/mate en|jaque mate|única|tablas|equilibrio/.test(l.t))l.t=`captura ${de_(B.captured,B.to)} y ${l.t.replace(/^captura y /,'')}`;return l}
function logro0(fen,ev,{prev=null,am=null}={}){
  const r=(t,n='',x={})=>({t,n,...x}),pv=ev?.pv||[],Z=ev&&balance(fen,pv,turno(fen)),ls=Z?Z.ls:[],B=ls[0];if(!B)return r('');
  const c=B.color,riv=otro(c),T0=tabl(fen),T1=tabl(B.fen),corta=k=>hasta(fen,ls,k);
  if(B.san.includes('#'))return r('es jaque mate','mate');
  if(ev.mate!=null&&(ev.mate>0)===(c==='w'))return r(`fuerza el mate en ${Math.abs(ev.mate)}${ls.at(-1).san.includes('#')&&ls.length<8?`: ${corta(ls.length-1)}`:''}`,'mate');
  if(legales(fen).length===1)return r('es la única jugada legal','unica');
  if(ev.mate!=null){const n=Math.abs(ev.mate);return r(n<=2?'solo retrasa el mate: ya no hay defensa':`es lo que más retrasa el mate (en ${n})`,'defensa')}
  if(ev.cp===0&&!(Z.g>=1&&!Z.lejos)&&mater(fen)*(c==='w'?1:-1)<=-2)return r('mantiene el equilibrio (0,0) a pesar del material de menos','tablas');
  if(new Chess(B.fen).in_draw())return r('consigue tablas','tablas');
  const g=Z.g,rc=recap(prev,B),av=(ev.cp||0)*(c==='w'?1:-1);
  if(rc){const l=!legales(B.fen).some(x=>x.to===B.to),e=VAL[B.captured]-VAL[rc.captured];
    return r(`recaptura en ${B.to}`+(g!=null&&g-VAL[rc.captured]>=1&&l&&e>=1?` y sale ganando: ${cuenta([B.captured])} por ${cuenta([rc.captured])}`:g!=null&&g>=VAL[rc.captured]?` y recupera ${el_(rc.captured)}`:rc.captured===B.captured&&B.captured!=='p'?`: ${NOM[B.captured]} por ${NOM[B.captured]}`:''),'recaptura')}
  if(B.promotion)return r(`corona ${B.promotion==='q'?'una dama':'un'+(FEM[B.promotion]?'a ':' ')+NOM[B.promotion]}${B.captured?` capturando ${de_(B.captured,B.to)}`:''}`,'corona',{g});
  const TH=(()=>{const h=ev.th;if(!h?.pv?.length||jaque(B.fen))return '';const f=flipT(B.fen),A=balance(f,h.pv,c),x=A.ls[0];if(!x)return '';if(h.mate!=null&&(h.mate>0)===(c==='w'))return Math.abs(h.mate)===1?`amenaza mate con ${san(x.san)}`:`amenaza mate en ${Math.abs(h.mate)} empezando por ${san(x.san)}`;return A.g>=2&&!A.lejos&&!A.da&&A.ga.length&&A.g>(g||0)?`amenaza ganar ${trato(A.ga,A.pe)} con ${san(x.san)}`:''})();
  const va=g>=1&&!Z.lejos&&!Z.da,tac=va?tactica(fen,ls,Z.k):null;
  if(va&&!Z.pe.length&&!Z.ga.length&&Z.cor)return r(`acaba coronando: ${corta(Z.k)}`,'corona',{g});
  if(va&&Z.ga.length){
    const T=trato(Z.ga,Z.pe),cor=Z.cor?' y corona':'';
    if(B.captured){
      const libre=!legales(B.fen).some(x=>x.to===B.to);
      if(libre&&Z.k<=1&&!Z.pe.length&&g===VAL[B.captured])return r(`captura gratis ${de_(B.captured,B.to)}: nadie puede recapturar`,'gratis',{g,sq:B.to});
      if(tac)return r(`captura ${de_(B.captured,B.to)}, ${tac.t} y gana ${T} con ${corta(Z.k)}`,tac.n,{g});
      if(Z.k===0&&!Z.pe.length)return r(`gana ${de_(B.captured,B.to)}`,'captura',{g});
      return r(`captura ${de_(B.captured,B.to)} y sale ganando ${T}${cor}: ${corta(Z.k)}`,'captura',{g});
    }
    if(tac?.n==='Enfilada'&&Z.ga.length===1&&!Z.pe.length)return r(`${tac.t}: ${corta(Z.k)}`,tac.n,{g});
    if(tac)return r(`${tac.t} y gana ${T}: ${corta(Z.k)}`,tac.n,{g});
    if(descub(B))return r(`da jaque a la descubierta y gana ${T}: ${corta(Z.k)}`,'Ataque a la descubierta',{g});
    return r(`gana ${T}${cor}: ${corta(Z.k)}`,'linea',{g});
  }
  if(g>=1&&Z.da&&TH)return r(TH,'amenaza',{g});
  // defensa: mate en una, piezas que estaban colgando
  const m1=!jaque(fen)&&mate1(fen,riv);if(m1&&!legales(B.fen).some(m=>m.san.includes('#')))return r(`evita el mate de ${san(m1.san)}`,'defensa');
  if(jaque(fen)){const p=B.piece==='k'?'aparta el rey del jaque':B.captured?`captura ${de_(B.captured,B.to)} y quita el jaque`:'tapa el jaque';return r(p,'jaque')}
  const amz=mate1(B.fen,c),tras=amz?` y amenaza mate con ${san(amz.san)}`:'';
  if(B.captured){const dio=ls[1]&&ls[1].to===B.to&&ls[1].captured;
    if(dio&&ls[1].captured===B.captured||dio&&VAL[ls[1].captured]===VAL[B.captured]){
      const q=B.captured===ls[1].captured?`cambia ${B.captured==='p'?'peones':NOMP[B.captured]} en ${B.to}`:`cambia ${el_(ls[1].captured)} por ${de_(B.captured,B.to)}`;
      return r(q+(av>=300&&B.captured!=='p'&&(mater(fen)*(c==='w'?1:-1))>=2?', que conviene cuando llevas ventaja de material'.replace('llevas','hay'):''),'cambio')}
    return r(`captura ${de_(B.captured,B.to)}${tras||(TH?' y '+TH:'')}`,'captura');
  }
  const col=colgadas(fen,riv),col1=(jaque(B.fen)?[]:legales(B.fen).filter(m=>m.captured).map(m=>({sq:m.to,v:rinde(B.fen,m)}))),segura=s=>!jaque(B.fen)&&!col1.some(x=>x.sq===s&&x.v>0);
  const h=col.find(x=>x.v>=1&&(x.sq===B.from?segura(B.to):segura(x.sq)));
  if(h&&h.sq===B.from)return r(`pone a salvo ${de_(h.t,h.sq)}, que estaba en peligro`+tras,'defensa');
  if(h&&T1[h.sq])return r((B.captured?`captura y además `:/^O-O/.test(B.san)?'enroca y además ':'')+`${ataca(T1,B.to).includes(h.sq)&&!ataca(T0,B.from).includes(h.sq)?'defiende':'deja a salvo'} ${de_(h.t,h.sq)}, que estaba en peligro`+tras,'defensa');
  if(TH&&!/^O-O/.test(B.san))return r(TH,'amenaza');
  if(amz)return r(`amenaza mate con ${san(amz.san)}`,'amenaza');
  if(/^O-O/.test(B.san))return r('enroca: pone el rey a salvo y activa la torre','plan');
  // la amenaza del rival, si el motor la vio y la jugada la impide o la estropea
  if(am&&am.pv?.length&&!jaque(fen)){const f=flipT(fen),A=balance(f,am.pv,riv),x=A.ls[0];
    if(x&&A.g>=2&&A.ga.length&&!legales(B.fen).some(m=>m.from===x.from&&m.to===x.to))return r(`impide ${san(x.san)}, que ganaba ${trato(A.ga,A.pe)}`,'defensa')}
  // hechos de posición, de más a menos concreto
  const bl=jaque(B.fen)?[]:blancos(B.fen,B.to).filter(x=>x.t!=='k'&&!ataca(T0,B.from).includes(x.sq));
  if(bl.length&&segura(B.to))return r(`ataca ${ye(bl.slice(0,2).map(x=>a_(nomb(x))))}`,'amenaza');
  if(B.piece==='p'&&pasado(T1,B.to)&&(c==='w'?+B.to[1]>=5:+B.to[1]<=4))return r('avanza un peón pasado: ningún peón rival puede frenarlo','plan');
  if(/\+/.test(B.san)&&bl.length<1)return r(descub(B)?'da jaque a la descubierta':'da jaque y obliga a responder','jaque');
  const nf=(fen.split(' ')[0].match(/[nbrqNBRQ]/g)||[]).length;
  if(B.piece==='k'&&nf<=6&&centro(B.to)<centro(B.from))return r('acerca el rey al centro, que en el final es una pieza más','plan');
  const ini=c==='w'?'1':'8',nj=+fen.split(' ')[5];
  if('nb'.includes(B.piece)&&B.from[1]===ini&&sinSacar(T1,c)<sinSacar(T0,c))return r(`saca ${el_(B.piece)} de su casilla inicial`,'plan');
  if(B.piece==='p'&&nj<=12&&'de'.includes(B.to[0])&&'45'.includes(B.to[1]))return r('ocupa el centro con un peón','plan');
  if(B.piece==='r'){const col_=s=>Object.keys(T1).filter(x=>x[0]===s[0]&&T1[x].t==='p'),a=col_(B.to);if(B.from[0]!==B.to[0]&&!a.some(x=>T1[x].c===c)&&col_(B.from).some(x=>T1[x].c===c))return r(a.length?`lleva la torre a la columna ${B.to[0]}, donde no la frena ningún peón propio`:`lleva la torre a la columna ${B.to[0]}, que está abierta`,'plan')}
  if('nbrq'.includes(B.piece)){const n0=ataca(T0,B.from).filter(x=>T0[x]?.c!==c).length,n1=ataca(T1,B.to).filter(x=>T1[x]?.c!==c).length;if(n1>=n0+3)return r(`amplía el alcance ${del_(el_(B.piece))}: de ${n0} a ${n1} casillas`,'plan')}
  if(B.piece==='p'&&nj<=15){for(const s of ['c','f'].map(x=>x+ini))if(T0[s]?.t==='b'&&T0[s].c===c&&!ataca(T0,s).some(x=>!T0[x])&&ataca(T1,s).some(x=>!T1[x]))return r(`abre paso al alfil de ${s}`,'plan')}
  return r('');
}

/* ---------- cómo está la partida, en palabras ---------- */
const nivelV=(ev,c)=>{if(ev.term!=null)return ev.term===50?0:(ev.term===100)===(c==='w')?5:-5;const s=c==='w'?1:-1;if(ev.mate!=null)return ev.mate*s>0?5:-5;const v=ev.cp*s;return v>=500?4:v>=250?3:v>=120?2:v>=50?1:v>-50?0:v>-120?-1:v>-250?-2:v>-500?-3:-4};
function estado(a,b,c,mia){
  const v0=(p,q)=>mia?p:q,x=nivelV(a,c),y=nivelV(b,c),S=mia?'':'El rival ',E=mia?'estabas':'estaba',ES=mia?'estás':'está',Q=mia?'sigues':'sigue';
  const n=v=>({5:'con mate forzado',4:'ganando',3:'ganando',2:'bastante mejor',1:'algo mejor',0:'en igualdad','-1':'algo peor','-2':'bastante peor','-3':'perdiendo','-4':'perdiendo','-5':'con mate en contra'}[v]);
  if(x<0&&(x===y||(x<=-3&&y<=-3&&y>-5)))return pun(`${mia?'Ya':'El rival ya'} ${E} ${n(x)} y ahora más todavía (${evTxt(a)} a ${evTxt(b)})`);
  if(x===y||(x>=3&&y>=3))return pun(`${S}${Q} ${x>=3?'ganando':n(y)}, pero ${x>0&&y>0?'con menos margen':v0('has cedido','ha cedido')+' algo de terreno'} (${evTxt(a)} a ${evTxt(b)})`);
  return pun(`${S}${E} ${n(x)} y ahora ${ES} ${n(y)} (${evTxt(a)} a ${evTxt(b)})`);
}

/* ---------- por qué falla una jugada ---------- */
/* d={fen,mv,a,b,mia,prev,am}. Devuelve tema (para agrupar), que (qué ha pasado), mejor, estado, texto (todo junto) y pista */
function motivo({fen,mv,a,b,mia=true,prev=null,am=a.am||null}){
  const c=mv.color,riv=otro(c),s=c==='w'?1:-1,fT=mv.fen,v=(x,y)=>mia?x:y;
  const LB=balance(fen,a.pv,c),B=LB.ls[0],vivo=b&&b.pv&&b.term==null,LR=vivo?balance(fT,b.pv,c,mv.captured||null):{g:null,ls:[]},R=LR.ls[0];
  const nB=B?san(B.san):'',nR=R?san(R.san):'',L=logro(fen,a,{prev,am});
  const EST=estado(a,b,c,mia),mej=B?`Mejor era ${nB}${L.t?': '+L.t:LB.ls.length>2?'. La idea del motor es '+hasta(fen,LB.ls,2):''}.`:'';
  const PI={cap:'Hay una captura buena. Compara todas las que tienes.',col:'Antes de mover, mira qué piezas tuyas están atacadas.',mat:'Hay mate. Mira primero todos los jaques.',rey:'Tu rey está en peligro. Busca cómo protegerlo.',dob:'Busca una jugada que ataque dos cosas a la vez.',cal:'Busca la jugada más forzada: jaques, capturas y amenazas.',riv:'Piensa en la respuesta más incómoda del rival.',pos:'No hay táctica directa. Busca la jugada que más mejora tus piezas o tu rey.'};
  const piB=/mate/.test(L.n)?PI.mat:L.n==='Ataque doble'?PI.dob:B&&B.captured&&L.g>=1?PI.cap:L.g>=1?PI.cal:null;
  const o=(tema,que,pista,mejor=mej,est=EST,falta=false)=>({tema,que:pun(que),mejor,estado:est,falta,pista:pista||PI.pos,texto:[pun(que),mejor,est].filter(Boolean).join(' ')});
  const mA=a.mate!=null&&a.mate*s>0,mAc=a.mate!=null&&a.mate*s<0,mB=b.mate!=null&&b.mate*s<0;
  const lineaMate=()=>LR.ls.length&&LR.ls.at(-1).san.includes('#')?hasta(fT,LR.ls,99):nR;
  if(b.term===50&&nivelV(a,c)>0){const x=new Chess(fT);return o('Tablas regaladas',x.in_stalemate()?`${v('Dejas','Deja')} al rey rival sin jugadas legales y sin jaque: es ahogado, tablas`:x.insufficient_material()?'Ya no queda material para dar mate: tablas':x.in_threefold_repetition()?'La posición se repite por tercera vez: tablas':'Esa jugada termina la partida en tablas',piB||'Con ventaja, comprueba que el rival conserve alguna jugada.')}
  const calla=mA&&mB;
  // lo que contesta el rival, si se come una pieza o gana algo: no se puede callar aunque el motivo principal sea otro
  const ademas=()=>{const l=R?logro(fT,b,{prev:mv}):null;return l&&l.t&&(VAL[R.captured]>=3||l.g>=1||l.n==='mate')?`. ${v('El rival responde','Puedes responder')} ${nR}, que ${l.t}`:''};
  if(mB&&!mAc)return o('Mate permitido',`${v('Permites','El rival permite')} mate en ${Math.abs(b.mate)}: ${lineaMate()}`+(calla?`. Y además ${v('tenías','tenía')} mate en ${Math.abs(a.mate)}`:''),calla?PI.mat:PI.rey);
  if(mA&&!(b.mate!=null&&b.mate*s>0)&&b.term==null&&(Math.abs(a.mate)<=5||nivelV(b,c)<3))return o('Mate que no viste',`${v('Tenías','El rival tenía')} mate en ${Math.abs(a.mate)} y se escapa${ademas()}`,PI.mat,undefined,undefined,true);
  const pg=LR.g,gg=LB.g,dif=pg!=null&&gg!=null?gg-pg:null,cae=(a.cp!=null&&b.cp!=null)?(a.cp-b.cp)*s:null;
  // capturar lo correcto con la pieza equivocada
  if(B&&B.captured&&mv.captured&&B.to===mv.to&&B.piece!==mv.piece)
    return o('Captura con la pieza equivocada',`${v('Capturas','El rival captura')} en ${mv.to} con ${el_(mv.piece)} y convenía hacerlo con ${el_(B.piece)}${ademas()}`,'Si puedes capturar con varias piezas, mira qué deja sin vigilar cada una.');
  // recaptura olvidada: el rival acaba de capturar y se podía devolver
  if(prev&&prev.captured&&B&&B.captured&&B.to===prev.to&&mv.to!==prev.to&&dif>=1&&gg>=1&&!(pg<=-2&&R&&R.captured&&VAL[R.captured]>1)){
    if(VAL[B.captured]>VAL[prev.captured])return o('Captura que no viste',`${v('El rival acaba','Acabas')} de dejar ${el_(B.captured)} en ${B.to} al capturar ${el_(prev.captured)}, y ${v('no '+lo_(B.captured)+' capturas','el rival no '+lo_(B.captured)+' captura')}${ademas()}`,PI.cap,undefined,undefined,true);
    return o('Recaptura olvidada',`${v('El rival acaba','Acabas')} de capturar en ${prev.to} y ${v('no recapturas','el rival no recaptura')}: ${v('te quedas','se queda')} sin ${cuenta([prev.captured])}${ademas()}`,PI.cap)}
  if(R&&pg!=null&&pg<=-1&&!LR.lejos&&!LR.da&&(dif==null||dif>=1)&&LR.pe.length){
    const P=trato(LR.pe,LR.ga)+(LR.corR?` y ${v('el rival corona','coronas')}`:''),ya=gg!=null&&gg<=-1&&LB.pe.length&&!LB.da&&!LB.lejos&&(a.mate!=null||a.cp*s<=gg*50),T0=tabl(fen),T1=tabl(fT),lin=hasta(fT,LR.ls,LR.k);
    const pierde=ya?`Ya había que perder ${trato(LB.pe,LB.ga)}, pero así ${v('pierdes','pierde')} más: ${P}`:`${v('Pierdes','El rival pierde')} ${P}`;
    // si la cuenta es de un peón y la caída es mucho mayor, el peón no lo explica todo
    // ¿y si recapturo? solo si el motor lo ha mirado
    const rcp=(()=>{const x=b.rc;if(!x?.pv?.length||!R.captured)return '';const m=juega(R.fen,[x.u])[0];if(!m)return '';const f=juega(m.fen,x.pv,1)[0],l=logro(m.fen,x,{prev:m}).t;return f?`. Recapturar con ${san(m.san)} no ${v('te ','')}arregla nada: sigue ${san(f.san)}${l?', que '+l:''}`:''})();
    const nota=rcp+(cae>=250&&dif<=1?'. Y no es solo ese material: la posición también queda bastante peor':'');
    const fin=(tema,x,p)=>o(tema,x+nota,p||PI.riv);
    const amz=am&&am.pv?.length&&am.pv[0]===b.pv[0]&&mv.to!==R.to&&!jaque(fen)&&(A=>A.g>=1&&!A.lejos)(balance(flipT(fen),am.pv,riv));
    if(R.captured&&LR.pe.includes(R.captured)||R.captured&&VAL[R.captured]>=3&&LR.k<=2){
      const libre=!legales(R.fen).some(x=>x.to===R.to),cola=libre&&LR.k<=1&&LR.pe.length===1&&!LR.ga.length?` con ${nR} y ${v('no puedes','no puede')} recapturar`:` con ${lin}`;
      if(R.to===mv.to){
        if(mv.captured){return fin('Cambio malo',`${v('Capturas','El rival captura')} ${de_(mv.captured,mv.to)}, pero ${v('el rival recaptura y la cuenta sale mal','puedes recapturar y la cuenta le sale mal')}. ${pierde}${LR.k>0?` (${lin})`:` con ${nR}`}`,PI.cap===piB?PI.cap:'Cuenta el cambio entero: qué capturas y qué te capturan después.')}
        return fin('Pieza sin defensa',`${v('Pones','El rival pone')} ${el_(R.captured)} en ${R.to}, donde ${v('el rival','')}${v(' ','')}${v(lo_(R.captured)+' captura','puedes capturar'+lo_(R.captured))}. ${pierde}${cola}`,PI.col)}
      const era=T0[R.to]&&T0[R.to].c===c&&T0[R.to].t===R.captured,antes=era&&!jaque(fen)?colgadas(fen,riv).find(x=>x.sq===R.to):null;
      const pza=de_(R.captured,R.to);
      if(antes)return fin('Pieza sin defensa',`${pun(pza).slice(0,-1)} ya estaba en peligro y ${v('no lo resuelves','el rival no lo resuelve')}. ${pierde}${cola}`,PI.col);
      if(era&&ataca(T0,mv.from).includes(R.to)&&!ataca(T1,mv.to).includes(R.to))return fin('Pieza sin defensa',`Al mover ${de_(mv.piece,mv.from)} ${v('dejas','el rival deja')} de defender ${pza}. ${pierde}${cola}`,PI.col);
      if(era&&T0[R.from]&&dirs(T0[R.from].t).length&&!ataca(T0,R.from).includes(R.to)&&ataca(T1,R.from).includes(R.to))return fin('Línea abierta',`Al mover ${de_(mv.piece,mv.from)} se abre el camino de ${de_(T0[R.from].t,R.from)} hacia ${pza}. ${pierde}${cola}`,'Mira qué hay detrás de la pieza que vas a mover.');
      const tapa=era&&Object.keys(T0).find(x=>T0[x].c===c&&x!==mv.from&&T1[x]&&ataca(T0,x).includes(R.to)&&!ataca(T1,x).includes(R.to));
      if(tapa)return fin('Pieza sin defensa',`Con ${el_(mv.piece)} en ${mv.to} ${v('tapas','el rival tapa')} la defensa que ${de_(T1[tapa].t,tapa)} daba ${a_(pza)}. ${pierde}${cola}`,PI.col);
      return fin(LR.k<=1?'Pieza sin defensa':'Material en pocas jugadas',`${v('El rival captura','Puedes capturar')} ${pza}. ${pierde}${cola}`,PI.col)}
    const tac=tactica(fT,LR.ls,LR.k);
    if(tac)return fin(tac.n,`${amz?v('El rival ya amenazaba','Ya amenazabas')+' '+nR+', que':v('Permites','El rival permite')+' '+nR+', que'} ${R.captured&&!tac.t.includes(R.to)?`captura ${de_(R.captured,R.to)} y `:''}${tac.t}. ${pierde}: ${lin}`,tac.n==='Ataque doble'?'Mira qué casillas puede usar el rival para atacar dos cosas a la vez.':PI.riv);
    return fin('Material en pocas jugadas',`${amz?`${v('El rival ya amenazaba','Ya amenazabas')} ${nR} y ${v('no lo evitas','el rival no lo evita')}. `:''}${pierde}: ${lin}`,PI.riv)}
  if(B&&L.g>=1&&gg>=1&&!LB.lejos&&!LB.da&&(dif==null||dif>=1||(gg>=2&&LB.k<=2))){
    const tema=['Ataque doble','Clavada','Enfilada','Ataque a la descubierta','Eliminar al defensor'].includes(L.n)?L.n:B.captured?'Captura que no viste':L.n==='corona'?'Coronación':'Material en pocas jugadas';
    const nota=cae>=250&&dif<=1?`. ${v('Dejas','El rival deja')} pasar ese material y además la posición queda bastante peor`:'';
    return o(tema,`${v('Dejas pasar','El rival deja pasar')} la ocasión de ganar material${ademas()||nota}`,piB||PI.cal,undefined,undefined,true)}
  // coronación del rival dentro de la línea
  if(LR.corR&&!LB.corR)return o('Coronación',`${v('El rival consigue','Consigues')} coronar un peón: ${hasta(fT,LR.ls,LR.ls.findIndex(m=>m.promotion&&m.color===riv))}`,'Cuenta las jugadas que le faltan al peón pasado del rival.');
  // sin material de por medio: hechos comprobables de la jugada y de la respuesta
  const H=[],T0=tabl(fen),T1=tabl(fT),cr=f=>f.split(' ')[2].replace(c==='w'?/[kq-]/g:/[KQ-]/g,''),rey=rutaRey(T0,c),nj=+fen.split(' ')[5];
  if(cr(fen)&&!cr(fT)&&!/^O-O/.test(mv.san))H.push(`${v('pierdes','el rival pierde')} el derecho a enrocar`);
  else if(B&&/^O-O/.test(B.san)&&!/^O-O/.test(mv.san))H.push(`${v('dejas tu rey','el rival deja su rey')} sin enrocar`);
  if(mv.piece==='p'&&'abcfgh'.includes(rey[0])&&rey[1]===(c==='w'?'1':'8')&&Math.abs(rey.charCodeAt(0)-mv.from.charCodeAt(0))<=1&&Math.abs(+mv.from[1]-+rey[1])<=2&&!cr(fen))H.push(`${v('mueves','el rival mueve')} un peón que protegía ${v('tu','su')} rey`);
  if(mv.piece!=='p'&&mv.piece!=='k'&&nj<=12&&sinSacar(T0,c)>=2&&sinSacar(T1,c)===sinSacar(T0,c)&&B&&sinSacar(tabl(B.fen),c)<sinSacar(T0,c))H.push(`${v('gastas','el rival gasta')} una jugada en ${el_(mv.piece)} con ${sinSacar(T0,c)} piezas menores aún sin sacar`);
  else if(mv.piece==='q'&&nj<=8&&sinSacar(T0,c)>=3)H.push(`${v('sacas','el rival saca')} la dama antes que las demás piezas`);
  if(mv.piece==='n'&&'ah'.includes(mv.to[0])&&!mv.captured){const n=ataca(T1,mv.to).length,n0=ataca(T0,mv.from).length;if(n<n0)H.push(`el caballo se va a la banda y controla menos casillas (de ${n0} a ${n})`)}
  if(mv.captured&&mv.piece==='p'){const f=x=>Object.keys(T1).filter(q=>T1[q].t==='p'&&T1[q].c===c&&q[0]===x).length;if(f(mv.to[0])>1)H.push(`${v('doblas tus','el rival dobla sus')} peones en la columna ${mv.to[0]}`)}
  const damas=l=>l.some((m,j)=>j<4&&m.captured==='q')&&l.filter((m,j)=>j<5&&m.captured==='q').length===2;
  if(damas([mv,...LR.ls])&&!damas(LB.ls)&&(a.cp||0)*s<250)H.push('se cambian las damas, y a Stockfish aquí le conviene más mantenerlas'.replace('a Stockfish aquí le conviene más mantenerlas','según Stockfish aquí convenía mantenerlas'));
  const LL=vivo?logro(fT,b,{prev:mv}):{t:''},come=R&&R.captured&&R.to!==mv.to,resp=R?`${H.length||R.captured||LL.g>=1?'':v('No pierdes','El rival no pierde')+' material, pero '}${v('el rival responde','puedes responder')} ${nR}${LL.t?', que '+LL.t:LR.ls.length>2?` (la idea: ${hasta(fT,LR.ls,2)})`:''}${!come&&LR.da&&pg<=-2&&LL.n==='amenaza'?`. Para evitarlo hay que entregar material: ${hasta(fT,LR.ls,LR.k)}`:''}${come&&pg===0&&LR.k>1?' (en la línea del motor ese material se acaba recuperando)':''}`:'';
  // el tema sale de lo mismo que se cuenta: qué deja la jugada, qué conseguía la buena o qué contesta el rival
  const PT={'Rey expuesto':'Piensa en tu rey: ¿está a salvo con esa jugada?','Cambio de piezas':'Pregúntate a quién le viene bien el cambio antes de hacerlo.','Peones debilitados':'Un peón movido no vuelve atrás. Mira qué deja de vigilar.','Amenaza sin atender':'Antes de tu idea, mira qué está atacando ya el rival.','Desarrollo lento':'Aún quedan piezas por sacar o el rey por enrocar. Empieza por ahí.','Pieza mal colocada':'Busca la pieza que menos hace y dale una casilla mejor.','Captura que no viste':PI.cap,'Amenaza que permites':PI.riv,'Ocasión de atacar':'Busca una jugada que cree una amenaza de verdad.','Plan equivocado':PI.pos};
  const h=H.join(' '),tema=/enrocar| rey( |$)/.test(h)||L.n==='jaque'&&jaque(fen)?'Rey expuesto':/se cambian las damas/.test(h)?'Cambio de piezas':/peones en la columna/.test(h)?'Peones debilitados':L.n==='linea'?'Material en pocas jugadas':L.n==='defensa'?'Amenaza sin atender':/piezas menores|la dama antes/.test(h)||nj<=15&&L.n==='plan'&&B&&(sinSacar(tabl(B.fen),c)<sinSacar(T0,c)||/^enroca|abre paso|ocupa el centro/.test(L.t))?'Desarrollo lento':/a la banda/.test(h)?'Pieza mal colocada':L.n==='cambio'?'Cambio de piezas':/^(captura|gratis|recaptura)$/.test(L.n)?'Captura que no viste':/amenaza |ataca /.test(LL.t)?'Amenaza que permites':L.n==='amenaza'?'Ocasión de atacar':L.n==='plan'&&B&&B.piece!=='p'?'Pieza mal colocada':'Plan equivocado';
  return o(tema,[H.length?ye(H.slice(0,2)):'',resp].filter(Boolean).map(pun).join(' '),PT[tema]);
}
/* Preguntas extra al motor para un error: qué amenazaba ya el rival, qué amenazan la buena y el castigo, y si se podía recapturar.
   busca(fen,opciones) → análisis. Las respuestas se guardan dentro de a y b */
async function preguntas(fen,fT,a,b,busca){
  const q=[],B=juega(fen,a?.pv,1)[0],ls=b&&b.term==null?juega(fT,b.pv,2):[],R=ls[0];
  const pide=(o,k,f,x={})=>{if(o[k]||new Chess(f).game_over())return;q.push(busca(f).then(e=>{if(e)o[k]={cp:e.cp,mate:e.mate,pv:(e.pv||[]).slice(0,10),...x}}))};
  if(!jaque(fen))pide(a,'am',flipT(fen));
  if(B&&!jaque(B.fen)&&!B.san.includes('#'))pide(a,'th',flipT(B.fen));
  if(R&&!jaque(R.fen)&&!R.san.includes('#'))pide(b,'th',flipT(R.fen));
  if(R&&R.captured&&!(ls[1]&&ls[1].to===R.to)){const m=legales(R.fen).filter(m=>m.to===R.to).sort((x,y)=>'pnbrqk'.indexOf(x.piece)-'pnbrqk'.indexOf(y.piece))[0];if(m){const d=new Chess(R.fen);d.move(m);pide(b,'rc',d.fen(),{u:m.from+m.to+(m.promotion||'')})}}
  await Promise.all(q);
}
const BUENAS=['brillante','genial'];
/* datos cortos para listas y progreso */
function resume(g){const d=g.d,pr=precision(g);d.pw=pr.w;d.pb=pr.b;d.fallos=[];
  g.mv.forEach((m,i)=>{if(MAL.includes(m.cls))d.fallos.push([i,m.cls,mot(g,i).tema,fase(g,i)])});d.top=d.yo?BUENAS.map(k=>g.mv.filter(m=>m.color===d.yo&&m.cls===k).length):[0,0];
  const paso=Math.max(1,g.pos.length/40);d.curva=[];for(let k=0;k<g.pos.length;k+=paso)d.curva.push(Math.round(W(g.pos[Math.floor(k)].ev)));d.curva.push(Math.round(W(g.pos[g.pos.length-1].ev)))}
const mot=(g,i)=>g.mv[i].mot&&g.mv[i].motk===NOTA+g.d.yo+g.paso?g.mv[i].mot:(g.mv[i].motk=NOTA+g.d.yo+g.paso,g.mv[i].mot=motivo({fen:g.mv[i].fb,mv:g.mv[i],a:g.pos[i].ev,b:g.pos[i+1].ev,prev:g.mv[i-1],mia:!g.d.yo||g.mv[i].color===g.d.yo}));
/* un ejercicio por cada error del alumno */
function fichasDe(g){const d=g.d,L=[];if(!d.yo)return L;
  g.mv.forEach((m,i)=>{if(m.color!==d.yo||!['grave','error'].includes(m.cls))return;const a=g.pos[i].ev;if(!a.best)return;const x=mot(g,i);
    L.push({id:'c'+hash(m.fb.split(' ').slice(0,4).join(' ')),fen:m.fb,pv:a.pv.slice(0,8),bw:Math.round(m.antes*10)/10,mate:a.mate!=null&&(a.mate>0)===(m.color==='w')?Math.abs(a.mate):0,jugo:m.san,ult:i?[g.mv[i-1].from,g.mv[i-1].to]:null,tema:x.tema,pista:x.pista,texto:x.mejor+' '+x.que,col:m.color,pid:d.id,ply:i+1,caja:0,prox:0,ok:0,mal:0})});
  return L}
