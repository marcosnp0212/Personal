/* Reglas, lectura de PGN, clasificación de jugadas y explicaciones locales (sin gastar uso de Claude). */
const INI='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const VAL={p:1,n:3,b:3,r:5,q:9,k:0};
const NOM={p:'peón',n:'caballo',b:'alfil',r:'torre',q:'dama',k:'rey'};
const FEM={r:1,q:1};
const el_=t=>(FEM[t]?'la ':'el ')+NOM[t];
const CLS={grave:{n:'Error grave',s:'??',c:'var(--grave)'},error:{n:'Error',s:'?',c:'var(--error)'},imp:{n:'Imprecisión',s:'?!',c:'var(--imp)'},best:{n:'La mejor',s:'★',c:'var(--bien)'},libro:{n:'De libro',s:'L',c:'#8a5a2b'},ok:{n:'Buena',s:'✓',c:'var(--mute)'}};
const MAL=['grave','error','imp'];
let NOTA='es';
const san=s=>NOTA==='es'?String(s||'').replace(/[NBRQK]/g,c=>({N:'C',B:'A',R:'T',Q:'D',K:'R'}[c])):String(s||'');
const hash=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i)}return (a>>>0).toString(36)+(b>>>0).toString(36)};
const uci=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});
const turno=f=>f.split(' ')[1];
const flipT=f=>{const p=f.split(' ');p[1]=p[1]==='w'?'b':'w';p[3]='-';return p.join(' ')};

function W(ev){if(!ev)return 50;if(ev.term!=null)return ev.term;if(ev.mate!=null)return ev.mate>0?100:0;return 50+50*(2/(1+Math.exp(-0.00368208*Math.max(-1000,Math.min(1000,ev.cp))))-1)}
const Wde=(ev,c)=>c==='w'?W(ev):100-W(ev);
function evTxt(ev){if(!ev)return '…';if(ev.term!=null)return ev.term===50?'tablas':'mate';if(ev.mate!=null)return (ev.mate>0?'+':'−')+'M'+Math.abs(ev.mate);const v=ev.cp/100;return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1).replace('.',',')}
function juega(fen,pv,n=8){const c=new Chess(fen),o=[];for(const u of (pv||[]).slice(0,n)){const m=c.move(uci(u));if(!m)break;o.push({...m,fen:c.fen()})}return o}
function numera(fen,ms){const p=fen.split(' ');let n=+p[5],w=p[1]==='w',s='';ms.forEach((m,i)=>{const t=san(m.san||m);if(w)s+=n+'.'+t+' ';else{s+=(i?'':n+'…')+t+' ';n++}w=!w});return s.trim()}
function mater(fen){let s=0;for(const ch of fen.split(' ')[0]){const v=VAL[ch.toLowerCase()];if(v)s+=ch<'a'?v:-v}return s}
/* Saldo de material de una línea para un bando, contado solo en posiciones tranquilas (la siguiente jugada no captura) */
function saldo(fen,pv,c,n=8){const s=c==='w'?1:-1,m0=mater(fen),ls=juega(fen,pv,n);let r=0;ls.forEach((m,i)=>{if(!ls[i+1]||!ls[i+1].captured)r=(mater(m.fen)-m0)*s});return r}
const legales=f=>{try{return new Chess(f).moves({verbose:true})}catch(e){return []}};
const atacan=(fen,sq,porColor)=>legales(turno(fen)===porColor?fen:flipT(fen)).filter(m=>m.to===sq&&m.captured);

/* piezas del rival que quedan atacadas de verdad por la pieza que acaba de llegar a `sq` */
function doble(fenTras,sq){
  const c=new Chess(fenTras),yo=turno(fenTras)==='w'?'b':'w',p=c.get(sq);if(!p)return [];
  const f=flipT(fenTras),r=[];
  if(c.in_check())r.push({t:'k'});
  for(const m of legales(f))if(m.from===sq&&m.captured){
    const d=new Chess(f);d.move(m);const def=d.moves({verbose:true}).some(x=>x.to===m.to);
    if(VAL[m.captured]>VAL[p.type]||(!def&&VAL[m.captured]>=3))r.push({t:m.captured,sq:m.to});
  }
  return r;
}
const lista=(a,pos)=>a.map(x=>pos(x.t)+' '+NOM[x.t]+(x.sq?' de '+x.sq:'')).join(' y ');

