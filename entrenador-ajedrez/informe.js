/* Cuentas sobre todas las partidas: relojes, repaso rápido de las antiguas, informe y resumen de la semana. Las pantallas están en app.js. */
const Informe=(()=>{
  const V=1,media=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,mediana=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[b.length>>1]:0};
  const mia=(d,i)=>(i%2===0)===((d.fen0?turno(d.fen0):'w')===d.yo);
  /* décimas de segundo que quedaban tras cada jugada → {base, inc, t: gastadas en cada una, q: las que tenía al empezar a pensar} */
  const memo=new WeakMap();
  function tiempos(d){if(!Array.isArray(d.ck)||!d.ct||d.ck.length!==d.jug.length)return null;let r=memo.get(d);if(r)return r;
    const [b,i=0]=d.ct.split('+').map(Number),base=b*10,inc=i*10;if(!(base>0))return null;
    const q=d.ck.map((_,k)=>k<2?base:d.ck[k-2]);r={base,inc,q,t:d.ck.map((x,k)=>Math.max(0,q[k]+inc-x))};memo.set(d,r);return r}
  const seg=x=>{const s=x/10;return s<10?String(Math.round(s*10)/10).replace('.',',')+' s':s<60?Math.round(s)+' s':`${Math.floor(Math.round(s)/60)} min${Math.round(s)%60?` ${Math.round(s)%60} s`:''}`};
  /* poco tiempo para pensar o demasiada prisa; '' si el reloj no explica nada */
  function prisa(T,k){if(!T)return '';if(T.q[k]<T.base*.1)return 'apuro';return k>=8&&T.t[k]<=Math.max(15,T.base/200)&&T.q[k]>T.base*.3?'prisa':''}
  /* partida con todas sus evaluaciones → datos cortos para el informe */
  function corta(G){const d=G.d,c=d.yo,p=precision(G),w=G.pos.map(x=>Wde(x.ev,c)),f=[];
    G.mv.forEach((m,i)=>{if(m.color!==c||(m.cls!=='grave'&&m.cls!=='error'))return;const a=G.pos[i].ev,b=G.pos[i+1].ev,s=c==='w'?1:-1;let k='o';
      if(b.mate!=null&&b.mate*s<0)k='m';else if(a.mate!=null&&a.mate*s>0)k='x';else{const X=b.pv?balance(m.fen,b.pv,otro(c)):{g:0},Y=balance(m.fb,a.pv||[],c);if(X.g>=2&&!X.lejos)k='p';else if(Y.g>=2&&!Y.lejos)k='x'}
      f.push(`${i}.${m.cls==='grave'?2:1}.${k}.${fase(G,i)[0]}`)});
    return [V,p[c]??-1,w.length>20?Math.round(w[20]):-1,Math.round(Math.max(...w)),Math.round(Math.min(...w)),f.join(' ')]}
  const lee_=r=>r&&r[0]===V?{pre:r[1],sal:r[2],max:r[3],min:r[4],f:r[5]?r[5].split(' ').map(x=>{const [i,g,k,f]=x.split('.');return {i:+i,g:+g,k,f}}):[]}:null;
  const MESD=d=>{const h=new Date(d.alta||0);return `inf-${h.getUTCFullYear()}-${String(h.getUTCMonth()+1).padStart(2,'0')}`};
  const vale=d=>d.yo&&d.tc&&!d.de&&d.jug.length>=10;
  const puntos=d=>d.res==='1/2-1/2'?.5:d.res==='*'?null:+((d.res==='1-0')===(d.yo==='w'));
  const cien=x=>Math.round(x*100);
  const TR=[[0,20,'entre las jugadas 1 y 10'],[20,40,'entre las jugadas 11 y 20'],[40,60,'entre las jugadas 21 y 30'],[60,80,'entre las jugadas 31 y 40'],[80,1e9,'después de la jugada 40']];
  /* L: partidas ya filtradas; de(d) → datos cortos o null. Cada frase lleva detrás un mínimo de casos: con pocos, no se dice */
  function haz(L,de){
    const P=L.filter(vale),R=P.map(d=>({d,r:de(d),T:tiempos(d)})),C=R.filter(x=>x.r),S=[],pon=(n,t,p,x={})=>S.push({n,t,p,...x});
    // tramos de la partida
    const ex=TR.map(()=>0),er=TR.map(()=>0),k={},fE=[];
    for(const {d,r} of C){for(let i=0;i<d.jug.length;i++)if(mia(d,i))ex[TR.findIndex(t=>i<t[1])]++;for(const e of r.f){er[TR.findIndex(t=>e.i<t[1])]++;if(e.g===2)k[e.k]=(k[e.k]||0)+1}}
    const tr=TR.map((t,i)=>({t:t[2],n:ex[i],e:er[i],r:ex[i]?er[i]/ex[i]:0})),bu=tr.filter(x=>x.n>=60);
    if(C.length>=8&&bu.length>1){const x=bu.reduce((a,b)=>b.r>a.r?b:a);if(x.e>=8)pon(`1 de ${Math.max(1,Math.round(1/x.r))}`,`Fallas más ${x.t}`,`Ahí, una de cada ${Math.round(1/x.r)} jugadas tuyas es un error o un error grave.`,{tr})}
    const tk=Object.values(k).reduce((a,b)=>a+b,0),NK={p:['Te dejas material','El % de tus errores graves pierden una pieza o más en pocas jugadas. Antes de soltar, mira qué queda sin defender.'],x:['Dejas pasar tácticas','El % de tus errores graves son ocasiones tuyas: había mate o material y no lo viste. Mira primero jaques y capturas.'],m:['Permites mates','El % de tus errores graves dejan un mate al rival. Mira sus jaques antes de mover.'],o:['Fallas sin perder material','El % de tus errores graves no pierden material en el acto: son planes, cambios o un rey expuesto.']};
    if(tk>=12){const [q,n]=Object.entries(k).sort((a,b)=>b[1]-a[1])[0];pon(cien(n/tk)+' %',NK[q][0],NK[q][1].replace('%',cien(n/tk)+' %'))}
    // ventajas que se escapan
    const g=C.filter(x=>x.r.max>=80&&puntos(x.d)!=null),ne=g.filter(x=>puntos(x.d)<1);if(g.length>=10)pon(cien(ne.length/g.length)+' %',ne.length/g.length>=.25?'Se te escapan partidas ganadas':'Rematas bien las ganadas',`Tuviste ventaja clara en ${g.length} partidas y ${ne.length} no las ganaste.`,{ir:ne.length/g.length>=.25?'rem':''});
    // aperturas: valen todas las partidas, también las que aún no están repasadas
    const gr={},fam={};for(const d of P){const s=puntos(d);if(s==null||d.fen0)continue;const b=d.jug[0],q=d.yo==='w'?'Con blancas':b==='e4'?'Con negras contra 1.e4':b==='d4'?'Con negras contra 1.d4':'Con negras contra otras salidas';(gr[q]=gr[q]||[]).push(s);if(d.ape){const f=(d.yo==='w'?'w':'b')+d.ape.split(/[:,]/)[0];(fam[f]=fam[f]||[]).push(s)}}
    const G=Object.entries(gr).filter(x=>x[1].length>=15).map(([n,a])=>({n,c:a.length,p:cien(media(a))})).sort((a,b)=>a.p-b.p);
    if(G.length>1&&G.at(-1).p-G[0].p>=6)pon(G[0].p+' %',`${G[0].n} te va peor`,`Sacas el ${G[0].p} % de los puntos en ${G[0].c} partidas. ${G.at(-1).n}, el ${G.at(-1).p} %.`,{ir:/1\.e4/.test(G[0].n)?'e5':/1\.d4/.test(G[0].n)?'d4':/blancas/.test(G[0].n)?'ita':''});
    const F=Object.entries(fam).filter(x=>x[1].length>=8).map(([f,a])=>({n:f.slice(1),c:f[0],k:a.length,p:cien(media(a))})).sort((a,b)=>b.p-a.p);
    // reloj
    const J=C.filter(x=>x.T);let rn=0,re=0,ln=0,le=0,an=0,ae=0,nn=0,ne_=0;
    for(const {d,r,T} of J){const E=new Set(r.f.map(e=>e.i));for(let i=12;i<d.jug.length;i++){if(!mia(d,i))continue;const e=E.has(i)?1:0,ap=T.q[i]<T.base*.1;if(ap){an++;ae+=e}else{nn++;ne_+=e;if(T.t[i]<=Math.max(15,T.base/200)){rn++;re+=e}else{ln++;le+=e}}}}
    const uno=(e,n)=>`1 de cada ${Math.max(1,Math.round(n/e))}`;
    let pr=0,to=0;for(const {r,T} of J)for(const e of r.f)if(e.i>=8){to++;if(prisa(T,e.i)==='prisa')pr++}
    if(to>=20&&pr/to>=.2)pon(cien(pr/to)+' %','Te precipitas','El % de tus errores los haces casi sin pensar y con tiempo de sobra en el reloj. Cuenta hasta cinco antes de soltar la pieza.'.replace('%',cien(pr/to)+' %'));
    else if(rn>=80&&ln>=80&&re>=6&&le>=6&&le/ln>re/rn*1.3)pon(uno(le,ln).replace(' cada',''),'Donde más piensas es donde más fallas',`Cuando te paras a pensar fallas ${uno(le,ln)}; en las rápidas, que suelen ser las fáciles, ${uno(re,rn)}. Te cuesta elegir en las posiciones difíciles.`);
    if(an>=60&&ae>=6&&ne_>=6&&ae/an>ne_/nn*1.2)pon(uno(ae,an).replace(' cada',''),'Los apuros de reloj te hacen fallar',`Con menos de una décima parte del tiempo fallas ${uno(ae,an)}; el resto de la partida, ${uno(ne_,nn)}.`);
    const LT=R.filter(x=>x.T&&puntos(x.d)===0).map(({d,T})=>{for(let i=d.ck.length-1;i>=0;i--)if(mia(d,i))return {q:d.ck[i]/T.base,s:d.ck[i],d};return null}).filter(Boolean);
    if(LT.length>=10){const m=mediana(LT.map(x=>x.q)),sin=LT.filter(x=>x.q<.03).length;if(m>=.35)pon(cien(m)+' %','Pierdes con tiempo de sobra',`En una derrota normal te queda sin usar el ${cien(m)} % de tu tiempo. Úsalo en las jugadas en las que algo cambia.`);else if(sin/LT.length>=.25)pon(cien(sin/LT.length)+' %','Muchas derrotas llegan sin reloj',`${sin} de ${LT.length} derrotas acaban con tu tiempo casi a cero. Prueba partidas más largas o con segundos extra.`)}
    return {n:P.length,c:C.length,S,G,F,tr,rel:J.length}}
  /* ---------- la semana ---------- */
  const lunes=(t,k=0)=>{const d=new Date(t),x=(d.getDay()+6)%7;return new Date(d.getFullYear(),d.getMonth(),d.getDate()-x+k*7)};
  /* de: principio de la semana (lunes). dias, partidas vivas y buenas(d) → [{i,cls}] de tus jugadas geniales */
  function semana(ini,dias,L){
    const a=ini.getTime(),b=lunes(a+12*36e5,1).getTime(),en=t=>t>=a&&t<b,D=dias.filter(d=>en(new Date(d.id.slice(4)+'T12:00').getTime())),P=L.filter(d=>d.yo&&en(d.alta)&&!d.de),R=P.filter(d=>d.lista),A=L.filter(d=>d.yo&&d.lista&&!d.de&&d.alta<a).slice(0,20);
    const pre=x=>x.map(d=>d.yo==='w'?d.pw:d.pb).filter(x=>x!=null),gra=x=>x.map(d=>(d.fallos||[]).filter(f=>f[1]==='grave'&&mia(d,f[0])).length),te=x=>{const o={};for(const d of x)for(const [i,c,t] of d.fallos||[])if(c!=='imp'&&mia(d,i))o[t]=(o[t]||0)+1;return o};
    const tn=te(R),ta=te(A),Q=[],ej=D.reduce((s,d)=>s+(d.h_rep||0)+(d.h_eta||0),0),v=P.map(puntos).filter(x=>x!=null),ses=D.filter(d=>d.fin).length;
    const pn=pre(R),pa=pre(A),gn=gra(R),ga=gra(A);
    if(pn.length&&pa.length>=3){const x=Math.round(media(pn))-Math.round(media(pa));Q.push({t:x>=2?'Más precisión':x<=-2?'Menos precisión':'Misma precisión',p:x>=2?`Tu precisión sube ${x} puntos: ${Math.round(media(pn))} %, frente al ${Math.round(media(pa))} % de antes.`:x<=-2?`Tu precisión baja ${-x} puntos: ${Math.round(media(pn))} %, frente al ${Math.round(media(pa))} % de antes.`:`Tu precisión se mantiene en el ${Math.round(media(pn))} %.`,b:x>=2})}
    const co=x=>x.toFixed(1).replace('.',',');if(gn.length>=2&&ga.length>=3&&Math.abs(media(gn)-media(ga))>=.4)Q.push({t:media(gn)<media(ga)?'Menos errores graves':'Más errores graves',p:`${co(media(gn))} por partida; antes, ${co(media(ga))}.`,b:media(gn)<media(ga)});
    const m=Object.entries(tn).sort((x,y)=>y[1]-x[1])[0];if(m&&m[1]>1)Q.push({t:'Se repite: '+m[0].toLowerCase(),p:`${m[1]} veces en ${R.length} ${R.length===1?'partida':'partidas'}.`,tema:m[0]});
    let sin='';if(R.length>=2)for(const [t,n] of Object.entries(ta).sort((x,y)=>y[1]-x[1]))if(!tn[t]&&n/A.length>=.5){Q.push({t:'Sin rastro de: '+t.toLowerCase(),p:'Antes te salía a menudo y esta semana, ni una vez.',b:true});sin=t;break}
    const top=R.filter(d=>d.top?.[0]).concat(R.filter(d=>!d.top?.[0]&&d.top?.[1]))[0]||null;
    return {id:Plan.iso(ini),pre:pn.length?[media(pn),pa.length>=3?media(pa):null]:null,gra:gn.length>=2?[media(gn),ga.length>=3?media(ga):null]:null,tema:m&&m[1]>1?[m[0],m[1],R.length]:null,sin,v:v.length,ses,ej,n:P.length,g:v.filter(x=>x===1).length,Q,top,hay:!!(ses||ej||P.length)}}
  return {V,tiempos,seg,prisa,corta,lee:lee_,MESD,vale,haz,lunes,semana,mia};
})();
