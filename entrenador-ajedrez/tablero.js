/* Tablero táctil: arrastrar o tocar, piezas animadas, flechas, insignias y coronación. */
class Tablero{
  constructor(el,onMove){
    this.el=el;this.onMove=onMove||(()=>{});this.pz=new Map();this.o={fen:INI};
    el.classList.add('tab');el.innerHTML='<div class="cas"></div><div class="mar"></div><div class="pzs"></div><svg class="fle" viewBox="0 0 8 8" aria-hidden="true"></svg><div class="ins"></div>';
    [this.cas,this.mar,this.pzs,this.fle,this.ins]=el.children;
    el.addEventListener('pointerdown',e=>this.baja(e));el.addEventListener('pointermove',e=>this.mueve(e));
    el.addEventListener('pointerup',e=>this.sube(e));el.addEventListener('pointercancel',()=>this.suelta());
  }
  xy(sq){const f=sq.charCodeAt(0)-97,r=+sq[1]-1;return this.o.gir?[7-f,r]:[f,7-r]}
  sqDe(e){const b=this.el.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)/b.width*8),y=Math.floor((e.clientY-b.top)/b.height*8);if(x<0||x>7||y<0||y>7)return null;return this.o.gir?'hgfedcba'[x]+(y+1):'abcdefgh'[x]+(8-y)}
  pon(o){ // {fen,gir,ult:[a,b],fle:[{u,c}],ins:{sq,cls},marca:[sq],mover:'w'|'b'|'a'|''}
    const g=this.o.gir,fA=this.o.fen;this.o={...o};this.sel=null;this.quitaCor();this.leg=null;
    if(g!==o.gir||!this.cas.innerHTML)this.coord();
    const c=new Chess(o.fen),nue=new Map();
    for(const f of 'abcdefgh')for(let r=1;r<9;r++){const p=c.get(f+r);if(p)nue.set(f+r,p.color+p.type)}
    const lib=[],fal=[];
    for(const [sq,x] of this.pz)if(nue.get(sq)!==x.k)lib.push([sq,x]);
    for(const [sq,k] of nue){const x=this.pz.get(sq);if(!x||x.k!==k)fal.push([sq,k])}
    const nl=lib.length,nf=fal.length;lib.forEach(([sq])=>this.pz.delete(sq));
    for(const [sq,k] of fal){
      const d=q=>Math.abs(q.charCodeAt(0)-sq.charCodeAt(0))+Math.abs(q[1]-sq[1]);
      let c2=lib.filter(l=>l[1].k===k).sort((a,b)=>d(a[0])-d(b[0]))[0];
      if(c2)lib.splice(lib.indexOf(c2),1);
      const x=c2?c2[1]:{k,el:Object.assign(document.createElement('i'),{className:'pz '+k})};
      if(!c2)this.pzs.append(x.el);this.pz.set(sq,x);
    }
    // la pieza comida se queda debajo hasta que llega la que la come
    this.pzs.querySelectorAll('.sale').forEach(e=>e.remove());
    lib.forEach(([,{el}])=>{if(o.quieto||nl>2||!nf)return el.remove();this.pzs.prepend(el);el.offsetWidth;el.classList.add('sale');setTimeout(()=>el.remove(),200)});
    if(o.quieto)this.pzs.classList.add('quieto');
    for(const [sq,x] of this.pz)this.sit(x.el,sq);
    if(o.quieto){this.pzs.offsetWidth;this.pzs.classList.remove('quieto')}
    this.jaque=c.in_check()?[...nue].find(([,k])=>k===c.turn()+'k')?.[0]:null;
    // mate: el rey da un salto y su casilla queda en verde si lo das tú, en rojo si te lo dan
    this.mate=this.jaque&&c.in_checkmate()?{sq:this.jaque,bien:(c.turn()==='w')===!!o.gir}:null;
    if(this.mate&&fA!==o.fen&&nl&&nl<=2&&this.el.offsetParent&&!document.documentElement.classList.contains('quieta'))this.pz.get(this.mate.sq)?.el.animate([{translate:'0 0'},{translate:'0 -24%',easing:'ease-in',offset:.4},{translate:'0 0',easing:'ease-out',offset:.72},{translate:'0 -6%',easing:'ease-in',offset:.86},{translate:'0 0'}],{duration:360,delay:170,easing:'cubic-bezier(.23,1,.32,1)'});
    // suena solo si el cambio es de una jugada, no al abrir otra posición
    if(!o.mudo&&fA!==o.fen&&nl&&nf&&nl<=2&&nf<=2&&this.el.offsetParent)Sonido.da(this.jaque?'jaque':nl===2&&nf===1?'captura':'mueve');
    this.el.style.touchAction=o.mover?'none':'manipulation';
    this.flechas(o.fle);this.pinta();
    const i=o.ins;this.ins.innerHTML=this.mate?`<b style="${this.sello(this.mate.sq)};--c:${this.mate.bien?'#2f5d56':'#a8432a'}">#</b>`:i&&CLS[i.cls]?`<b style="${this.sello(i.sq)};--c:${CLS[i.cls].c}">${CLS[i.cls].s}</b>`:'';
  }
  sit(el,sq){const [x,y]=this.xy(sq);el.style.transform=`translate(${x*100}%,${y*100}%)`}
  en(sq){const [x,y]=this.xy(sq);return `left:${x*12.5}%;top:${y*12.5}%`}
  /* el sello va en la esquina de arriba a la derecha, sin salirse del tablero */
  sello(sq){const [x,y]=this.xy(sq);return `left:${(x+(x===7?.755:.81))*12.5}%;top:${(y+(y?.2:.245))*12.5}%`}
  coord(){const F=this.o.gir?'hgfedcba':'abcdefgh';let h='';for(let i=0;i<8;i++){h+=`<s class="c" style="left:${i*12.5}%">${F[i]}</s><s class="r" style="top:${i*12.5}%">${this.o.gir?i+1:8-i}</s>`}this.cas.innerHTML=h}
  flechas(fs){this.fle.innerHTML=(fs||[]).filter(f=>f&&f.u).map(f=>{
    const [a,b]=this.xy(f.u.slice(0,2)),[c,d]=this.xy(f.u.slice(2,4)),dx=c-a,dy=d-b,L=Math.hypot(dx,dy)||1,x=dx/L,y=dy/L,X=c+.5,Y=d+.5,w=.0475,hb=.3;
    const p=(u,v)=>`${(X-x*u-y*v).toFixed(3)},${(Y-y*u+x*v).toFixed(3)}`,l=L-.3;
    return `<polygon points="${[p(l,w),p(hb,w),p(hb,.17),p(-.02,0),p(hb,-.17),p(hb,-w),p(l,-w)].join(' ')}" fill="${f.c}"/>`}).join('')}
  pinta(){
    const h=[],o=this.o,ro=o.ult&&o.ins?.sq===o.ult[1]&&['grave','mal','error'].includes(o.ins.cls)?' ro':'';(o.ult||[]).forEach((s,i)=>h.push(`<i class="${i?'v':'u'}${ro}" style="${this.en(s)}"></i>`));
    (o.marca||[]).forEach(s=>h.push(`<i class="m" style="${this.en(s)}"></i>`));
    if(this.jaque)h.push(`<i class="j${this.mate?.bien?' ok':''}" style="${this.en(this.jaque)}"></i>`);
    if(this.sel){h.push(`<i class="s" style="${this.en(this.sel)}"></i>`);const v=new Set();for(const m of this.legal())if(m.from===this.sel&&!v.has(m.to)){v.add(m.to);h.push(`<i class="${m.captured?'c':'p'}" style="${this.en(m.to)}"></i>`)}}
    this.mar.innerHTML=h.join('');
  }
  legal(){return this.leg||(this.leg=new Chess(this.o.fen).moves({verbose:true}))}
  mia(sq){const x=this.pz.get(sq),t=turno(this.o.fen);return x&&x.k[0]===t&&(this.o.mover==='a'||this.o.mover===t)}
  baja(e){
    if(this.o.toca){const q=this.sqDe(e);if(q)this.o.toca(q);return}
    if(this.arr||!this.o.mover||e.target.closest('.cor')||(e.button||0)>0)return;const sq=this.sqDe(e);if(!sq)return;
    if(this.sel&&this.sel!==sq&&this.legal().some(m=>m.from===this.sel&&m.to===sq)){const s=this.sel;this.sel=null;this.haz(s,sq);return}
    if(!this.mia(sq)){this.sel=null;this.pinta();return}
    this.era=this.sel===sq;this.sel=sq;this.pinta();
    this.arr={sq,x:e.clientX,y:e.clientY,el:this.pz.get(sq).el,on:false};try{this.el.setPointerCapture(e.pointerId)}catch(_){}
  }
  mueve(e){const a=this.arr;if(!a)return;if(!a.on&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<6)return;
    if(!a.on){a.on=true;a.el.classList.add('coge')}
    const b=this.el.getBoundingClientRect(),q=b.width/8;a.el.style.transform=`translate(${e.clientX-b.left-q/2}px,${e.clientY-b.top-q*(e.pointerType==='touch'?.95:.5)}px)`;
    let d=this.sqDe(e);if(d===a.sq||!this.legal().some(m=>m.from===a.sq&&m.to===d))d=null;if(d!==a.d){a.d=d;this.mar.querySelector('.h')?.remove();if(d)this.mar.insertAdjacentHTML('beforeend',`<i class="h" style="${this.en(d)}"></i>`)}}
  sube(e){const a=this.arr;this.arr=null;if(!a)return;a.el.classList.remove('coge');this.mar.querySelector('.h')?.remove();const sq=this.sqDe(e);
    if(!a.on){if(this.era){this.sel=null;this.pinta()}return}
    if(sq&&sq!==a.sq&&this.legal().some(m=>m.from===a.sq&&m.to===sq)){this.sel=null;this.haz(a.sq,sq,true)}else this.sit(a.el,a.sq)}
  suelta(){if(this.arr){this.mar.querySelector('.h')?.remove();this.arr.el.classList.remove('coge');this.sit(this.arr.el,this.arr.sq);this.arr=null}}
  haz(f,t,arr){
    const ms=this.legal().filter(m=>m.from===f&&m.to===t);this.pinta();
    if(!ms[0].promotion)return this.onMove(f+t,arr);
    const [x,y]=this.xy(t),d=document.createElement('div'),c=turno(this.o.fen);d.className='cor';d.style.cssText=`left:${x*12.5}%;${y<4?'top:0':'bottom:0'}`;
    d.innerHTML='qnrb'.split('').map(p=>`<button aria-label="${NOM[p]}" data-p="${p}"><i class="pz ${c}${p}"></i></button>`).join('');
    let ya=false;d.onpointerdown=()=>{ya=true}; // el toque que abre el selector no puede elegir por ti
    d.onclick=e=>{const b=e.target.closest('button');if(b&&(ya||!e.detail)){this.quitaCor();this.onMove(f+t+b.dataset.p,arr)}};this.el.append(d);
  }
  quitaCor(){this.el.querySelector('.cor')?.remove()}
}
