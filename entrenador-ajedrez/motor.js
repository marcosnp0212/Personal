/* Motor: Stockfish 18 lite (GPLv3) en varios workers creados con los archivos de la propia página.
   El binario viaja en sf18.txt (gzip + base64). Si el visor no deja usar workers, cae a la versión JS en la página. */
const Motor=(()=>{
  const M={estado:'cargando',pct:0,kind:'',error:'',workers:[],cola:[],onestado:()=>{}};
  const set=(e,x={})=>{M.estado=e;Object.assign(M,x);M.onestado(M)};
  const errs=[];
  async function bytes(){
    const r=await fetch('sf18.txt');if(!r.ok)throw new Error('sf18.txt '+r.status);
    const ab=await r.arrayBuffer();set('cargando',{pct:50});
    /* descomprimir 7 MB para la pantalla un buen rato: lo hace un hilo aparte */
    const abre=async ab=>{const bin=atob(new TextDecoder('latin1').decode(ab)),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()};
    try{return await new Promise((ok,ko)=>{const w=new Worker(URL.createObjectURL(new Blob([`onmessage=async e=>{try{const b=await (${abre})(e.data);postMessage(b,[b])}catch(x){postMessage(String(x))}}`],{type:'text/javascript'})));
      w.onmessage=e=>{w.terminate();typeof e.data==='string'?ko(new Error(e.data)):ok(e.data)};w.onerror=e=>{w.terminate();ko(new Error(e.message||'sin hilo'))};w.postMessage(ab)})}catch(e){return abre(ab)}
  }
  let src=null,buf=null;
  // El worker recibe primero el binario; su fetch() devuelve ese binario en vez de salir a la red.
  const PRE=`let __ok;const __b=new Promise(r=>__ok=r);
addEventListener('message',e=>{if(e.data&&e.data.wasm){e.stopImmediatePropagation();__ok(e.data.wasm)}});
self.fetch=()=>__b.then(b=>new Response(b,{headers:{'Content-Type':'application/wasm'}}));
self.addEventListener('unhandledrejection',e=>postMessage('__err '+(e.reason&&e.reason.message||e.reason)));
self.addEventListener('error',e=>postMessage('__err '+e.message));
`;
  function nuevo(){
    return new Promise((ok,ko)=>{
      const url=URL.createObjectURL(new Blob([PRE,src],{type:'text/javascript'}));
      const w=new Worker(url+'#'+encodeURIComponent('motor.wasm'));
      const o={send:c=>w.postMessage(c),cur:null,listo:false,muere:()=>w.terminate()};
      const t=setTimeout(()=>{w.terminate();ko(new Error('sin respuesta'))},25000);
      const mal=m=>{clearTimeout(t);if(!o.listo){w.terminate();ko(new Error(m))}else caido(o)};
      w.onerror=e=>{e.preventDefault&&e.preventDefault();mal(e.message||'el visor bloquea el worker')};
      w.onmessage=e=>{const l=String(e.data);
        if(l.startsWith('__err '))return mal(l.slice(6));
        if(l==='uciok'){o.send('setoption name Hash value 16');o.send('isready');return}
        if(l==='readyok'&&!o.listo){o.listo=true;clearTimeout(t);ok(o);return}
        linea(o,l)};
      w.postMessage({wasm:buf});o.send('uci');
    });
  }
  function caido(o){M.workers=M.workers.filter(x=>x!==o);const c=o.cur;o.cur=null;if(c)M.cola.unshift(c);try{o.muere()}catch(e){}
    if(!M.workers.length)enPagina();else bombea()}
  async function arranca(){
    try{
      const [b,s]=await Promise.all([bytes(),fetch('sf18.js').then(r=>r.text())]);buf=b;src=s;
      const w=await nuevo();M.workers.push(w);set('listo',{kind:'rapido',pct:100});bombea();
      const n=Math.max(1,Math.min(matchMedia('(pointer:coarse)').matches?2:4,Math.floor((navigator.hardwareConcurrency||4)/2)));
      for(let i=1;i<n;i++){try{M.workers.push(await nuevo());M.onestado(M);bombea()}catch(e){break}}
      buf=null;
    }catch(e){errs.push(e&&e.message||String(e));enPagina()}
  }
  function enPagina(){
    if(M.kind==='pagina')return;set('cargando',{kind:'pagina',pct:0});
    const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/stockfish@18.0.8/bin/stockfish-18-asm.js';
    sc.onerror=()=>set('error',{error:errs.concat('no se pudo descargar').join(' · ')});
    sc.onload=async()=>{try{
      const o={cur:null,listo:false,pagina:true,muere(){}};
      const mod=await sc._exports({listener:l=>setTimeout(()=>{l=String(l);
        if(l==='uciok'){o.send('isready');return}
        if(l==='readyok'&&!o.listo){o.listo=true;M.workers=[o];set('listo',{pct:100});bombea();return}
        linea(o,l)},0)});
      for(let i=0;i<500&&mod._isReady&&!mod._isReady();i++)await new Promise(r=>setTimeout(r,20));
      o.send=c=>{try{mod.ccall('command',null,['string'],[c])}catch(e){}};o.send('uci');
    }catch(e){set('error',{error:errs.concat(e&&e.message||'').join(' · ')})}};
    document.head.appendChild(sc);
  }
  function linea(o,l){
    const c=o.cur;if(!c)return;
    if(l.startsWith('info')&&l.includes(' pv ')&&l.includes(' score ')){
      if(/(lower|upper)bound/.test(l))return;
      const k=+((l.match(/ multipv (\d+)/)||[])[1]||1),d=+((l.match(/ depth (\d+)/)||[])[1]||0),s=l.match(/ score (cp|mate) (-?\d+)/);
      c.inf[k-1]={d,t:s[1],v:+s[2],pv:l.split(' pv ')[1].trim().split(/\s+/)};
      if(k===1&&c.o.onInfo&&d>5&&!c.muerto)c.o.onInfo(res(c));
    }else if(l.startsWith('bestmove')){
      o.cur=null;c.best=l.split(/\s+/)[1];if(c.best==='(none)')c.best=null;
      c.ok(c.muerto?null:res(c));bombea();
    }
  }
  function res(c){
    const s=c.fen.split(' ')[1]==='w'?1:-1,f=i=>({cp:i.t==='cp'?i.v*s:null,mate:i.t==='mate'?i.v*s:null,best:i.pv[0],pv:i.pv.slice(0,14),depth:i.d});
    const ls=c.inf.filter(Boolean).map(f);
    return {...(ls[0]||{cp:0,mate:null,best:c.best,pv:c.best?[c.best]:[],depth:0}),lineas:ls};
  }
  function bombea(){
    for(const o of M.workers){
      if(o.cur||!M.cola.length)continue;
      const c=o.cur=M.cola.shift();
      const mp=c.o.multi||1;if(o.mp!==mp){o.send('setoption name MultiPV value '+mp);o.mp=mp}
      const lento=o.pagina;
      const go=()=>{o.send('position fen '+c.fen);o.send(`go depth ${lento?Math.max(6,c.o.depth-4):c.o.depth} movetime ${lento?Math.min(400,c.o.ms):c.o.ms}`)};
      lento?setTimeout(go,0):go();
    }
  }
  M.busca=(fen,o={})=>new Promise(ok=>{const c={fen,o:{depth:14,ms:600,...o},inf:[],ok,grupo:o.grupo};
    o.ya?M.cola.unshift(c):M.cola.push(c);bombea()});
  M.cancela=g=>{M.cola=M.cola.filter(c=>c.grupo!==g||(c.ok(null),false));
    for(const o of M.workers)if(o.cur&&o.cur.grupo===g&&!o.cur.muerto){o.cur.muerto=true;o.send('stop')}};
  M.arranca=arranca;
  return M;
})();
