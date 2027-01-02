/* La explicación a fondo de una jugada: qué quiere el rival, qué consigue la buena, qué cuesta, qué pasa con la tuya, cuánta diferencia hay y
   con qué idea quedarse. Misma regla que en explica.js: cada frase sale del tablero o de la línea del motor; lo que no se puede comprobar, no se dice. */
const Detalle=(()=>{
  const CEN=['d4','e4','d5','e5'],may=s=>s?s[0].toUpperCase()+s.slice(1):s;
  /* lo que hace una jugada por sí sola, sin saber qué viene detrás */
  const hecho=(fen,u)=>logro(fen,{cp:1,mate:null,pv:[u],best:u}).t;
  const u_=m=>m.from+m.to+(m.promotion||'');
  const cols=(T,c)=>{const o={};for(const s in T)if(T[s].t==='p'&&T[s].c===c)o[s[0]]=(o[s[0]]||0)+1;return o};
  const vec=f=>[-1,1].map(d=>String.fromCharCode(f.charCodeAt(0)+d));
  const alf=(T,c)=>new Set(Object.keys(T).filter(s=>T[s].t==='b'&&T[s].c===c).map(s=>(s.charCodeAt(0)+ +s[1])%2)).size;
  const der=(f,c)=>f.split(' ')[2].replace(c==='w'?/[kq-]/g:/[KQ-]/g,'');
  const enr=(f,c)=>{let g=f;if(turno(f)!==c){if(jaque(f))return '';g=flipT(f)}const L=legales(g).map(m=>m.san.replace(/[+#]/,''));return L.includes('O-O')?'corto':L.includes('O-O-O')?'largo':''};
  /* hasta dónde llegan los cambios que empiezan ya */
  const asienta=ls=>{let i=0;while(i<3&&ls[i+1]?.captured)i++;return i};
  /* cambios de estructura entre dos posiciones, vistos por c. S = color de quien lee */
  function cambios(f0,f1,c,S){
    const A=tabl(f0),B=tabl(f1),pro=[],con=[],q=(o,t,r)=>o===S?t:r;
    for(const o of [otro(c),c]){const p0=cols(A,o),p1=cols(B,o),mal=(k,t)=>(o===c?con:pro).push({k,t}),bien=(k,t)=>(o===c?pro:con).push({k,t}),riv=otro(o);
      const dob=Object.keys(p1).filter(f=>p1[f]>1&&!(p0[f]>1));
      if(dob.length)mal('dob',`${q(o,'te quedan','al rival le quedan')} dos peones en la columna ${dob[0]}, uno delante del otro: no se pueden defender entre ellos`);
      else{const ai=Object.keys(p1).filter(f=>!vec(f).some(x=>p1[x])&&!(p0[f]&&!vec(f).some(x=>p0[x])));if(ai.length&&Object.keys(p1).length>2)mal('ais',`${q(o,'te queda','al rival le queda')} aislado el peón de la columna ${ai[0]}: ningún otro peón puede defenderlo`)}
      if(alf(A,o)>1&&alf(B,o)<2&&alf(B,riv)>1)mal('par',`${q(o,'el rival se queda con sus dos alfiles y tú no','te quedas con tus dos alfiles y el rival no')}`);
      const pas=Object.keys(B).filter(s=>B[s].t==='p'&&B[s].c===o&&(o==='w'?+s[1]>=4:+s[1]<=5)&&pasado(B,s)&&!Object.keys(A).some(z=>z[0]===s[0]&&A[z].c===o&&A[z].t==='p'&&pasado(A,z)));
      if(pas.length)bien('pas',`${q(o,'te queda','al rival le queda')} un peón pasado en ${pas[0]}: ningún peón contrario puede frenarlo`);
      const rey=rutaRey(B,o);if(der(f0,o)&&!der(f1,o)&&rey[0]!=='g'&&rey[0]!=='c')mal('enr',`${q(o,'pierdes','el rival pierde')} el derecho a enrocar`);
    }
    return {pro,con}}
  /* lo que hace la pieza que se mueve, además del motivo principal */
  function gestos(fen,B,c,S,ya){
    const T0=tabl(fen),T1=tabl(B.fen),r=[],tu=c===S,nj=+fen.split(' ')[5],add=(k,t)=>r.push({k,t}),x=B.to;
    if(!/ataca|captura|amenaza|gana/.test(ya)&&!jaque(B.fen)){const bl=blancos(B.fen,x).filter(z=>z.t!=='k'&&!ataca(T0,B.from).includes(z.sq));if(bl.length)add('ata',`ataca ${a_(nomb(bl[0]))}`)}
    if(/^O-O/.test(B.san))return r;
    if(B.piece==='n'&&'cdef'.includes(x[0])&&(c==='w'?'56':'43').includes(x[1])){const d=c==='w'?1:-1,def=[-1,1].map(i=>mueve_(x,i,-d)).some(s=>s&&T1[s]?.t==='p'&&T1[s].c===c);
      let echa=false;for(const i of [-1,1])for(let s=mueve_(x,i,d);s;s=mueve_(s,0,d))if(T1[s]?.t==='p'&&T1[s].c!==c)echa=true;
      if(def&&!echa)add('fue',`el caballo queda en ${x} defendido por un peón y ningún peón contrario puede echarlo`)}
    if(!B.captured&&nj<=20){const e=!enr(fen,c)&&enr(B.fen,c);if(e&&!/enroc/.test(ya))add('enp',tu?`ya puedes enrocar en ${e}`:`el rival ya puede enrocar en ${e}`)}
    if('nb'.includes(B.piece)&&nj<=20){const n=CEN.filter(s=>ataca(T1,x).includes(s)),n0=CEN.filter(s=>ataca(T0,B.from).includes(s));if(n.length>n0.length)add('cen',n.length>1?`vigila el centro: ${ye(n)}`:`vigila ${n[0]}, en pleno centro`)}
    if(B.piece==='p'&&!B.captured){const s=Object.keys(T1).filter(s=>s!==x&&T1[s].c===c&&'bqr'.includes(T1[s].t)&&T0[s]).map(s=>[s,ataca(T1,s).filter(z=>T1[z]?.c!==c).length-ataca(T0,s).filter(z=>T0[z]?.c!==c).length]).sort((a,b)=>b[1]-a[1])[0];
      if(s&&s[1]>=3&&!ya.includes(s[0]))add('abr',`abre camino ${a_(de_(T1[s[0]].t,s[0]))}`)}
    if(B.piece==='r'&&!/columna/.test(ya)&&B.from[0]!==x[0]&&!Object.keys(T1).some(z=>z[0]===x[0]&&T1[z].t==='p'))add('col',`la torre queda en la columna ${x[0]}, que no tiene peones`);
    return r}
  /* lo que haría el otro bando si pudiera mover dos veces seguidas. null si no es nada que importe */
  function quiere(fen,a,c,S,L){
    const am=a.am;if(!am?.pv?.length||jaque(fen)||L.n==='recaptura')return null;const riv=otro(c),f=flipT(fen),ls=juega(f,am.pv,4),x=ls[0];if(!x)return null;
    const gana=Wde(am,riv)-Wde(a,riv),l=logro(f,am),serio=l.g>=1||l.n==='mate';
    if(gana<4||(L.g>=1||L.n==='mate')&&!serio)return null;
    const tu=c===S,q=serio?l.t:hecho(f,u_(x));if(!q)return null;
    let t=`${tu?'Si no haces nada, el rival juega':'Si el rival no hace nada, juegas'} ${san(x.san)}: ${q}`;
    if(!serio&&ls[2]){const y=ls[1],z=ls[2],B0=blancos(x.fen,x.to),huye=B0.some(b=>b.sq===y.from),B2=jaque(z.fen)?[]:blancos(z.fen,z.to),h=hecho(y.fen,u_(z));
      if(huye&&B2.some(b=>b.sq===y.to))t+=`. Si ${tu?'lo apartas':'se aparta'} con ${san(y.san)}, llega ${san(z.san)} y ${FEM[y.piece]?'la':'lo'} vuelve a atacar`;
      else if(/ataca|captura|gana|amenaza|mate/.test(h)&&!(z.captured&&y.captured))t+=`. Tras ${san(y.san)} seguiría ${san(z.san)}: ${h}`}
    return {t:pun(t),x,serio,gana}}
  /* qué le hace la buena a esa idea */
  function frena(fen,B,ls,Q,S){
    const x=Q.x,T0=tabl(fen),c=B.color,tu=c===S,sx=san(x.san),q=T0[x.from];
    if(B.captured&&B.to===x.from)return {k:'quita',t:`quita de en medio ${el_(x.piece)} que iba a jugar ${sx}`};
    const L=jaque(B.fen)?legales(B.fen):legales(B.fen),y=L.find(m=>m.from===x.from&&m.to===x.to);
    if(!y)return jaque(B.fen)?null:{k:'impide',t:`impide ${sx}`};
    const B0=blancos(x.fen,x.to).map(b=>b.sq);
    if(x.captured?x.to===B.from:B0[0]===B.from)return {k:'aparta',t:`${el_(B.piece)} ya no está donde ${sx} le hacía daño`};
    const T1=tabl(B.fen),nd=(T,z)=>Object.keys(T).filter(s=>T[s].c===c&&ataca(T,s).includes(z)).length;
    if(rinde(B.fen,y)>=0&&cambio(y&&juega(B.fen,[u_(y)])[0].fen,x.to)>0&&!(cambio(x.fen,x.to)>0))return {k:'vigila',t:`si ahora juega ${sx}, ${tu?'puedes':'el rival puede'} capturar en ${x.to} y salir ganando`.replace('si ahora juega',tu?'si el rival juega ahora':'si juegas ahora')};
    if(nd(T1,x.to)>nd(T0,x.to))return {k:'vigila',t:`vigila ${x.to}, la casilla de esa jugada`};
    if(ls[1]&&ls[1].from===x.from&&ls[1].to===x.to&&ls[2]){const h=hecho(ls[1].fen,u_(ls[2]));return h?{k:'igual',t:`si aun así juega ${sx}, ${tu?'contestas':'el rival contesta'} ${san(ls[2].san)}, que ${h}`.replace('juega',tu?'el rival juega':'juegas')}:null}
    return null}
  const IDEA={mate:'Antes de nada, mira todos los jaques. Muchos mates empiezan por uno que parecía no llevar a nada.',
    quita:'Si una pieza rival está a punto de saltar a una casilla que te molesta, mira si puedes cambiarla antes.',
    impide:'Pregúntate siempre qué jugaría el rival si le tocara mover dos veces. A veces la mejor jugada es no dejarle.',
    aparta:'Si van a atacar una pieza tuya, muévela antes a una casilla mejor y te ahorras perder tiempo después.',
    vigila:'Para frenar una idea no hace falta bloquearla: basta con vigilar la casilla que necesita.',
    prepara:'Una jugada tranquila casi siempre prepara la siguiente. Pregúntate qué harías si te dejaran mover otra vez.',
    dob:'Al cambiar piezas, mira con qué peón se recaptura. Dos peones en la misma columna se defienden peor.',
    'Ataque doble':'Busca casillas desde las que una pieza ataque dos cosas a la vez. El rival solo puede salvar una.',
    Clavada:'Mira si hay dos piezas rivales en la misma línea. Si la de delante no puede moverse, puedes atacarla otra vez.',
    Enfilada:'Dos piezas en la misma línea son un blanco: si atacas la importante, al apartarse cae la de detrás.',
    'Ataque a la descubierta':'Mira qué hay detrás de tus propias piezas. Al mover una, puede atacar la que estaba tapada.',
    'Eliminar al defensor':'Si una pieza está defendida, pregúntate por quién. Quitando al defensor, cae sola.',
    gratis:'En cada jugada, repasa qué piezas rivales están sin defender.',captura:'Repasa todas las capturas posibles, también las que parecen malas a primera vista.',
    recaptura:'Cuando te capturan, mira primero si puedes devolver el golpe y con qué pieza conviene más.',
    corona:'Con un peón cerca de coronar, cuenta jugadas: las tuyas para llegar y las del rival para pararlo.',
    defensa:'Antes de seguir con tu plan, mira qué piezas tuyas están en peligro ahora mismo.',jaque:'Ante un jaque tienes tres salidas: mover el rey, tapar o capturar. Compara las tres.',
    amenaza:'Las jugadas que crean una amenaza le quitan al rival el tiempo para sus planes.',cambio:'Antes de cambiar, pregúntate qué pieza vale más en esa posición, no solo cuántos puntos tiene.',
    enroca:'Cuanto más abierto está el centro, más prisa corre enrocar.',saca:'En la apertura, casi cada jugada debería sacar una pieza nueva o preparar el enroque.',
    centro:'Quien tiene peones en el centro mueve sus piezas con más libertad.',alcance:'Si no ves nada que atacar, busca tu pieza que menos hace y dale una casilla mejor.',
    pasado:'Un peón pasado gana fuerza a cada paso. Empújalo cuando el rival no pueda pararlo.',torre:'Las torres quieren columnas sin peones propios delante.',rey:'En el final el rey es una pieza más: llévalo al centro.'};
  /* la misma idea, cuando lo que importa es el fallo */
  const FALLO={'Mate permitido':'Antes de soltar la pieza, mira qué jaques te quedan en contra.','Mate que no viste':IDEA.mate,'Pieza sin defensa':'Antes de soltar la pieza, mira qué dejas sin defender y a qué puede llegar el rival.','Cambio malo':'Cuenta el cambio entero antes de empezarlo: qué capturas, qué te capturan y quién captura el último.','Línea abierta':'Una pieza que se mueve abre la línea que tapaba. Mira qué hay detrás.','Captura con la pieza equivocada':'Si puedes capturar con varias piezas, compara qué hace cada una donde está ahora.','Recaptura olvidada':IDEA.recaptura,'Captura que no viste':IDEA.gratis,'Tablas regaladas':'Con mucha ventaja, comprueba que al rival le quede alguna jugada.','Rey expuesto':'Antes de atacar, comprueba si tu propio rey está a salvo.','Amenaza sin atender':IDEA.impide,'Amenaza que permites':'Antes de soltar la pieza, busca la respuesta que más te molestaría.','Desarrollo lento':IDEA.saca,'Cambio de piezas':IDEA.cambio,'Peones debilitados':'Un peón no vuelve atrás: antes de moverlo, mira qué casillas deja de vigilar.','Pieza mal colocada':IDEA.alcance,'Ocasión de atacar':IDEA.amenaza,'Plan equivocado':IDEA.alcance,'Coronación':IDEA.corona};
  const clave_=(L,P)=>IDEA[L.n]&&!['cambio','defensa','amenaza'].includes(L.n)?L.n:P.find(p=>['quita','impide','aparta','vigila','prepara'].includes(p.k))?.k||(P.some(p=>p.k==='dob')?'dob':IDEA[L.n]?L.n:/^enroca/.test(L.t)?'enroca':/^saca/.test(L.t)?'saca':/centro/.test(L.t)?(/rey/.test(L.t)?'rey':'centro'):/alcance|abre paso/.test(L.t)?'alcance':/pasado/.test(L.t)?'pasado':/torre/.test(L.t)?'torre':L.n==='linea'?'captura':'');
  /* dónde cae el material que cuesta la jugada: qué pieza captura a cuál, si se puede devolver y si un jaque quitó el tiempo de salvarla */
  function donde(mv,b,c,S,dicho){
    const LR=balance(mv.fen,b.pv,c,mv.captured||null),ls=LR.ls,tu=c===S;if(b.mate!=null||LR.g==null||LR.g>-1||LR.lejos||LR.da||!LR.pe.length)return [];const r=[],falta=[...LR.pe];
    for(let j=0;j<=LR.k&&r.length<2;j++){const m=ls[j];if(!m?.captured||m.color===c)continue;const i=falta.indexOf(m.captured);if(i<0||VAL[m.captured]<3&&LR.pe.some(t=>VAL[t]>=3))continue;falta.splice(i,1);
      const f0=j?ls[j-1].fen:mv.fen,q=m.captured,D_=legales(m.fen).some(x=>x.to===m.to),fi=numera(j?ls[j-1].fen:mv.fen,[m]);
      const T=tabl(mv.fen),ya=T[m.to]?.c===c&&T[m.to].t===q&&j>=2&&colgadas(mv.fen,otro(c)).some(x=>x.sq===m.to),jq=ya?ls.slice(0,j).find(x=>x.color!==c&&/\+/.test(x.san)):null;
      if(j===0&&dicho.includes(m.to)&&/captura/.test(dicho))continue;
      r.push(pun(`${tu?'Pierdes':'El rival pierde'} ${el_(q)} con ${fi}: ${de_(m.piece,m.from)} captura ${de_(q,m.to)}${D_?'':`, y ${tu?'no puedes':'no puede'} recapturar`}`)+(jq?` ${may(FEM[q]?'la':'lo')} tenía atacad${FEM[q]?'a':'o'} ya, pero antes viene ${san(jq.san)}: es jaque, hay que responderlo y no da tiempo a salvarl${FEM[q]?'a':'o'}.`:''))}
    return r}
  /* la respuesta del rival deja dos piezas atacadas: se dice por qué no basta con apartar la que acaba de atacar */
  function doble(mv,b,c,S){if(b.mate!=null||!b.pv?.length)return '';const R=juega(mv.fen,b.pv,1)[0],tu=c===S,at=otro(c);if(!R||R.captured||/[+#]/.test(R.san))return '';const X=colgadas(R.fen,at).filter(x=>VAL[x.t]>=3&&x.v>=2);if(X.length!==2)return '';
    const an=colgadas(mv.fen,at),B=X.find(x=>an.some(y=>y.sq===x.sq&&y.v>=2)),A=X.find(x=>x!==B);if(!A||!B)return '';const M=legales(R.fen).filter(m=>m.from===A.sq);let si=0;
    if(!M.length||!M.every(m=>{const f=new Chess(R.fen);f.move({from:m.from,to:m.to,promotion:m.promotion});const g=colgadas(f.fen(),at).filter(y=>y.v>=2),b_=g.some(y=>y.sq===B.sq);si+=b_&&!m.captured;return (b_||g.some(y=>y.sq===m.to))&&(VAL[m.captured]||0)<VAL[B.t]-1})||!si)return '';
    const cp=legales(mv.fen).filter(m=>m.to===B.sq).sort((x,y)=>VAL[x.piece]-VAL[y.piece])[0];
    return `Tras ${san(R.san)} ${tu?'tienes':'el rival tiene'} dos piezas atacadas a la vez: ${de_(A.t,A.sq)} y ${de_(B.t,B.sq)}. Si ${tu?'apartas':'aparta'} ${de_(A.t,A.sq)}, cae ${de_(B.t,B.sq)}${cp?` con ${san(cp.san)}`:''}.`}
  /* material que le falta a c, si es claro */
  const menos=(fen,c)=>{const T=tabl(fen),n=(o,t)=>Object.values(T).filter(x=>x.c===o&&x.t===t).length,g=[],p=[];for(const t of 'qrbnp'){const d=n(otro(c),t)-n(c,t);for(let i=0;i<Math.abs(d);i++)(d>0?g:p).push(t)}const N=neto(g,p);
    return N.ga.reduce((a,t)=>a+VAL[t],0)-N.pe.reduce((a,t)=>a+VAL[t],0)>=2&&!N.pe.length?cuenta(N.ga):''};
  /* lo que haría la buena si le dejaran mover otra vez: para qué sirve una jugada tranquila. Dice también qué se quedaría sin defensa */
  function prepara(B,a,c,ya){
    const th=a.th;if(!th?.pv?.length||jaque(B.fen)||Wde(th,c)-Wde(a,c)<1.5)return null;const f=flipT(B.fen),x=juega(f,th.pv,1)[0];if(!x||/^O-O/.test(x.san)||ya.includes(san(x.san)))return null;
    const h=hecho(f,u_(x));if(!/ataca|captura|gana|amenaza|mate|abre|columna|pasado|enroca|saca/.test(h))return null;
    const bl=jaque(x.fen)?[]:blancos(x.fen,x.to).filter(z=>z.t!=='k'),T=tabl(f);let z='';
    if(/ataca/.test(h)&&bl[0]){const q=bl[0].sq,de=Object.keys(T).filter(s=>s!==q&&T[s].c!==c&&T[s].t!=='k'&&ataca(T,q).includes(s)&&Object.keys(T).some(w=>T[w].c===c&&ataca(T,w).includes(s))&&Object.keys(T).filter(w=>T[w].c!==c&&ataca(T,w).includes(s)).length===1);if(de.length)z=`, que es lo único que defiende ${de_(T[de[0]].t,de[0])}`}
    return {k:'prepara',t:`prepara ${san(x.san)}: ${h}${z}`,x}}
  /* cuánta diferencia hay entre las dos, en palabras */
  function mide(fen,a,b,nB,nM,c,S,q){
    const tu=c===S;if(a.cp==null||b.cp==null)return '';const s=c==='w'?1:-1,d=(a.cp-b.cp)*s/100,wa=Wde(a,c),wb=Wde(b,c),nota=S==='b'?' (en positivo van mejor las blancas)':'';
    if(d<.1)return `Con ${nB} la partida queda en ${evTxt(a)} y con ${nM} en ${evTxt(b)}${nota}: valen lo mismo.`;
    const t=d<.5?'menos de medio peón':d<.95?'menos de un peón':d<1.5?'alrededor de un peón':d<10?`unos ${Math.round(d)} peones`:'';
    const f=q<5?wa>=85?tu?'Con las dos vas ganando.':'Con las dos va ganando.':wb<=15?(M=>M?`${tu?'Ya ibas':'Ya iba'} con ${M} de menos, y eso pesa mucho más que elegir una u otra.`:tu?'Con las dos vas perdiendo.':'Con las dos va perdiendo.')(menos(fen,c)):tu?'Tu jugada también vale.':'También vale.':q<10&&d<1.5?'Se puede jugar, pero hay algo mejor.':'';
    return `Con ${nB} la partida queda en ${evTxt(a)} y con ${nM} en ${evTxt(b)}${nota}: ${t?t+' de diferencia':'es una diferencia enorme'}.${f?' '+f:''}`}
  /* {fen, a, mv, b, prev, mia, ame}. a = análisis de fen; mv = la jugada hecha (con b, el análisis después), si la hay.
     Devuelve {S:[{h,L}], idea} */
  function hazlo({fen,a,mv=null,b=null,prev=null,mia=true,ame=false}){
    if(!a?.pv?.length)return {S:[],idea:''};const c=turno(fen),me=mia?c:otro(c),tu=mia,ls=juega(fen,a.pv,8),B=ls[0];if(!B)return {S:[],idea:''};
    const L=logro(fen,a,{prev,am:a.am}),nB=san(B.san),sec=[],pon=(h,X)=>{X=X.filter(Boolean);if(X.length)sec.push({h,L:X})};
    const es=mv&&u_(mv)===u_(B),mal=mv&&!es&&b,cl=mal?clasUna(Wde(a,c),Wde(b,c),false):null,M=mal&&cl.drop>=5?motivo({fen,mv,a,b,mia,prev}):null,fin=L.n==='mate'&&B.san.includes('#');
    if(M)pon(tu?`Qué falla con ${san(mv.san)}`:`Qué falla con ${san(mv.san)}`,[M.que,doble(mv,b,c,me),...donde(mv,b,c,me,M.que),...cambios(fen,juega(mv.fen,b.pv,6).length?asentada(mv,b):mv.fen,c,me).con.filter(x=>x.k==='par'||x.k==='dob'&&!/columna/.test(M.que)).slice(0,1).map(x=>pun(x.t))]);
    const Q=quiere(fen,a,c,me,L);
    if(Q&&!fin)pon(tu?'Qué quiere el rival':'Qué quieres tú',[Q.t]);
    else if(ame&&a.am&&!jaque(fen)&&Wde(a.am,otro(c))-Wde(a,otro(c))<4)pon('Qué quiere el rival',['Nada serio por ahora: aunque pasaras el turno, la partida casi no cambiaría.']);
    /* qué consigue */
    const k=asienta(ls),mat=Math.abs(L.g||0)>=2||/mate|corona|tablas|unica/.test(L.n),D=fin||mat?{pro:[],con:[]}:cambios(fen,ls[k].fen,c,me),fr=Q&&!fin&&L.n!=='mate'?frena(fen,B,ls,Q,me):null,pre=fin||mat||/^(amenaza|recaptura|jaque)$/.test(L.n)||/\d+\.(?:…)?\S/.test(L.t)?null:prepara(B,a,c,L.t);
    const P=[...(fr&&!L.t.includes(san(Q.x.san))&&!(L.n==='defensa'&&Q.serio)?[fr]:[]),...(pre?[pre]:[]),...D.pro,...(fin||mat?[]:gestos(fen,B,c,me,L.t))].slice(0,3);
    const pr=[L.t,...P.map(p=>p.t)].filter(Boolean);
    pon(`Qué consigue ${nB}`,pr.length?pr.map(pun):ls.length>2?[`No hay un golpe concreto. La idea de Stockfish es ${numera(fen,ls.slice(0,5))}.`]:[]);
    const Z=a.mate==null?balance(fen,a.pv,c):{},cu=Z.g<=-1&&!Z.lejos&&!Z.da&&Z.pe?.length?`${tu?'Pierdes':'El rival pierde'} ${trato(Z.pe,Z.ga)}: ${hasta(fen,Z.ls,Z.k)}. Aun así, según Stockfish todo lo demás sale peor.`:'';
    pon('A cambio',[cu,...D.con.slice(0,cu?1:2).map(x=>pun(x.t))]);
    if(!fin&&pr.length&&ls.length>2&&!/\d+\.(?:…)?\S/.test(L.t)){const n=ls[2],h=n&&!n.captured?hecho(ls[1].fen,u_(n)):'';pon('Cómo puede seguir',[`${numera(fen,ls.slice(0,5))}.${h?` ${san(n.san)} ${h}.`:''}`])}
    /* la otra jugada, cuando no es un error */
    if(mal&&!M){const R=juega(mv.fen,b.pv,1)[0],h=hecho(fen,u_(mv)),l=R?logro(mv.fen,b,{prev:mv}):{t:''},C=cambios(fen,asentada(mv,b),c,me).con.slice(0,2);
      pon(tu?`Qué pasa con ${san(mv.san)}`:`Qué pasa con ${san(mv.san)}`,[h?`${san(mv.san)} ${h}.`:'',R?l.t?`${tu?'El rival responde':'Puedes responder'} ${san(R.san)}, que ${l.t}.`:C.length?`${tu?'El rival responde':'Puedes responder'} ${san(R.san)}.`:`Puede seguir ${numera(fen,[mv,...juega(mv.fen,b.pv,4)])}.`:'',...C.map(x=>pun(x.t))])}
    if(mal){const t=mide(fen,a,b,nB,san(mv.san),c,me,cl.drop);pon('Cuánta diferencia hay',[t||M?.estado||''])}
    const idea=!tu&&!M?'':tu&&M&&FALLO[M.tema]||IDEA[clave_(L,P)]||'';
    return {S:sec,idea,texto:sec.map(s=>`${s.h}: ${s.L.join(' ')}`).join('\n')}}
  const asentada=(mv,b)=>{const ls=[mv,...juega(mv.fen,b.pv,6)];return ls[asienta(ls)].fen};
  /* pide al motor lo que falte y lo cuenta. busca(fen,opciones) → análisis (null si se cancela). x.u = la jugada que hay que explicar como buena, aunque Stockfish prefiera otra */
  async function pide(x,busca,cuenta=hazlo){
    let {fen,a,mv,b,u}=x;if(u&&a?.pv?.[0]!==u){const m=juega(fen,[u])[0];if(!m)return null;if(new Chess(m.fen).game_over())a={cp:m.san.includes('#')?null:0,mate:m.san.includes('#')?(m.color==='w'?1:-1):null,pv:[u]};
      else{const e=await busca(m.fen,{depth:16,ms:700});if(!e)return null;const g=e.mate!=null&&(e.mate>0)===(m.color==='w');a={cp:e.cp,mate:g?e.mate+Math.sign(e.mate):e.mate,pv:[u,...(e.pv||[])]}}a.best=u}
    if(!a?.pv?.length)a=await busca(fen,{depth:16,ms:900});if(!a?.pv?.length)return null;
    if(mv&&!b){const c=new Chess(mv.fen);b=c.game_over()?{term:c.in_checkmate()?(c.turn()==='w'?0:100):50}:a.best===u_(mv)?a:await busca(mv.fen,{depth:16,ms:900});if(!b)return null}
    const es=mv&&u_(mv)===a.pv[0];await preguntas(fen,mv?.fen,a,es||b?.term!=null?null:b,busca);
    if(b?.term!=null){return cuenta({...x,a,mv:null,b:null})}
    return cuenta({...x,a,mv,b})}
  return {hazlo,pide,hecho,quiere};
})();
