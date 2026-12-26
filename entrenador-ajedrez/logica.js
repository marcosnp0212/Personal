/* Reglas, lectura de PGN, clasificación de jugadas y explicaciones locales (sin gastar uso de Claude). */
const INI='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const VAL={p:1,n:3,b:3,r:5,q:9,k:0};
const NOM={p:'peón',n:'caballo',b:'alfil',r:'torre',q:'dama',k:'rey'};
const FEM={r:1,q:1};
const el_=t=>(FEM[t]?'la ':'el ')+NOM[t];
const CLS={brillante:{n:'Brillante',s:'!!',c:'var(--bri)'},genial:{n:'Genial',s:'!',c:'var(--gen)'},grave:{n:'Error grave',s:'??',c:'var(--grave)'},error:{n:'Error',s:'?',c:'var(--error)'},imp:{n:'Imprecisión',s:'?!',c:'var(--imp)'},best:{n:'La mejor',s:'★',c:'var(--bien)'},libro:{n:'De libro',s:'L',c:'#8a5a2b'},ok:{n:'Buena',s:'✓',c:'var(--mute)'}};
const MAL=['grave','error','imp'];
let NOTA='es';
const san=s=>NOTA==='es'?String(s||'').replace(/[NBRQK]/g,c=>({N:'C',B:'A',R:'T',Q:'D',K:'R'}[c])):String(s||'');
const hash=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i)}return (a>>>0).toString(36)+(b>>>0).toString(36)};
const uci=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});
const turno=f=>f.split(' ')[1];
const flipT=f=>{const p=f.split(' ');p[1]=p[1]==='w'?'b':'w';p[3]='-';return p.join(' ')};

function W(ev){if(!ev)return 50;if(ev.term!=null)return ev.term;if(ev.mate!=null)return ev.mate>0?100:0;return 50+50*(2/(1+Math.exp(-0.00368208*Math.max(-1000,Math.min(1000,ev.cp))))-1)}
const Wde=(ev,c)=>c==='w'?W(ev):100-W(ev);
function evTxt(ev){if(!ev)return '…';if(ev.term!=null)return ev.term===50?'tablas':'mate';if(ev.mate!=null)return (ev.mate>0?'+':'−')+'M'+Math.abs(ev.mate);const v=Math.round(ev.cp/10)/10;return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1).replace('.',',')}
function juega(fen,pv,n=8){const c=new Chess(fen),o=[];for(const u of (pv||[]).slice(0,n)){const m=c.move(uci(u));if(!m)break;o.push({...m,fen:c.fen()})}return o}
function numera(fen,ms){const p=fen.split(' ');let n=+p[5],w=p[1]==='w',s='';ms.forEach((m,i)=>{const t=san(m.san||m);if(w)s+=n+'.'+t+' ';else{s+=(i?'':n+'…')+t+' ';n++}w=!w});return s.trim()}
function mater(fen){let s=0;for(const ch of fen.split(' ')[0]){const v=VAL[ch.toLowerCase()];if(v)s+=ch<'a'?v:-v}return s}
const LEG=new Map();
const legales=f=>{let r=LEG.get(f);if(!r){try{r=new Chess(f).moves({verbose:true})}catch(e){r=[]}if(LEG.size>600)LEG.clear();LEG.set(f,r)}return r.slice()};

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
  return {h,fen0,jug,resto,...relojes(txt,h.TimeControl,jug.length)};
}
/* reloj tras cada jugada, en décimas: chess.com lo pone como [%clk 0:09:58.9]. Las partidas por días no cuentan */
function relojes(txt,ct,n){const m=/^(\d+)(?:\+(\d+))?$/.exec(ct||''),ck=[...txt.matchAll(/\[%clk (\d+):(\d+):([\d.]+)\]/g)].map(x=>Math.round((+x[1]*3600+ +x[2]*60+ +x[3])*10));
  return m&&n&&ck.length===n?{ck,ct:m[1]+'+'+(m[2]||0)}:{}}
