/* Leer y escribir jugadas: reglas y textos. Las pantallas están en app.js. */
const Notacion=(()=>{
  const PZ=[['n','C','N'],['b','A','B'],['r','T','R'],['q','D','Q'],['k','R','K']];
  const azar=L=>L[Math.floor(Math.random()*L.length)];
  /* de las letras que ve quien escribe a las de chess.js (inglesas) */
  const aIng=(t,nota)=>nota==='es'?t.replace(/[CATDR]/g,c=>({C:'N',A:'B',T:'R',D:'Q',R:'K'}[c])):t;
  const DIS=/^[NBRQ]([a-h]?[1-8]?)x?[a-h][1-8]/;
  /* la jugada dicha con palabras */
  function habla(m){
    const fin=m.san.includes('#')?' y da mate':m.san.includes('+')?' y da jaque':'';
    if(/^O-O-O/.test(m.san))return `Enroque largo: el rey va a ${m.to} y la torre de la columna a salta a la d${fin}.`;
    if(/^O-O/.test(m.san))return `Enroque corto: el rey va a ${m.to} y la torre de la columna h salta a la f${fin}.`;
    let q;
    if(m.piece==='p')q=m.captured?`El peón de la columna ${m.from[0]} captura en ${m.to}`:`El peón avanza a ${m.to}`;
    else{const d=(DIS.exec(m.san)||[])[1]||'';q=`${m.piece==='r'||m.piece==='q'?'La':'El'} ${NOM[m.piece]}${d?d.length===2?' de '+d:/\d/.test(d)?' de la fila '+d:' de la columna '+d:''} ${m.captured?'captura en':'va a'} ${m.to}`}
    if(m.flags.includes('e'))q+=` al paso: se lleva el peón de ${m.to[0]+m.from[1]}, que acaba de avanzar dos casillas`;
    if(m.promotion)q+=` y se convierte en ${NOM[m.promotion]}`;
    return q+(m.promotion?{' y da mate':', con jaque mate',' y da jaque':', con jaque'}[fin]||'':fin)+'.'}
  /* corrige lo escrito (en letras inglesas). ok: se entiende y es esa jugada; per: además está completa */
  function examina(fen,m,t){
    t=t.trim();if(t===m.san)return {ok:true,per:true};
    const sin=s=>s.replace(/[+#]/g,''),falta=()=>/#/.test(m.san)&&!/#/.test(t)?'Falta el signo #, porque es mate.':/\+/.test(m.san)&&!/[+]/.test(t)?'Falta el signo +, porque da jaque.':/[+#]/.test(t)&&!/[+#]/.test(m.san)?'Sobra el signo final: no es jaque.':/#/.test(t)?'Es jaque, pero no es mate: se pone +.':'';
    if(/^O/.test(m.san)||/^O/.test(t))return sin(t)===sin(m.san)?{ok:true,per:false,p:falta()}:{ok:false,p:/^O/.test(m.san)?(/^O/.test(t)?'Es el otro enroque. El corto tiene dos O y el largo, tres.':'Es un enroque y tiene su propia escritura.'):'No es un enroque.'};
    const r=/^([NBRQK]?)([a-h]?)([1-8]?)(x?)([a-h][1-8])(=?)([NBRQ]?)[+#]?$/.exec(t);if(!r)return {ok:false,p:'Así no se entiende. El orden es: pieza, x si captura, y casilla de llegada.'};
    const [,P,f,k,x,to,ig,pr]=r,pz=P?P.toLowerCase():'p';
    if(pz!==m.piece)return {ok:false,p:m.piece==='p'?'Los peones no llevan letra.':P?`La pieza que mueve es ${el_(m.piece)}.`:`Falta la letra: mueve ${el_(m.piece)}. Sin letra sería un peón.`};
    if(to!==m.to)return {ok:false,p:`La casilla de llegada es ${m.to}, no ${to}.`};
    if((pr||'').toLowerCase()!==(m.promotion||''))return {ok:false,p:m.promotion?`Falta en qué se convierte el peón: =${san(m.promotion.toUpperCase())}`:'Aquí no corona ningún peón.'};
    if(pz==='p'&&m.captured&&!f)return {ok:false,p:`Cuando captura un peón se escribe la columna de la que sale: ${m.from[0]}.`};
    if((f&&f!==m.from[0])||(k&&k!==m.from[1]))return {ok:false,p:`La pieza que mueve sale de ${m.from}.`};
    const C=new Set(legales(fen).filter(y=>y.piece===pz&&y.to===to&&(!f||y.from[0]===f)&&(!k||y.from[1]===k)).map(y=>y.from));
    if(C.size>1)return {ok:false,p:`Hay más de una pieza igual que puede ir a ${to}. Tienes que decir cuál.`};
    const L=[m.captured&&!x?'Falta la x de captura.':!m.captured&&x?'Sobra la x: no captura nada.':'',m.promotion&&!ig?'Falta el signo =.':'',falta()].filter(Boolean),d=(DIS.exec(m.san)||[])[1]||'';
    if(pz==='p'?!m.captured&&(f||k):f+k!==d)L.push(d?`Para distinguirla basta con «${d}».`:'No hace falta decir de dónde sale.');
    return {ok:true,per:!L.length,p:L.join(' ')}}
  /* qué clases de jugada van saliendo, para que haya de todo */
  const NOR=[/^[NBRQ][a-h][1-8]$/,/^[a-h]x/,/^[NBRQK]x/,/^[a-h][1-8]$/,/\+$/,/^[BRQ][a-h][1-8]/,/^N/,/^O-O/],RARO=[/^[NRQB][a-h]x?[a-h][1-8]/,/^O-O[+#]?$/,/=/,'paso',/^[NRQB][1-8]x?[a-h][1-8]/,/^O-O-O/,/#/];
  /* reserva comprobada para cuando las partidas no traen ese caso */
  let RES_=null;const RES=()=>RES_||(RES_=[['rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3','exf6'],['rnbqkbnr/pppp1ppp/8/8/3Pp3/5N2/PPP1PPPP/RNBQKB1R b KQkq d3 0 3','exd3'],['rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3','exd6'],['4k3/8/8/2pP4/8/8/8/4K3 w - c6 0 1','dxc6'],
    ['8/4P1k1/8/8/8/8/8/4K3 w - - 0 1','e8=Q'],['3r2k1/2P2ppp/8/8/8/8/5PPP/6K1 w - - 0 1','cxd8=Q#'],['8/8/8/8/8/2k5/6p1/K7 b - - 0 1','g1=Q+'],['8/5P1k/8/8/8/8/8/K7 w - - 0 1','f8=N+'],
    ['r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 6 5','O-O'],['r3kbnr/pppqpppp/2n5/3p1b2/3P1B2/2N5/PPPQPPPP/R3KBNR b KQkq - 5 5','O-O-O'],
    ['rnbqkb1r/ppp1pppp/5n2/3p4/3P4/5N2/PPP1PPPP/RNBQKB1R w KQkq - 2 3','Nbd2'],['3r1rk1/5ppp/8/8/8/8/5PPP/R4RK1 b - - 0 1','Rfe8'],['6k1/5ppp/8/R7/8/8/5PPP/R5K1 w - - 0 1','R1a3'],['6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1','Ra8#']].map(([f,s])=>{const c=new Chess(f),m=c.move(s);return {fb:f,m:{...m,fen:c.fen()}}}));
  const hasta=(d,i)=>{const c=new Chess(d.fen0||undefined);for(let k=0;k<i;k++)if(!c.move(d.jug[k],{sloppy:true}))return null;return c};
  function saca(G,re){
    if(re!=='paso')for(let t=0;t<50&&G.length;t++){const d=azar(G),I=[];d.jug.forEach((s,i)=>{if(re.test(s))I.push(i)});if(!I.length)continue;const i=azar(I),c=hasta(d,i);if(!c)continue;const fb=c.fen(),m=c.move(d.jug[i],{sloppy:true});if(m&&re.test(m.san))return {fb,m:{...m,fen:c.fen()}}}
    const L=RES().filter(x=>re==='paso'?x.m.flags.includes('e'):re.test(x.m.san));return azar(L.length?L:RES())}
  const una=p=>!p?'Nada: está vacía':`${FEM[p.type]?'Una':'Un'} ${NOM[p.type]} ${p.color==='w'?'blanc':'negr'}${FEM[p.type]?'a':'o'}`;
  /* n medias jugadas de una partida y una pregunta sobre cómo queda una casilla */
  function cabeza(G,n){
    for(let t=0;t<80;t++){const d=azar(G);if(d.jug.length<n+8)continue;const i=4+Math.floor(Math.random()*(d.jug.length-n-4)),L=d.jug.slice(i,i+n);if(!L.some(s=>s.includes('x'))&&t<60)continue;
      const c=hasta(d,i);if(!c)continue;const fb=c.fen(),ms=[];for(const s of L){const m=c.move(s,{sloppy:true});if(m)ms.push({...m,fen:c.fen()})}if(ms.length<n)continue;
      const veces={};ms.forEach(m=>{veces[m.to]=(veces[m.to]||0)+1;veces[m.from]=(veces[m.from]||0)+1});
      const Q=Object.keys(veces).sort((a,b)=>veces[b]-veces[a]),sq=veces[Q[0]]>1?Q[0]:azar(Q),b=una(c.get(sq)),o=new Set([b,una(null),una(new Chess(fb).get(sq))]);
      ms.forEach(m=>{if(m.to===sq||o.size<3)o.add(una({type:m.piece,color:m.color}))});for(const p of 'npbrq')if(o.size<4)o.add(una({type:p,color:azar(['w','b'])}));
      const op=[...o];while(op.length>4)op.splice(op.findLastIndex(x=>x!==b),1);return {fb,ms,sq,b,op:op.sort()}}
    return null}
  const DESDE=['primera','segunda','tercera','cuarta','quinta','sexta','séptima','octava'];
  const donde=(sq,gir)=>{const f=sq.charCodeAt(0)-97;return `${sq}: ${DESDE[gir?7-f:f]} columna desde la izquierda, ${DESDE[sq[1]-1]} fila desde ${gir?'arriba':'abajo'}.`};
  /* últimas 20 respuestas: 2 bien y rápida, 1 bien, 0 mal. Con 16 rápidas se domina */
  const NEC=16,avance=o=>o.test?1:Math.min(1,[...(o.u||'')].filter(x=>x==='2').length/NEC);
  function apunta(o,cod,seg,sq){const r={...o,u:((o.u||'')+cod).slice(-20),s:[...(o.s||[]),Math.round(Math.min(60,seg)*10)/10].slice(-20)};
    if(sq){const f=(o.f||[]).filter(x=>x!==sq);if(cod===0)f.push(sq);r.f=f.slice(-12)}if(avance(r)>=1)r.test=1;return r}
  const media=s=>s.length?[...s].sort((a,b)=>a-b)[s.length>>1]:0;
  const CHU=[['Las piezas',[['C A T D R','N B R Q K','Caballo, alfil, torre, dama y rey. Siempre en mayúscula.'],['e4','e4','Sin letra: mueve un peón.']]],
    ['La jugada',[['Cf3','Nf3','El caballo va a f3. Solo se escribe la casilla de llegada.'],['Cxe5','Nxe5','La x significa que captura.'],['exd5','exd5','Captura el peón de la columna e. En los peones se escribe de qué columna salen.'],['Cbd2','Nbd2','Dos caballos pueden ir a d2: va el de la columna b.'],['T1e2','R1e2','Dos torres en la misma columna: va la de la fila 1.'],['e8=D','e8=Q','El peón llega al final y se convierte en dama.'],['O-O','O-O','Enroque corto, hacia el lado del rey.'],['O-O-O','O-O-O','Enroque largo, hacia el lado de la dama.'],['+','+','Jaque.'],['#','#','Jaque mate.']]],
    ['La partida',[['13.Cf3','13.Nf3','Jugada 13 de las blancas.'],['13…Cf6','13…Nf6','Jugada 13 de las negras. Los puntos ocupan el sitio de las blancas.'],['1-0','1-0','Ganan las blancas. 0-1, las negras. ½-½, tablas.']]],
    ['Las opiniones',[['!  !!','!  !!','Muy buena y brillante.'],['?!  ?  ??','?!  ?  ??','Imprecisión, error y error grave.'],['!?','!?','Interesante: arriesgada, pero merece la pena mirarla.'],['+1,5','+1.5','Ventaja de las blancas, como si tuvieran peón y medio de más. Con signo menos, ventaja de las negras.'],['M3','M3','Mate en tres jugadas.']]]];
  return {PZ,azar,aIng,habla,examina,NOR,RARO,RES,saca,cabeza,donde,NEC,avance,apunta,media,CHU}})();
