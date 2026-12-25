/* Sonido y vibración. Los sonidos se fabrican aquí mismo, sin archivos. Los ajustes son de cada dispositivo. */
const Sonido=(()=>{
  const VOL=[0,.22,.5,1],FU=[0,55,130,255],DU=[0,.7,1,1.7],DEF={s:2,v:1,m:true,r:true},CL='aj2-son';
  let o={...DEF},ctx=null;try{o={...DEF,...JSON.parse(localStorage.getItem(CL)||'{}')}}catch(e){}
  const NAT=window.Nativo||null,vibra=()=>!!(NAT?.vibra||typeof navigator.vibrate==='function'&&matchMedia('(pointer:coarse)').matches);
  const audio=()=>{try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx}catch(e){return null}};
  /* golpe de madera: ruido filtrado muy corto y un cuerpo grave */
  function golpe(t,f,g,d=.07){const c=ctx,n=Math.ceil(c.sampleRate*d),b=c.createBuffer(1,n,c.sampleRate),x=b.getChannelData(0);for(let i=0;i<n;i++)x[i]=(Math.random()*2-1)*Math.exp(-i/n*9);
    const s=c.createBufferSource(),q=c.createBiquadFilter(),a=c.createGain();s.buffer=b;q.type='bandpass';q.frequency.value=f;q.Q.value=1.1;a.gain.value=g*1.5;s.connect(q).connect(a).connect(sale);s.start(t);tono(t,f/5,g*.6,.08,'sine')}
  function tono(t,f,g,d,tipo='triangle'){const s=ctx.createOscillator(),a=ctx.createGain();s.type=tipo;s.frequency.value=f;a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+.006);a.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(a).connect(sale);s.start(t);s.stop(t+d+.02)}
  let sale=null;
  const SON={mueve:t=>golpe(t,1100,.7),captura:t=>{golpe(t,1500,.8,.05);golpe(t+.045,780,.95,.09)},jaque:t=>{golpe(t,1200,.7);tono(t+.03,740,.2,.22)},
    bien:t=>{tono(t,587,.26,.16);tono(t+.09,880,.26,.3)},mal:t=>{tono(t,220,.3,.18);tono(t+.1,165,.3,.26)},fin:t=>[523,659,784,1047].forEach((f,i)=>tono(t+i*.1,f,.24,.4))};
  const VIB={mueve:[12],captura:[26],jaque:[14,45,14],bien:[16,60,28],mal:[60],fin:[18,60,18,60,45]};
  const grupo=k=>k==='mueve'||k==='captura'||k==='jaque'?'m':'r';
  function da(k,prueba){
    if(!prueba&&!o[grupo(k)])return;
    if(o.s&&prueba!=='v'&&audio()){if(!sale){sale=ctx.createGain();sale.connect(ctx.destination)}sale.gain.value=VOL[o.s];try{SON[k](ctx.currentTime+.005)}catch(e){}}
    if(o.v&&prueba!=='s'&&vibra()){const p=VIB[k].map((x,i)=>i%2?x:Math.round(x*DU[o.v]));try{NAT?.vibra?NAT.vibra(p.join(','),FU[o.v]):navigator.vibrate(p)}catch(e){}}
  }
  /* el navegador solo deja sonar después de tocar la página */
  addEventListener('pointerdown',()=>{if(o.s)audio()},{capture:true,passive:true});
  return {da,vibra,get o(){return {...o}},pon(x){o={...o,...x};try{localStorage.setItem(CL,JSON.stringify(o))}catch(e){}}};
})();
