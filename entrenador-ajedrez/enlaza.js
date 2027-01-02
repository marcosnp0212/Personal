/* Une el texto de un libro con el tablero. Recibe los bloques de un capítulo y dice qué jugada es cada trozo y en qué posición se juega.
   Solo enlaza lo que es legal: lo que no encaja se queda como texto. */
const ES={R:'K',D:'Q',T:'R',A:'B',C:'N'},FIG={'♔':'K','♕':'Q','♖':'R','♗':'B','♘':'N','♙':'','♚':'K','♛':'Q','♜':'R','♝':'B','♞':'N','♟':''};
const JUG=/(?<![\p{L}\d])(?:(\d{1,3})\s?(?:\.\s?(…|\.{2,3}|\.\s\.)?|(…|\.{3}))\s*(?:(…|\.{2,3})\s*)?)?((?:[RDTACKQBN♔-♟]\s?[a-h]?[1-8]?(?:\s?[x:×]\s?)?[a-h][1-8]|[a-h]\s?[x:×]\s?[a-h][1-8](?:\s?=?\s?[DTACQRBN♕-♘♛-♞](?![\p{L}\d]))?|[a-h][1-8](?:\s?=?\s?[DTACQRBN♕-♘♛-♞](?![\p{L}\d]))?|[0O]\s?[-–—]\s?[0O]\s?[-–—]\s?[0O]|[0O]\s?[-–—]\s?[0O]))(?![\d\p{L}]|[-–]\s?[a-h][1-8])((?:\+\+|[+#†‡])?)\s?((?:!!|\?\?|!\?|\?!|!|\?)?)/gu;
const solo=f=>f.split(' ')[0];
import {jugada,legales} from './jugada.js';
export function crea(){
  const memo=new Map();
  /* juega «san» desde «fen»; null si no es legal */
  const juega=(fen,san)=>{const k=fen+san;let r=memo.get(k);if(r===undefined){r=jugada(fen,san);if(memo.size>2e4)memo.clear();memo.set(k,r)}return r};
  const lee=(t,es)=>{let s=t.replace(/\s/g,'').replace(/[:×]/g,'x').replace(/[–—]/g,'-');if(/^[0O]-/.test(s))return s.replace(/0/g,'O');s=s.replace(/[♔-♟]/gu,c=>FIG[c]??c);if(es)s=s.replace(/^[RDTAC]/,c=>ES[c]).replace(/=?([DTAC])$/,(_,c)=>'='+ES[c]);else s=s.replace(/^([a-h].*?)=?([QRBN])$/,'$1=$2');return s};
  const todas=new Map(),posibles=f=>{let r=todas.get(f);if(!r){r=[];for(let i=0;i<64;i++)r.push(...legales(f,'abcdefgh'[i&7]+(8-(i>>3))));if(todas.size>400)todas.clear();todas.set(f,r)}return r};
  /* una jugada mal escrita o que falta: se prueba cuál de las posibles deja jugar las que vienen después. s: lo escrito; sig: las siguientes */
  const repara=(fen,s,sig,es)=>{const L=lee(s,es),d=(/([a-h][1-8])(?=\+|#|=|$|[^a-h1-8]*$)/.exec(L)||[])[1]||'',pz=/^[KQRBN]/.test(L)?L[0]:/^[a-h]/.test(L)?'':null,CO={c:'e',e:'c',1:'7',7:'1',3:'8',8:'36',6:'8',5:'6',b:'h',h:'b',f:'t',d:'a',a:'d',g:'q'};sig=sig.slice(0,6);let m1=null,v2=-9;
    for(const m of posibles(fen)){let f=m.fen,k=0;for(const x of sig){const r=juega(f,lee(x,es));if(!r)break;f=r.fen;k++}
      const mp=/^[KQRBN]/.test(m.san)?m.san[0]:'';let v=0;if(d){if(m.a===d)v+=2;else{const q=(m.a[0]!==d[0]?1:0)+(m.a[1]!==d[1]?1:0);if(q===1&&(CO[d[0]]?.includes(m.a[0])||CO[d[1]]?.includes(m.a[1])))v+=1.2;else v-=.5}}if(pz!==null&&mp===pz)v+=1;
      const w=k*1.5+v;if(k<Math.min(sig.length,d?2:4)||k<sig.length&&k<4||sig.length<(v>=2?1:2)||v<(d?1:0))continue;if(!m1||w>m1.w){v2=m1?m1.w:-9;m1={w,m}}else if(w>v2)v2=w}
    return m1&&m1.w-v2>.45?m1.m:null};
  const turno=(pos,neg)=>{const c=pos.split('/'),t=(i,j)=>{let k=0;for(const x of c[i])if(/\d/.test(x))k+=+x;else{if(k===j)return x;k++}return ''};let e='';if(t(7,4)==='K'){if(t(7,7)==='R')e+='K';if(t(7,0)==='R')e+='Q'}if(t(0,4)==='k'){if(t(0,7)==='r')e+='k';if(t(0,0)==='r')e+='q'}return `${pos} ${neg?'b':'w'} ${e||'-'} - 0 1`};
  const INI='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  /* idioma de las letras: si hay torres, damas, alfiles o caballos en español, es español */
  const idioma=B=>{let e=0,i=0;for(const b of B)if(b.x){e+=(b.x.match(/(?<!\p{L})[DTAC]x?[a-h][1-8]/gu)||[]).length;i+=(b.x.match(/(?<!\p{L})[KQBN]x?[a-h][1-8]/gu)||[]).length}return e>=i};
  return {juega,idioma,enlaza(B,es=idioma(B),num){
    const N=[],nodo=(r,p,pad,bl)=>{N.push({...r,p,pad,bl});return N.length-1};
    let H=new Map(),dia=[],prin=null,LM=new Map(),LC=null,may0=-1; /* LM: la línea de la partida; LC: la variante del comentario anterior; una línea es media jugada → posición antes de ella */
    /* la partida suele ir en negrita o centrada y las variantes no: se mira si este libro lo hace */
    const jug=b=>{let n=0;for(const m of b.x.matchAll(JUG))n+=m[0].length;return n>b.x.length*.55};let es1=0,es0=0;for(const b of B)if(b.x&&jug(b)){if(b.neg||b.cen)es1++;else es0++}const estilo=es1>4&&es1>es0*.15; /* H: posiciones conocidas antes de la media jugada p; prin: la última de la partida */
    const mete=(p,x)=>{const l=H.get(p)||[];l.unshift(x);if(l.length>12){let i=l.length-1;while(i>0&&l[i].m)i--;l.splice(i||l.length-1,1)};H.set(p,l)};
    const sal=[];let fin=null; /* fin: la última jugada de la partida enlazada, para los comentarios del párrafo siguiente */
    /* todas las jugadas de la partida, seguidas, para mirar hacia delante al reparar */
    const TL=[];B.forEach((b,ib)=>{if(!b.x||!(b.neg||b.cen||!estilo)||!jug(b))return;let p=null,z=-1;for(const m of b.x.matchAll(JUG)){if(m[1]&&+m[1]>0)p=+m[1]*2-2+(m[2]||m[3]||m[4]?1:0);else if(p!==null&&/^[\s,;…]*$/.test(b.x.slice(z,m.index)))p++;else p=null;z=m.index+m[0].length;if(p!==null)TL.push({ib,a:m.index,p,s:m[5]})}});
    const luego=(ib,a,p)=>{let i=TL.findIndex(x=>x.ib===ib&&x.a>=a);const o=[];for(;i>=0&&i<TL.length&&TL[i].p===p;i++,p++)o.push(TL[i].s);return o};
    /* num: diagramas numerados de capítulos anteriores; los de este se van apuntando */
    num=new Map(num||[]);const pieN=b=>b.num?String(b.num):(/^(?:Ejercicio |Diagrama )?(\d{1,2}[.,]\d{1,2})(?!\d)/.exec(b.pie||'')||[])[1]?.replace(',','.');
    const posD=b=>({pos:solo(b.fen),p:null,n:null,fen:null,cor:0,tur:b.tur});
    const LIB=es;B.forEach((b,ib)=>{if(b.x){if(/(?<!\p{L})[DTAC]x?[a-h]?[1-8]?x?[a-h][1-8]/u.test(b.x))es=true;else if(/(?<!\p{L})[KQN]x?[a-h]?[1-8]?x?[a-h][1-8]/u.test(b.x))es=false;else if(b.k==='h')es=LIB}
      if(b.k==='d'){if(b.fen){const s=solo(b.fen),nn=pieN(b);if(nn)num.set(nn,b);
          /* si la partida acaba de llegar ahí, manda la partida: sabe a quién le toca y corrige una pieza mal leída */
          let q=null;for(const [p,l] of H)for(const x of l){const d=dif(solo(x.fen),s);if(d<=2&&(!q||d<q.d||d===q.d&&x.n>q.x.n))q={d,x,p}}
          const e={pos:q?solo(q.x.fen):s,ib,p:q?q.p:null,n:q?q.x.n:null,fen:q?q.x.fen:null,cor:q?q.d:0,tur:b.tur};dia.unshift(e);if(dia.length>3)dia.pop();sal[ib]={d:e}}return}
      if(!b.x)return;if(b.k==='h'&&b.n<4){dia=[];fin=null;if(b.n<3){H=new Map();prin=null;LM=new Map();LC=null}}
      /* «3» o «2.05 …» al principio: la solución de ese ejercicio */
      if(num.size){const m=/^(?:Ejercicio\s*)?(\d{1,2})[.)]?$/i.exec(b.x)||/^(\d{1,2}\.\d{2})(?=\s)/.exec(b.x),d=m&&num.get(m[1]);if(d){H=new Map();prin=null;LM=new Map();LC=null;dia=[posD(d)]}}
      const S=[],T=[];let u=null,niv=0,ult=0,rep=0,np=0;const pila=[0];
      for(const m of b.x.matchAll(JUG)){for(const c of b.x.slice(ult,m.index))if(c==='('||c==='['){niv++;pila.push(++np)}else if((c===')'||c===']')&&niv){niv--;pila.pop()}ult=m.index+m[0].length;
        const num=m[1]&&+m[1]>0?+m[1]:0,neg=!!(m[2]||m[3]||m[4]),i=m.index+m[0].indexOf(m[5],m[1]?m[1].length:0),t={a:m.index,i,z:i+m[5].length+m[6].length+(m[7]?m[0].length-(m[0].lastIndexOf(m[7])+m[7].length)>=0?m.index+m[0].lastIndexOf(m[7])+m[7].length-(i+m[5].length+m[6].length):0:0),s:m[5],g:m[7],niv,pi:[...pila],jq:/[#†‡]|\+\+/.test(m[6])||m[6]==='+'&&!/^\s?[-–—/=]/.test(b.x.slice(m.index+m[0].lastIndexOf('+')+1)),p:num?num*2-2+(neg?1:0):null};
        if(t.p===null){const e=u&&b.x.slice(u.z,t.a);/* la respuesta va pegada, sin número */if(u&&u.p!==null&&u.niv===niv&&/^[\s,;…]*(?:(?:mate|jaque|[=±∓+\-–²³µƒ÷™∞])[\s,;]*)?$/u.test(e))t.p=u.p+1;else if(u&&u.p!==null&&/^\s*[\[(][^\])]*[\])]\s*$/.test(e))t.p=u.p+1}
        T.push(t);u=t}
      const mayor=T.length&&T.reduce((a,t)=>a+t.z-t.a,0)>b.x.length*.4&&(!estilo||b.neg||b.cen);
      /* cada paréntesis es una línea que sale de la que lo rodea: al cerrarlo se vuelve a esta */
      const LN=new Map([[0,new Map(LM)]]),linea=t=>{let L=LN.get(0);for(const k of t.pi){if(!LN.has(k))LN.set(k,new Map(L));L=LN.get(k)}return L};
      const sigue=(L,p,c,J)=>{if(L.get(p)?.fen!==c.fen){L.clear();L.set(p,{fen:c.fen,n:c.n})}for(const k of [...L.keys()])if(k>p)L.delete(k);for(const q of J)L.set(++p,q)};
      /* la jugada escrita, con sus «x» y «+», tiene que cuadrar con la del tablero */
      const va=(f,x)=>{const L=lee(x.s,es),r=juega(f,L)||juega(f,lee(x.s,!es));return !r||/x/.test(L)&&!/x/.test(r.san)||x.jq&&!/[+#]/.test(r.san)?null:r},cu=f=>solo(f).replace(/[\d/]/g,'').length,peca=(r,x)=>(!/[x:×]/.test(x.s)&&cu(r.fen)<cu(r.ant)?1:0)+(/[+#]/.test(r.san)&&!x.jq?1:0);
      const HE=[];let alt=null;
      /* jugadas sin número: «si Rg4», «amenazando Dh7», «en lugar de Cf6». Cuelgan de la última jugada enlazada: la sustituyen (A), la siguen (B)
         o son lo que haría el mismo bando si volviera a mover (C). Manda lo que dice la frase y que sea legal; si caben dos lecturas, se queda como texto */
      const suelta=i=>{const t=T[i],pre=b.x.slice(Math.max(0,t.a-90),t.a),fr=pre.slice(Math.max(pre.lastIndexOf('. ')+1,pre.lastIndexOf(';')+1,pre.lastIndexOf(':')+1,0));
        if(/(?:blancas|negras)\s*:[^:]*$/i.test(b.x.slice(Math.max(0,t.a-120),t.a))||/(?<!\p{L})(?:el|la|los|las|del|al|su|sus|un|una|casilla|peón|columna|diagonal|en|de(?<!(?:lugar|vez|seguid[oa]|causa|idea|amenaza|medio|además|después|antes) de))\s*$/iu.test(fr))return 0;
        const u=HE.findLast(x=>t.pi.includes(x.g))||(fin&&ib-fin.ib<=2&&!HE.length&&!T.slice(0,i).some(x=>x.p!==null)?fin:null);if(!u||u.ib===ib&&t.a-u.z>170)return 0;
        /* entre medias hay una jugada que no se pudo enlazar: ya no se sabe dónde estamos */
        if(u.ib===ib&&T.some(x=>x.a>u.a&&x.a<t.a&&x.p!==null&&x.niv===u.niv&&!HE.some(h=>h.a===x.a)))return 0;
        const R=[t];for(let j=i+1;j<T.length&&T[j].p===null&&T[j].niv===t.niv&&/^[\s,;…]*$/.test(b.x.slice(T[j-1].z,T[j].a));j++)R.push(T[j]);
        /* manda la expresión más cercana a la jugada */
        const cae=r=>{let k=-1;for(const m of fr.matchAll(r))k=m.index;return k},kC=cae(/amenaz|intenci[oó]n de|(?:con la|la) idea|para (?:seguir|jugar|poder)|prepara|con objeto|seguid[oa]s? (?:de|por)|evita|impedi|impide/gi),kA=cae(/(?<!\p{L})(?:si|en (?:lugar|vez) de|hubie\p{L}*|habría|era|o|mejor|preferible|tampoco|alternativa|también|cabía|podía\p{L}*)(?!\p{L})/giu),kB=cae(/a causa|respuesta|respond|contest|replic|réplica|entonces|sigue|seguiría|debido|por(?: medio)?\s*$/gi),ame=kC>=0,si=kA>=0,tras=kB>=0;
        const pega=/(?<!\p{L})(?:si|con|jugar|jugado|jugando|jugase|juegan?|jugaran?|hacer|de|por|entonces|o|movida|jugada|amenaz\p{L}*|después|tras|evitar|impedir|es|era|a|blancas|negras)[\s,(«:]*$/iu.test(fr)||/^\s*$/.test(fr),/* «Cd5 o Cf5»: otra opción en el mismo sitio; «Rb7 y Ta8»: la siguiente del mismo bando */ne=u.ib===ib?/^\s*,?\s*(o|u|como|ni|y|e)\s+(?:con |de |por )?$/i.exec(b.x.slice(u.z,t.a))?.[1].toLowerCase():'',nx=ne?/^[ye]$/.test(ne)?'C':'A':'';if(!nx&&!/^[RDTACKQBN♔-♟O0]/u.test(t.s)&&!/[x:×]/.test(t.s)&&!/(?<!\p{L})(?:si|con|jugar|jugado|jugando|juegan?|lugar de|vez de|seguid[oa] de|entonces|o|a causa de|amenaz\p{L}*|movida|jugada|evitar|impedir)\s*$/iu.test(fr))return 0;
        const bd=[...fr.matchAll(/(?<!\p{L})(?:las|el|del) (blanc|negr)\p{L}*/giu)].at(-1),lado=bd?bd[1].toLowerCase()==='blanc'?0:1:null,q=u.fen.split(' ');q[1]=q[1]==='w'?'b':'w';q[3]='-';
        const O=[{k:'A',p:u.p,fen:u.ant,n:u.pad},{k:'B',p:u.p+1,fen:u.fen,n:u.n}];if(ame||nx==='C')O.push({k:'C',p:u.p+2,fen:q.join(' '),n:u.n});
        let V=[];for(const o of O){if(nx&&o.k!==nx)continue;let f=o.fen;const L=[];for(const x of R){const r=va(f,x);if(!r)break;L.push(r);f=r.fen}if(!L.length||L.length<R.length&&!/[,;]/.test(b.x.slice(R[L.length-1].z,R[L.length].a)))continue;V.push({...o,L})}
        if(nx);else if(lado!==null&&V.some(v=>v.p%2===lado))V=V.filter(v=>v.p%2===lado);else if(lado!==null)return 0;
        if(V.length>1){const w=k=>V.find(v=>v.k===k);const e=[[kA,w('A')],[kB,w('B')],[kC,w('C')]].filter(x=>x[0]>=0&&x[1]).sort((a,b)=>b[0]-a[0])[0]?.[1];V=e?[e]:[]}
        const v=V[0];if(!v||!nx&&(!pega&&!si&&!ame&&!tras&&lado===null||v.k==='A'&&!si&&lado===null))return 0;
        let pad=v.n,f=v.fen,p=v.p;v.L.forEach((r,q)=>{const x=R[q],an=pad;pad=nodo(r,p+1,pad,ib);S.push([x.a,x.z,pad,x.g]);HE.push({a:x.a,z:x.z,p,ant:f,fen:r.fen,n:pad,pad:an,g:t.pi.at(-1),niv:t.niv,ib});f=r.fen;p++});
        alt=v.k==='C'?null:{p,fen:f,n:pad,z:R[v.L.length-1].z,niv:t.niv};return v.L.length};
      const RT=new Map();for(let i=0;i<T.length;){const t=T[i],gr=t.pi.at(-1);if(t.p===null){i+=suelta(i)||1;continue}
        /* la línea se cortó antes de esta jugada: no puede colgar de nada conocido */
        if(RT.has(gr)&&t.p>RT.get(gr)){i++;continue}let j=i+1;while(j<T.length&&T[j].p===T[j-1].p+1&&T[j].niv===t.niv)j++;
        const R=T.slice(i,j),C=[],ya=new Set(),LI=linea(t),add=(c,w,fia)=>{if(!c)return;const k=solo(c.fen)+c.fen.split(' ')[1];if(!ya.has(k)){ya.add(k);C.push({fen:c.fen,n:c.n,w,fia})}};
        /* fia: la posición es la que toca por el orden del texto. A las demás se les pide que encaje la línea entera */
        /* «si Rg4, entonces 5.Dg6+»: sigue a la jugada suelta de esa misma frase */
        const A=alt&&alt.p===t.p&&alt.niv===t.niv&&t.a-alt.z<80&&!/[.;()]/.test(b.x.slice(alt.z,t.a))?alt:null;if(A)add(A,-.5,2);
        if(mayor&&t.niv===0&&prin&&prin.p===t.p)add(prin,0,2);
        add(LI.get(t.p),0,2);
        if(t.p===0)add({fen:INI,n:null},.5,1);
        add(LM.get(t.p),.5,1);
        if(!mayor&&LC)add(LC.get(t.p),1,0);
        for(const d of dia){if(d.p!==null){if(d.p===t.p)add(d,1,1)}else if(d.ply===undefined||d.ply===t.p||t.p<2&&d.ply<2)if(!d.tur||d.ply!==undefined||t.p>1||(d.tur==='b')===!!(t.p%2))add({fen:turno(d.pos,t.p%2),n:null},d===dia[0]?1:3,d===dia[0]||d.ply===t.p?1:0);}
        for(const x of H.get(t.p)||[])if(x.m||x.ib>=may0)add(x,4,0);
        for(let k=ib+1,v=0;k<B.length&&k<ib+9&&v<2;k++)if(B[k].k==='d'&&B[k].fen){v++;const s=turno(solo(B[k].fen),t.p%2);if((B[k].tur?(B[k].tur==='b')===!!(t.p%2):t.p<2)&&t.p<2)add({fen:s,n:null},5+v,0)}
        /* amenazas: «se amenaza 23.dxe6» es lo que jugaría ese bando si el otro pasara */
        if(/amenaz|idea|seguid|plan|threat/i.test(b.x.slice(Math.max(0,t.a-60),t.a))){const x=LI.get(t.p-1)||LM.get(t.p-1);if(x){const q=x.fen.split(' ');q[1]=q[1]==='w'?'b':'w';q[3]='-';add({fen:q.join(' '),n:x.n},3,0)}}
        let best=null;for(const c of C){let f=c.fen,k=0,z=0;const L=[];for(const x of R){const r=va(f,x);if(!r)break;z+=peca(r,x);L.push(r);f=r.fen;k++}
          /* a medias solo vale si la posición es de fiar: más vale dejarla sin enlazar que enseñar otra */
          if(!k||k<R.length&&(c.fia===0?k<5:c.fia===1?k<2&&!mayor||k<R.length/4:!mayor&&k<2&&R.length>3))continue;const v=k*10-c.w*(c.fia?1:3)-z*1.5;if(!best||v>best.v)best={v,k,L,c}}
        /* reparar: falta la jugada anterior, o esta está mal escrita */
        const seguir=(a,q)=>{const r=T.filter(x=>x.a>a&&x.niv===t.niv),o=[];for(const x of r){if(x.p!==q)break;o.push(x.s);q++}if(!mayor)return o;const l=luego(ib,a+1,q);return o.concat(l)};
        if(!best){const base=mayor&&prin&&t.niv===0?prin:LI.get(t.p)&&{p:t.p,...LI.get(t.p)};
          if(base&&base.p===t.p-1&&mayor){const cola=(i?b.x.slice(T[i-1].z,t.a):b.x.slice(0,t.a)).slice(-9),q=/([a-h][1-8])\D*$/.exec(cola.replace(/\d{1,3}\s?\.+\s*$/,'')),m=repara(base.fen,q?'Z'+q[1]:'',[t.s,...seguir(t.a,t.p+1)],es);
            if(m){const n=nodo(m,t.p,base.n,ib);mete(t.p,{fen:m.fen,n,ib,m:true});LI.set(t.p,{fen:m.fen,n});LM.set(t.p,{fen:m.fen,n});may0=ib;prin={p:t.p,fen:m.fen,n};continue}}
          if(base&&base.p===t.p){const m=repara(base.fen,t.s,seguir(t.a,t.p+1),es);if(m){const n=nodo(m,t.p+1,base.n,ib);mete(t.p+1,{fen:m.fen,n,ib,m:mayor&&t.niv===0});sigue(LI,t.p,base,[{fen:m.fen,n}]);if(mayor&&t.niv===0){sigue(LM,t.p,base,[{fen:m.fen,n}]);may0=ib}S.push([t.a,t.z,n,t.g,1]);if(mayor&&t.niv===0)prin={p:t.p+1,fen:m.fen,n};rep++;i++;continue}}}
        if(!best){/* la línea se corta aquí: lo que siga no puede colgar de posiciones viejas */RT.set(gr,t.p);if(t.niv===0&&mayor){for(const q of [...H.keys()])if(q>t.p)H.delete(q);for(const q of [...LM.keys()])if(q>t.p)LM.delete(q)}i++;continue}
        if(best.c.n===null&&t.p>0){const d=dia.find(d=>d.p===null&&solo(best.c.fen)===d.pos);if(d)d.ply=t.p;mete(t.p,{fen:best.c.fen,n:-1,ib,m:mayor})}
        RT.delete(gr);let pad=best.c.n,p=t.p;const QS=[];const may=mayor&&t.niv===0&&!(A&&best.c.fen===A.fen);let an=best.c.fen;best.L.forEach((r,q)=>{const x=R[q],pa=pad;pad=nodo(r,p+1,pad,ib);HE.push({a:x.a,z:x.z,p,ant:an,fen:r.fen,n:pad,pad:pa,g:gr,niv:t.niv,ib});an=r.fen;p++;mete(p,{fen:r.fen,n:pad,ib,m:may});QS.push({fen:r.fen,n:pad});S.push([x.a,x.z,pad,x.g])});sigue(LI,t.p,best.c,QS);if(may){sigue(LM,t.p,best.c,QS);may0=ib}
        if(may){prin={p,fen:best.L.at(-1).fen,n:pad};fin=HE.at(-1)}
        i+=best.k}
      if(S.length)LC=mayor?null:LN.get(0);if(S.length||T.length)sal[ib]={m:S,may:!!mayor,tot:T.filter(t=>t.p!==null).length}});
    return {N,sal}}}}
/* casillas distintas entre dos posiciones; 9 si son demasiadas o si la diferencia es una jugada hecha (otro momento, no un error de lectura) */
function dif(a,b){const e=f=>f.replace(/\//g,'').replace(/\d/g,d=>'.'.repeat(d));a=e(a);b=e(b);const D=[];for(let i=0;i<64;i++)if(a[i]!==b[i]){D.push(i);if(D.length>2)return 9}
  if(D.length===2){const [i,j]=D;if(a[i]===b[j]&&b[i]==='.'||a[j]===b[i]&&b[j]==='.'||b[i]===a[j]&&a[i]==='.'||b[j]===a[i]&&a[j]==='.')return 9}return D.length}
