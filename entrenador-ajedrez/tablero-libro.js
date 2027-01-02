/* El tablero de la app. pon(fen, jugada) lo coloca y anima solo lo que cambia; juega({...}) deja mover con toque o arrastre. */
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.textContent=h;return e};
const celda=s=>'abcdefgh'.indexOf(s[0])+(8-s[1])*8,nom=i=>'abcdefgh'[i&7]+(8-(i>>3));
export function tablero(){
  const t=el('div','tab'),fi=el('i','fi'),c=el('div','cua'),co=el('i','co'),de=el('div','de'),a=el('div','a'),pts=el('div','pts');t.append(fi,c,co);de.hidden=a.hidden=true;c.append(de,pts);t.setAttribute('role','img');
  let P=new Map(),gira=false,fen='',J=null,sel=null,L=[],ar=null;
  const v=i=>gira?63-i:i,sitio=(e,i)=>{i=v(i);e.style.transform=`translate(${(i&7)*100}%,${(i>>3)*100}%)`};
  const coord=()=>{fi.replaceChildren(...[8,7,6,5,4,3,2,1].map(k=>el('b','',gira?9-k:k)));co.replaceChildren(...[...'abcdefgh'].map((_,k,x)=>el('b','',x[gira?7-k:k])))};coord();
  const suelta=()=>{sel=null;L=[];pts.replaceChildren();for(const [,p] of P)p.e.classList.remove('alto')};
  function pon(f,j,quieto){suelta();fen=f;const N=new Map();let i=0;for(const x of f.split(' ')[0]){if(x==='/')continue;if(+x)i+=+x;else N.set(i++,x)}
    const Q=new Map(),sobra=[];for(const [k,p] of P)if(N.get(k)===p.t)Q.set(k,p);else sobra.push([k,p]);
    const ini=j?celda(j.de):-1,fin=j?celda(j.a):-1;
    for(const [k,x] of N)if(!Q.has(k)){let s=sobra.findIndex(q=>q[1].t===x&&(q[0]===ini&&k===fin||q[0]===fin&&k===ini));if(s<0)s=sobra.findIndex(q=>q[1].t===x);
      if(s>=0){const p=sobra.splice(s,1)[0][1];p.e.classList.toggle('mueve',!quieto);p.e.style.scale='';sitio(p.e,k);Q.set(k,p)}
      else{const e=el('div','f f-'+(x<'a'?x:'n'+x.toUpperCase()));sitio(e,k);c.append(e);Q.set(k,{e,t:x})}}
    c.querySelectorAll('.sale').forEach(e=>e.remove()); // la comida se queda debajo hasta que llega la otra
    for(const [,{e}] of sobra){if(quieto||!j||sobra.length>1){e.remove();continue}c.prepend(e);e.offsetWidth;e.classList.add('sale');setTimeout(()=>e.remove(),200)}P=Q;for(const m of c.querySelectorAll('.mk'))m.remove();de.hidden=a.hidden=!j;if(j){sitio(de,ini);sitio(a,fin);c.append(a)}c.append(pts)}
  const elige=i=>{suelta();L=J.de(nom(i));if(!L.length)return false;sel=i;P.get(i).e.classList.add('alto');const ya=new Set();for(const m of L){if(ya.has(m.a))continue;ya.add(m.a);const k=celda(m.a),p=el('div',P.has(k)?'esq':'pto');sitio(p,k);pts.append(p)}return true};
  const lleva=(i,q)=>{const m=L.filter(m=>m.a===nom(i));if(!m.length)return false;suelta();J.mueve(m,q);return true};
  const donde=e=>{const r=c.getBoundingClientRect(),x=Math.floor((e.clientX-r.left-1.5)/(r.width-3)*8),y=Math.floor((e.clientY-r.top-1.5)/(r.height-3)*8);return x<0||y<0||x>7||y>7?-1:v(y*8+x)};
  c.addEventListener('pointerdown',e=>{if(!J||e.button||ar)return;const i=donde(e);if(i<0)return;e.preventDefault();const ya=sel===i;if(sel!=null&&!ya&&lleva(i,false))return;if(!ya&&(!P.has(i)||!elige(i)))return suelta();
    const r=c.getBoundingClientRect(),p=P.get(i).e;ar={id:e.pointerId,i,x:e.clientX,y:e.clientY,p,w:(r.width-3)/8,l:r.left+1.5,t:r.top+1.5,ya,va:false};try{c.setPointerCapture(e.pointerId)}catch{}});
  c.addEventListener('pointermove',e=>{if(!ar||e.pointerId!==ar.id)return;if(!ar.va&&Math.hypot(e.clientX-ar.x,e.clientY-ar.y)<6)return;if(!ar.va){ar.va=true;ar.p.classList.remove('mueve');ar.p.classList.add('coge')}
    /* con el dedo, la pieza va un poco por encima para que se vea */
    const s=e.pointerType==='touch'?.55:0;ar.p.style.transform=`translate(${e.clientX-ar.l-ar.w/2}px,${e.clientY-ar.t-ar.w*(.5+s)}px)`});
  const fin=e=>{if(!ar||e.pointerId!==ar.id)return;const g=ar;ar=null;g.p.classList.remove('coge');if(g.va){const i=e.type==='pointerup'?donde(e):-1;if(i>=0&&i!==g.i&&L.some(m=>m.a===nom(i))){sitio(g.p,i);lleva(i,true);return}g.p.classList.add('mueve');sitio(g.p,g.i)}else if(g.ya)suelta()};
  c.addEventListener('pointerup',fin);c.addEventListener('pointercancel',fin);
  /* marcas que trae el diagrama del libro: [[casilla 0-63, '*' | 'o' | 'x'  o un color: v r z a]] */
  const marca=M=>{for(const [i,k] of M||[]){if('vrza'.includes(k)){const f=el('div','mk co-'+k);sitio(f,i);c.prepend(f);continue}const e=el('div','mk');e.textContent=k==='x'?'✕':k==='o'?'●':'★';sitio(e,i);c.append(e)}};
  return {el:t,pon,marca,juega(o){J=o;c.classList.toggle('viva',!!o);suelta()},gira(g){if(g===gira)return;gira=g;coord();for(const [k,p] of P){p.e.classList.remove('mueve');sitio(p.e,k)}pon(fen)},get girado(){return gira}}}