/* Por qué falla una jugada. d={fen,mv,a,b,mia}: posición previa, jugada verbose, evaluación antes y después */
function motivo({fen,mv,a,b,mia=true}){
  const c=mv.color,s=c==='w'?1:-1,fT=mv.fen,mejor=juega(fen,a.pv,8),resp=b&&b.pv&&b.term==null?juega(fT,b.pv,8):[];
  const B=mejor[0],R=resp[0],nB=B?san(B.san):'',nR=R?san(R.san):'';
  const tu=()=>mia?'tu':'su',su=()=>mia?'su':'tu';
  const o=(tema,texto,pista)=>({tema,texto,pista});
  if(a.mate!=null&&a.mate*s>0&&!(b.mate!=null&&b.mate*s>0)&&b.term==null)
    return o('Mate que no viste',`${mia?'Tenías':'Tu rival tenía'} mate en ${Math.abs(a.mate)}, empezando por ${nB}.`,'Hay mate. Mira primero todos los jaques.');
  if((b.mate!=null&&b.mate*s<0)&&!(a.mate!=null&&a.mate*s<0))
    return o('Mate permitido',`${mia?'Permite que el rival dé':'Te deja dar'} mate en ${Math.abs(b.mate)} con ${nR}. Había que jugar ${nB}.`,'Tu rey está en peligro. Busca cómo protegerlo.');
  const cobrado=mv.captured?VAL[mv.captured]:0;
  const pierde=R?saldo(fT,b.pv,c)+cobrado:0,gana=B?saldo(fen,a.pv,c):0;
  const extra=()=>{if(!B)return '';if(B.captured&&gana>=1)return ` Mejor era ${nB}, que captura ${el_(B.captured)} de ${B.to}.`;return ` Mejor era ${nB}.`};
  const pistaDef='Antes de mover, mira qué piezas tuyas están atacadas.';
  if(R&&pierde<=-2){
    if(R.captured){
      const recupera=legales(R.fen).some(x=>x.to===R.to),q=tu()+' '+NOM[R.captured]+' de '+R.to,movida=R.to===mv.to;
      const ya=!movida&&atacan(fen,R.to,c==='w'?'b':'w').length>0;
      const ini=movida?`Lleva${mia?'s':''} ${el_(R.captured)} a ${R.to}, donde ${mia?'el rival lo gana':'puedes ganarlo'} con ${nR}.`.replace(/ lo gana/,FEM[R.captured]?' la gana':' lo gana').replace(/ganarlo/,FEM[R.captured]?'ganarla':'ganarlo')
        :ya?`${mia?'Tu':'Su'} ${NOM[R.captured]} de ${R.to} ya estaba atacad${FEM[R.captured]?'a':'o'} y ${mia?'no lo resuelves':'no lo resuelve'}: ${mia?'el rival juega':'puedes jugar'} ${nR}.`
        :`Deja${mia?'s':''} ${q} al alcance de ${nR}.`;
      return o(recupera?'Cambio malo':'Pieza sin defensa',ini+extra(),B&&B.captured?'Hay una captura buena. Compara todas las que tienes.':pistaDef);
    }
    const d=doble(R.fen,R.to);
    if(d.length>1)return o('Ataque doble',`Permite ${nR}, que ataca a la vez ${lista(d,tu)}.`+extra(),'Mira qué casillas puede usar el rival para atacar dos cosas a la vez.');
    return o('Material en pocas jugadas',`${mia?'El rival gana':'Ganas'} material con ${numera(fT,resp.slice(0,5))}.`+extra(),B&&B.captured?'Hay una captura buena. Compara todas las que tienes.':'Piensa en la respuesta más incómoda del rival.');
  }
  const captura=()=>{const lib=!legales(B.fen).some(x=>x.to===B.to),d=doble(B.fen,B.to);
    return o(d.length>1?'Ataque doble':'Captura que no viste',`${mia?'Podías':'Tu rival podía'} capturar ${el_(B.captured)} de ${B.to} con ${nB}${d.length?`, que además ataca ${lista(d,su)}`:lib?', y nadie podía recapturar':''}.`,'Hay una captura buena. Compara todas las que tienes.')};
  if(B&&gana>=1&&gana-pierde>=1){
    if(B.captured)return captura();
    const d=doble(B.fen,B.to);
    if(d.length>1)return o('Ataque doble',`${nB} atacaba a la vez ${lista(d,su)}.`,`Busca una jugada que ataque dos piezas a la vez.`);
    return o('Material en pocas jugadas',`Con ${numera(fen,mejor.slice(0,5))} ${mia?'ganabas':'ganaba'} material.`,'Busca la jugada más forzada: jaques, capturas y amenazas.');
  }
  if(B&&B.captured&&(gana>=1||!legales(B.fen).some(x=>x.to===B.to)))return captura();
  const pq=B?porque(fen,a):'';
  return o('Posición',`No pierde material enseguida, pero la posición empeora (de ${evTxt(a)} a ${evTxt(b)}). Mejor era ${nB}${pq?': '+pq:''}.`,'No hay táctica directa. Busca la jugada que más mejora tus piezas o tu rey.');
}
/* Qué consigue la mejor jugada, en una frase corta */
function porque(fen,ev){
  const ls=juega(fen,ev.pv,8),B=ls[0];if(!B)return '';const c=B.color,riv=c==='w'?'b':'w';
  if(B.san.includes('#'))return 'es mate';
  if(ev.mate!=null&&(ev.mate>0)===(c==='w'))return `lleva a mate en ${Math.abs(ev.mate)}`;
  const g=saldo(fen,ev.pv,c);
  const d=doble(B.fen,B.to);if(B.captured)return `${g>=1?'gana':legales(B.fen).some(x=>x.to===B.to)?'cambia':'captura'} ${el_(B.captured)} de ${B.to}${d.length?` y ataca ${lista(d,()=>'su')}`:''}`;
  if(d.length>1&&g>=1)return `ataca a la vez ${lista(d,()=>'su')}`;
  if(/^O-O/.test(B.san))return 'pone tu rey a salvo';
  if(new Chess(fen).in_check())return 'es la mejor forma de salir del jaque';
  const am=legales(flipT(fen)).filter(m=>m.captured&&VAL[m.captured]>=3&&(VAL[m.captured]>VAL[m.piece]||!defendida(fen,m)));
  for(const m of am){
    if(m.to===B.from)return `aparta ${el_(B.piece)}, que estaba atacad${FEM[B.piece]?'a':'o'}`;
    if(!legales(B.fen).some(x=>x.to===m.to&&x.captured&&(VAL[x.captured]>VAL[x.piece]||!defendida(flipT(B.fen),x))))return `protege ${el_(m.captured)} de ${m.to}`;
  }
  if(g>=1)return 'gana material en pocas jugadas';
  if(B.san.includes('+'))return 'da jaque y obliga al rival a responder';
  const fila=c==='w'?'1':'8';
  if((B.piece==='n'||B.piece==='b')&&B.from[1]===fila)return `saca ${el_(B.piece)} a jugar`;
  if(B.piece==='p'&&'de'.includes(B.to[0])&&'45'.includes(B.to[1]))return 'ocupa el centro';
  if(B.piece==='p'&&(c==='w'?+B.to[1]>=6:+B.to[1]<=3))return 'acerca el peón a la coronación';
  if(B.piece==='r')return 'activa la torre';
  return 'mejora tu posición';
}
/* tras capturar con m (en el turno contrario a fen), ¿puede recapturar el dueño? */
function defendida(fen,m){const d=new Chess(flipT(fen));if(!d.move(m))return true;return d.moves({verbose:true}).some(x=>x.to===m.to)}

