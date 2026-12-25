/* Rival humano: Maia (CSSLab, Universidad de Toronto, GPLv3), una red entrenada con partidas de personas de cada nivel de Lichess
   para jugar lo que jugaría una de ellas, aciertos y despistes incluidos. Aquí se lee su archivo de pesos y se calcula sin librerías.
   Este archivo se usa tal cual en la página y dentro de un hilo aparte. */
const MaiaRed=(()=>{
  const u8=b=>b instanceof Uint8Array?b:new Uint8Array(b);
  /* protobuf → [[campo, valor]] */
  function campos(b){let i=0;const o=[],vi=()=>{let r=0,s=1,c;do{c=b[i++];r+=(c&127)*s;s*=128}while(c>127);return r};
    while(i<b.length){const t=vi(),w=t&7;let v;if(w===0)v=vi();else if(w===5){v=b.subarray(i,i+4);i+=4}else if(w===1){v=b.subarray(i,i+8);i+=8}else{const n=vi();v=b.subarray(i,i+n);i+=n}o.push([t>>>3,v])}return o}
  const uno=(L,k)=>L.find(x=>x[0]===k)?.[1],f32=b=>new DataView(b.buffer,b.byteOffset,4).getFloat32(0,true);
  /* cada capa va en enteros de 16 bits entre un mínimo y un máximo */
  function capa(b){const L=campos(b),a=f32(uno(L,1)),z=f32(uno(L,2)),p=uno(L,3),n=p.length>>1,r=new Float32Array(n);for(let i=0;i<n;i++)r[i]=a+(p[2*i]|p[2*i+1]<<8)/65535*(z-a);return r}
  /* convolución con su normalización ya metida en los pesos */
  function conv(b){const L=campos(b),w=capa(uno(L,1)),be=uno(L,2)?capa(uno(L,2)):null,mu=uno(L,3);if(!mu)return {w,b:be,n:be.length};
    const m=capa(mu),v=capa(uno(L,4)),g=capa(uno(L,5)),t=capa(uno(L,6)),n=m.length,k=w.length/n,sal=new Float32Array(n);for(let o=0;o<n;o++){const c=g[o]/Math.sqrt(v[o]+1e-5);for(let i=0;i<k;i++)w[o*k+i]*=c;sal[o]=t[o]-(m[o]-(be?be[o]:0))*c}return {w,b:sal,n}}
  function lee(b){const W=campos(uno(campos(u8(b)),10));return {ent:conv(uno(W,1)),res:W.filter(x=>x[0]===2).map(x=>{const R=campos(x[1]),s=campos(uno(R,3));return {a:conv(uno(R,1)),b:conv(uno(R,2)),se:[1,2,3,4].map(k=>capa(uno(s,k)))}}),p1:conv(uno(W,11)),p2:conv(uno(W,3))}}
  /* x: canales de 8×8 → convolución 3×3 con borde de ceros */
  function c3(x,K,relu){const ni=x.length/64,no=K.n,w=K.w,P=new Float32Array(ni*100),r=new Float32Array(no*64);
    for(let c=0;c<ni;c++)for(let y=0;y<8;y++)for(let z=0;z<8;z++)P[c*100+(y+1)*10+z+1]=x[c*64+y*8+z];
    for(let o=0;o<no;o++){const R=o*64;for(let q=0;q<64;q++)r[R+q]=K.b[o];
      for(let c=0;c<ni;c++){const k=(o*ni+c)*9,a=w[k],b=w[k+1],d=w[k+2],e=w[k+3],f=w[k+4],g=w[k+5],h=w[k+6],i=w[k+7],j=w[k+8];
        for(let y=0;y<8;y++){let p=c*100+y*10,q=R+y*8;for(let z=0;z<8;z++,p++,q++)r[q]+=a*P[p]+b*P[p+1]+d*P[p+2]+e*P[p+10]+f*P[p+11]+g*P[p+12]+h*P[p+20]+i*P[p+21]+j*P[p+22]}}
      if(relu)for(let q=R;q<R+64;q++)if(r[q]<0)r[q]=0}
    return r}
  function se(x,[w1,b1,w2,b2]){const n=x.length/64,m=b1.length,p=new Float32Array(n),h=new Float32Array(m);for(let c=0;c<n;c++){let s=0;for(let q=0;q<64;q++)s+=x[c*64+q];p[c]=s/64}
    for(let i=0;i<m;i++){let s=b1[i];for(let c=0;c<n;c++)s+=w1[i*n+c]*p[c];h[i]=Math.max(0,s)}
    for(let c=0;c<n;c++){let g=b2[c],t=b2[n+c];for(let i=0;i<m;i++){g+=w2[c*m+i]*h[i];t+=w2[(n+c)*m+i]*h[i]}g=1/(1+Math.exp(-g));for(let q=0;q<64;q++)x[c*64+q]=x[c*64+q]*g+t}}
  /* fens: de la posición actual hacia atrás (hasta 8), vistas siempre desde quien mueve */
  function planos(fens){const X=new Float32Array(112*64),neg=fens[0].split(' ')[1]==='b',[, ,enr,,r50]=fens[0].split(' ');let H=fens.slice(0,8);
    const ini=H.at(-1).startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR');if(!ini)while(H.length<8)H.push(H.at(-1));
    const cla=H.map(f=>f.split(' ').slice(0,4).join(' '));
    H.forEach((f,h)=>{f.split(' ')[0].split('/').forEach((r,y)=>{let c=0;for(const ch of r){if(ch>'0'&&ch<'9'){c+=+ch;continue}const bl=ch<'a',t='pnbrqk'.indexOf(ch.toLowerCase());X[(h*13+t+(bl===neg?6:0))*64+(neg?y:7-y)*8+c]=1;c++}});
      if(h<fens.length&&cla.indexOf(cla[h],h+1)>0&&h+1<fens.length&&cla.slice(h+1,fens.length).includes(cla[h]))X.fill(1,(h*13+12)*64,(h*13+13)*64)});
    const si=(k,v)=>{if(v)X.fill(v,(104+k)*64,(105+k)*64)};si(0,enr.includes(neg?'q':'Q'));si(1,enr.includes(neg?'k':'K'));si(2,enr.includes(neg?'Q':'q'));si(3,enr.includes(neg?'K':'k'));si(4,neg);si(5,+r50);si(7,1);return X}
  /* jugada → casilla de la salida de la red: 56 planos de dama, 8 de caballo y 9 de coronar en otra pieza */
  const DD=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]],CC=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
  function indice(u,neg){const n=k=>neg?9-k:+k,x=u.charCodeAt(0)-97,y=n(u[1])-1,dx=u.charCodeAt(2)-97-x,dy=n(u[3])-1-y,q=y*8+x,p=u[4];
    if(p&&p!=='n')if('rbq'.includes(p))return (64+(dx+1)*3+'rbq'.indexOf(p))*64+q;
    const c=CC.findIndex(d=>d[0]===dx&&d[1]===dy);if(c>=0)return (56+c)*64+q;const s=Math.max(Math.abs(dx),Math.abs(dy)),d=DD.findIndex(d=>d[0]*s===dx&&d[1]*s===dy);return (d*7+s-1)*64+q}
  /* la red escribe el enroque como «el rey captura su torre» */
  const enCol4=(f,y)=>{let c=0;for(const h of f.split(' ')[0].split('/')[y]){if(h>'0'&&h<'9')c+=+h;else{if(c===4)return h;c++}if(c>4)return ''}return ''};
  const enroque=(u,f)=>/^e1[gc]1$/.test(u)&&enCol4(f,7)==='K'||/^e8[gc]8$/.test(u)&&enCol4(f,0)==='k'?u.slice(0,2)+(u[2]==='g'?'h':'a')+u[3]:u;
  /* fens y jugadas legales (uci) → probabilidad de cada una */
  function probs(R,fens,L){let x=c3(planos(fens),R.ent,true);for(const r of R.res){const y=c3(c3(x,r.a,true),r.b,false);se(y,r.se);for(let i=0;i<x.length;i++)x[i]=Math.max(0,x[i]+y[i])}
    const o=c3(c3(x,R.p1,true),R.p2,false),neg=fens[0].split(' ')[1]==='b',v=L.map(u=>o[indice(enroque(u,fens[0]),neg)]),m=Math.max(...v),e=v.map(a=>Math.exp(a-m)),s=e.reduce((a,b)=>a+b,0);return e.map(a=>a/s)}
  return {lee,probs};
})();
/* En la app: cada nivel en su archivo (1,3 MB) y las cuentas en un hilo aparte. Da null si el visor no puede, y entonces juega el motor de siempre. */
const Maia=(()=>{let w=null,n=0;const esp=new Map(),ya={};
  const hilo=()=>w=w||(async()=>{const src=(await (await fetch('maia.js')).text()).replace(/\/\* En la app:[\s\S]*/,'')+`\n;const R={};onmessage=e=>{const {n,red,b,fens,L}=e.data;let r=null,er='';try{if(b)R[red]=MaiaRed.lee(b);if(L)r=MaiaRed.probs(R[red],fens,L)}catch(z){er=String(z&&z.message||z)}postMessage({n,r,er})}`;
    const q=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));q.onmessage=e=>{const p=esp.get(e.data.n);esp.delete(e.data.n);p&&(e.data.er?p.ko(new Error(e.data.er)):p.ok(e.data.r))};q.onerror=e=>{for(const p of esp.values())p.ko(new Error(e.message));esp.clear()};return q})();
  const pide=async x=>{const q=await hilo();return new Promise((ok,ko)=>{const k=++n,t=setTimeout(()=>{esp.delete(k);ko(new Error('Maia tarda demasiado'))},12000),fin=f=>v=>{clearTimeout(t);f(v)};esp.set(k,{ok:fin(ok),ko:fin(ko)});q.postMessage({...x,n:k})})};
  const carga=red=>ya[red]=ya[red]||(async()=>{const r=await fetch(`maia/${red}.bin`);if(!r.ok)throw new Error('maia '+r.status);const b=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();await pide({red,b})})();
  /* temp: 1 juega como la gente de ese nivel; más alto, más despistes; más bajo, menos */
  return {async juega(red,temp,fens,L){try{await carga(red);const p=await pide({red,fens,L}),M=Math.max(...p),q=p.map(x=>x<M*.02?0:Math.pow(x,1/temp));let r=Math.random()*q.reduce((a,b)=>a+b,0);for(let i=0;i<L.length;i++)if(q[i]&&(r-=q[i])<=0)return L[i];return L[p.indexOf(M)]}catch(e){console.warn('Maia:',e.message);delete ya[red];return null}}}})();