function leeVarias(txt){
  txt=txt.replace(/\r/g,'').trim();const tr=txt.split(/\n(?=\[Event\s+")/).filter(x=>x.trim());
  return tr.map(x=>({x:x.trim(),p:lee(x)})).filter(x=>x.p);
}
/* Reproductor rápido de jugadas ya comprobadas (san tal cual lo escribe chess.js): unas 60 veces más rápido que volver a generar todas las
   jugadas legales en cada paso. Devuelve null si algo no cuadra y entonces se usa chess.js. */
const corre=(()=>{
  const DN=[[-1,-2],[1,-2],[-2,-1],[2,-1],[-2,1],[2,1],[-1,2],[1,2]],DR=[[0,1],[0,-1],[1,0],[-1,0]],DB=[[1,1],[1,-1],[-1,1],[-1,-1]],F='abcdefgh';
  const RE=/^([NBRQK])?([a-h])?([1-8])?(x)?([a-h])([1-8])(?:=([QRNB]))?$/,q=i=>F[i&7]+(8-(i>>3));
  /* ¿llega la pieza t desde i hasta j con el camino libre? */
  const llega=(b,t,i,j)=>{const dx=(j&7)-(i&7),dy=(j>>3)-(i>>3),ax=Math.abs(dx),ay=Math.abs(dy);if(!ax&&!ay)return false;
    if(t==='n')return ax*ay===2;if(t==='k')return ax<2&&ay<2;const rec=!ax||!ay,dia=ax===ay;if(t==='r'?!rec:t==='b'?!dia:!rec&&!dia)return false;
    const p=Math.sign(dx)+8*Math.sign(dy);for(let k=i+p;k!==j;k+=p)if(b[k])return false;return true};
  const jaque=(b,c)=>{const r=c==='w'?'K':'k',k=b.indexOf(r);if(k<0)return false;for(let i=0;i<64;i++){const p=b[i];if(!p||(p<'a')===(c==='w'))continue;const t=p.toLowerCase();if(t==='p'){const d=c==='w'?1:-1;if((k>>3)-(i>>3)===d&&Math.abs((k&7)-(i&7))===1)return true}else if(llega(b,t,i,k))return true}return false};
  const pone=b=>{let s='';for(let y=0;y<8;y++){let n=0;for(let x=0;x<8;x++){const p=b[y*8+x];if(p){if(n){s+=n;n=0}s+=p}else n++}if(n)s+=n;if(y<7)s+='/'}return s};
  return (jug,fen0)=>{
    const P=(fen0||INI).split(' '),b=[];for(const h of P[0])if(h>'0'&&h<'9')for(let i=+h;i--;)b.push('');else if(h!=='/')b.push(h);
    let c=P[1],K=P[2],ep=P[3],me=+P[4],n=+P[5];const pos=[P.join(' ')],mv=[];if(b.length!==64)return null;
    for(const s0 of jug){const s=s0.replace(/[+#]$/,''),w=c==='w',M={color:c,from:'',to:'',flags:'n',piece:'p',san:s0};let i=-1,j=-1,ne='-',cap='';
      if(s==='O-O'||s==='O-O-O'){const y=w?56:0,l=s==='O-O';i=y+4;j=l?y+6:y+2;if(b[i]!==(w?'K':'k'))return null;b[j]=b[i];b[i]='';const t=l?y+7:y;b[l?y+5:y+3]=b[t];b[t]='';M.piece='k';M.flags=l?'k':'q'}
      else{const x=RE.exec(s);if(!x)return null;j=(8-x[6])*8+F.indexOf(x[5]);const t=(x[1]||'P').toLowerCase(),yo=w?t.toUpperCase():t;M.piece=t;cap=b[j];
        if(t==='p'){const d=w?8:-8;if(x[4]){i=j+d;i=(i>>3)*8+F.indexOf(x[2]);if(!cap){if(q(j)!==ep)return null;M.flags='e';M.captured='p';b[j+d]=''}else M.flags='c'}else{i=j+d;if(b[i]!==yo){i=j+2*d;M.flags='b';ne=q(j+d)}}if(b[i]!==yo)return null}
        else{const C=[];for(let k=0;k<64;k++)if(b[k]===yo&&(!x[2]||F[k&7]===x[2])&&(!x[3]||8-(k>>3)===+x[3])&&llega(b,t,k,j))C.push(k);
          i=C.length>1?C.find(k=>{const z=b[j];b[j]=yo;b[k]='';const m=jaque(b,c);b[k]=yo;b[j]=z;return !m})??-1:C[0]??-1;if(i<0)return null;if(cap)M.flags='c'}
        if(cap)M.captured=cap.toLowerCase();b[j]=x[7]?(w?x[7]:x[7].toLowerCase()):yo;b[i]='';if(x[7]){M.promotion=x[7].toLowerCase();M.flags+='p'}}
      M.from=q(i);M.to=q(j);if(K!=='-'){if(i===60||j===60)K=K.replace(/[KQ]/g,'');if(i===4||j===4)K=K.replace(/[kq]/g,'');if(i===63||j===63)K=K.replace('K','');if(i===56||j===56)K=K.replace('Q','');if(i===7||j===7)K=K.replace('k','');if(i===0||j===0)K=K.replace('q','');K=K||'-'}
      me=M.piece==='p'||M.captured?0:me+1;if(!w)n++;c=w?'b':'w';ep=ne;pos.push(pone(b)+' '+c+' '+K+' '+ep+' '+me+' '+n);mv.push(M)}
    return {pos,mv}}})();
/* cómo quedó el tablero al final, para las miniaturas */
const finalDe=d=>{const r=corre(d.jug,d.fen0);if(r)return r.pos.at(-1);const c=new Chess(d.fen0||INI);for(const s of d.jug)if(!c.move(s,{sloppy:true}))break;return c.fen()};
/* partida guardada → partida con posiciones */
function monta(d){
  const pos=[],mv=[],r=corre(d.jug,d.fen0);let c;
  if(r){r.pos.forEach(f=>pos.push({fen:f}));r.mv.forEach((m,i)=>mv.push({...m,fb:r.pos[i],fen:r.pos[i+1],num:+r.pos[i].split(' ')[5],uci:m.from+m.to+(m.promotion||'')}));c=new Chess(r.pos.at(-1))}
  else{c=new Chess(d.fen0||INI);pos.push({fen:c.fen()});for(const s of d.jug){const f=c.fen(),m=c.move(s,{sloppy:true});if(!m)break;mv.push({...m,fb:f,fen:c.fen(),num:+f.split(' ')[5],uci:m.from+m.to+(m.promotion||'')});pos.push({fen:c.fen()})}}
  const u=pos[pos.length-1],y=f=>f.split(' ').slice(0,4).join(' '),fu=y(u.fen);if(c.in_checkmate())u.ev={term:c.turn()==='w'?0:100};else if(c.in_draw()||pos.filter(p=>y(p.fen)===fu).length>2)u.ev={term:50};
  (d.ev||[]).forEach((e,k)=>{if(e&&pos[k]&&!pos[k].ev)pos[k].ev={cp:e[0],mate:e[1],pv:e[2]?e[2].split(' '):[],best:(e[2]||'').split(' ')[0]||null,depth:e[3],...e[4]}});
  const G={d,pos,mv};clasifica(G);return G;
}
const guardaEv=G=>G.pos.map(p=>p.ev&&p.ev.term==null?[p.ev.cp??null,p.ev.mate??null,(p.ev.pv||[]).join(' '),p.ev.depth||0,...(p.ev.am||p.ev.th||p.ev.rc||p.ev.s2?[{am:p.ev.am,th:p.ev.th,rc:p.ev.rc,s2:p.ev.s2}]:[])]:null);
/* mismos umbrales que Lichess: caída de probabilidad de victoria de 5, 10 y 15 puntos */
function clasUna(antes,desp,esMejor){const drop=Math.max(0,antes-desp);return {drop:esMejor?0:drop,cls:esMejor?'best':drop>=15?'grave':drop>=10?'error':drop>=5?'imp':'ok'}}
function clasifica(G){G.mv.forEach((m,i)=>{const a=G.pos[i].ev,b=G.pos[i+1].ev;if(!a||!b||a.term!=null){m.cls=null;return}
  m.antes=Wde(a,m.color);m.desp=Wde(b,m.color);Object.assign(m,clasUna(m.antes,m.desp,m.uci===a.best||(b.term!=null&&b.term!==50)));m.lib=!G.d.fen0&&i<(G.d.lib||0)&&!!enLibro(m.fen);if(m.lib&&m.drop<10)m.cls='libro';else m.cls=destaca(G,i)||m.cls})}
/* jugadas que merece la pena mirar por si son geniales o brillantes: buenas, con alternativas y que no sean devolver un cambio */
const mira2=(G,i,tope=2)=>{const m=G.mv[i],p=G.mv[i-1];return ['best','ok','imp','genial','brillante'].includes(m.cls)&&m.drop<tope&&!m.lib&&m.desp>=45&&!m.san.includes('#')&&!(p&&p.captured&&p.to===m.to)&&legales(m.fb).length>1};
/* material que el rival puede llevarse de más tras la jugada; 0 si esa pieza ya estaba perdida antes */
function entregaP(m){const L=legales(m.fen).filter(x=>x.captured&&x.captured!=='p');let r=0;for(const x of L)r=Math.max(r,rinde(m.fen,x));r-=(VAL[m.captured]||0)+(m.promotion?VAL[m.promotion]-1:0);if(r<2)return 0;
  const ya=colgadas(m.fb,m.color==='w'?'b':'w').filter(x=>x.t!=='p')[0];return r-(ya&&ya.sq!==m.from?ya.v:0)>=2?r:0}
/* s2 = la mejor de las otras jugadas (dos líneas de Stockfish). Brillante: entregas material y es lo correcto. Genial: la única que mantiene la partida */
function destaca(G,i){const m=G.mv[i],s=G.pos[i].ev.s2;if(!s||!mira2(G,i))return '';const o=Wde(s,m.color);
  if(m.desp>=50&&o<=90&&s.dif>=-1&&entregaP(m))return 'brillante';
  return s.dif>=15&&o<=80&&!(m.captured&&rinde(m.fb,m)>=VAL[m.captured]&&VAL[m.captured]>=3)?'genial':''}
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
async function cargaLibro(){leeLibro(await (await fetch('libro.txt')).text())}
function leeLibro(t){const [a,b]=t.split('\n');LIBN=a.split('|');const m=new Map();for(const x of b.split(';')){const [k,w,n]=x.split(',');m.set(k,{w:parseInt(w,36),n:n?LIBN[parseInt(n,36)]:''})}LIB=m}
const enLibro=f=>LIB&&LIB.get(clave(f));
function sigueLibro(fen){if(!LIB)return [];return legales(fen).map(m=>{const c=new Chess(fen);c.move(m);const e=enLibro(c.fen());return e&&{san:m.san,u:m.from+m.to,w:e.w,n:e.n}}).filter(Boolean).sort((a,b)=>b.w-a.w)}
/* nombre más concreto alcanzado y última jugada (en medias jugadas) que sigue en el libro */
function apertura(jug,fen0){const r={n:'',k:0};if(!LIB||fen0)return r;const c=new Chess();for(let i=0;i<Math.min(jug.length,40);i++){if(!c.move(jug[i],{sloppy:true}))break;const e=enLibro(c.fen());if(e){r.k=i+1;if(e.n)r.n=e.n}}return r}