/* ---------- PGN ---------- */
function limpia(t){
  t=t.replace(/\r/g,'').replace(/^\uFEFF/,'');const hd=[],mv=[];for(const l of t.split('\n'))(/^\s*\[\w+\s+"/.test(l)?hd:mv).push(l);
  let s='',d=0,b=0,sc=0;for(const ch of mv.join('\n')){if(b){if(ch==='}')b=0;continue}if(sc){if(ch==='\n')sc=0;continue}
    if(ch==='{'){b=1;continue}if(ch===';'){sc=1;continue}if(ch==='('){d++;continue}if(ch===')'){d=Math.max(0,d-1);continue}if(!d)s+=ch}
  return {hd:hd.join('\n'),mv:s.replace(/\$\d+/g,' ').replace(/\d+\s*\.+/g,' ').replace(/[!?]+/g,'').replace(/\s+/g,' ').trim()};
}
function lee(txt){
  const {hd,mv}=limpia(txt),h={};hd.replace(/\[\s*(\w+)\s+"((?:[^"\\]|\\.)*)"\s*\]/g,(_,k,v)=>{h[k]=v});
  let c;try{c=new Chess(h.FEN||undefined)}catch(e){return null}
  const fen0=c.fen(),jug=[];let resto=0;
  for(const t of mv.split(' ')){if(!t)continue;if(/^(1-0|0-1|1\/2|\*)/.test(t))break;const m=c.move(t,{sloppy:true})||c.move(t.replace(/0/g,'O'),{sloppy:true});if(!m){resto=1;break}jug.push(m.san)}
  if(!jug.length)return null;
  return {h,fen0,jug,resto};
}
function leeVarias(txt){
  txt=txt.replace(/\r/g,'').trim();const tr=txt.split(/\n(?=\[Event\s+")/).filter(x=>x.trim());
  return tr.map(x=>({x:x.trim(),p:lee(x)})).filter(x=>x.p);
}
/* partida guardada → partida con posiciones */
function monta(d){
  const c=new Chess(d.fen0||INI),pos=[{fen:c.fen()}],mv=[];
  for(const s of d.jug){const f=c.fen(),m=c.move(s,{sloppy:true});if(!m)break;mv.push({...m,fb:f,fen:c.fen(),num:+f.split(' ')[5],uci:m.from+m.to+(m.promotion||'')});pos.push({fen:c.fen()})}
  const u=pos[pos.length-1];if(c.in_checkmate())u.ev={term:c.turn()==='w'?0:100};else if(c.in_draw())u.ev={term:50};
  (d.ev||[]).forEach((e,k)=>{if(e&&pos[k]&&!pos[k].ev)pos[k].ev={cp:e[0],mate:e[1],pv:e[2]?e[2].split(' '):[],best:(e[2]||'').split(' ')[0]||null,depth:e[3]}});
  const G={d,pos,mv};clasifica(G);return G;
}
const guardaEv=G=>G.pos.map(p=>p.ev&&p.ev.term==null?[p.ev.cp??null,p.ev.mate??null,(p.ev.pv||[]).join(' '),p.ev.depth||0]:null);
/* mismos umbrales que Lichess: caída de probabilidad de victoria de 5, 10 y 15 puntos */
function clasUna(antes,desp,esMejor){const drop=Math.max(0,antes-desp);return {drop:esMejor?0:drop,cls:esMejor?'best':drop>=15?'grave':drop>=10?'error':drop>=5?'imp':'ok'}}
function clasifica(G){G.mv.forEach((m,i)=>{const a=G.pos[i].ev,b=G.pos[i+1].ev;if(!a||!b||a.term!=null){m.cls=null;return}
  m.antes=Wde(a,m.color);m.desp=Wde(b,m.color);Object.assign(m,clasUna(m.antes,m.desp,m.uci===a.best||(b.term!=null&&b.term!==50)));m.lib=!G.d.fen0&&i<(G.d.lib||0)&&!!enLibro(m.fen);if(m.lib&&m.drop<10)m.cls='libro'})}
/* precisión al estilo Lichess: media ponderada por volatilidad + media armónica */
function precision(G){
  const w=G.pos.map(p=>W(p.ev)),n=G.mv.length,r={w:null,b:null};if(!n||G.pos.some(p=>!p.ev))return r;w[0]=W({cp:15});
  const k=Math.max(2,Math.min(8,Math.floor(n/10))),win=[];for(let i=0;i<k-2;i++)win.push(w.slice(0,k));for(let i=0;i+k<=w.length;i++)win.push(w.slice(i,i+k));
  const sd=a=>{const m=a.reduce((x,y)=>x+y,0)/a.length;return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length)};
  const pes=win.map(a=>Math.max(.5,Math.min(12,sd(a))));
  for(const c of ['w','b']){const L=G.mv.map((m,i)=>({m,p:pes[i]??.5})).filter(x=>x.m.color===c).map(x=>({p:x.p,a:Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*x.m.drop)-3.1669+1))}));
    if(!L.length)continue;const P=L.reduce((s,x)=>s+x.p,0);r[c]=Math.round((L.reduce((s,x)=>s+x.p*x.a,0)/P+L.length/L.reduce((s,x)=>s+1/Math.max(1,x.a),0))/2)}
  return r;
}
function fase(G,i){const f=G.pos[i].fen.split(' ')[0];const pz=(f.match(/[nbrqNBRQ]/g)||[]).length;return pz<=6?'final':i<20?'apertura':'medio'}
/* Libro: posiciones de lichess-org/chess-openings (CC0) y de los cursos. libro.txt = nombres | posiciones con peso y nombre */
let LIB=null,LIBN=[];
const clave=f=>hash(f.split(' ').slice(0,3).join(' '));
async function cargaLibro(){const t=await (await fetch('libro.txt')).text(),[a,b]=t.split('\n');LIBN=a.split('|');const m=new Map();for(const x of b.split(';')){const [k,w,n]=x.split(',');m.set(k,{w:parseInt(w,36),n:n?LIBN[parseInt(n,36)]:''})}LIB=m}
const enLibro=f=>LIB&&LIB.get(clave(f));
function sigueLibro(fen){if(!LIB)return [];return legales(fen).map(m=>{const c=new Chess(fen);c.move(m);const e=enLibro(c.fen());return e&&{san:m.san,u:m.from+m.to,w:e.w,n:e.n}}).filter(Boolean).sort((a,b)=>b.w-a.w)}
/* nombre más concreto alcanzado y última jugada (en medias jugadas) que sigue en el libro */
function apertura(jug,fen0){const r={n:'',k:0};if(!LIB||fen0)return r;const c=new Chess();for(let i=0;i<Math.min(jug.length,40);i++){if(!c.move(jug[i],{sloppy:true}))break;const e=enLibro(c.fen());if(e){r.k=i+1;if(e.n)r.n=e.n}}return r}
