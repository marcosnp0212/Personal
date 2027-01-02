/* Casillas que el libro pinta de otro color (verde, rojo, azul, amarillo) y flechas o rayas. Entra un tablero de 256×256 en RGBA.
   Sale {col:[[casilla,color]], fl: hay algo dibujado encima, como flechas}. */
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1]};
export function colores(d,pos='',marcas=[]){
  /* color de cada punto sin contar la luz: dos diferencias entre canales */
  const U=new Int16Array(65536),V=new Int16Array(65536);for(let i=0,j=0;j<65536;i+=4,j++){U[j]=d[i]-d[i+1];V[j]=d[i+1]-d[i+2]}
  const B=[[],[]],E=[];
  for(let q=0;q<64;q++){const X=(q&7)*32,Y=(q>>3)*32,C=[];for(const [a,b] of [[3,3],[24,3],[3,24],[24,24]]){let u=0,v=0;for(let y=0;y<5;y++)for(let x=0;x<5;x++){const j=(Y+b+y)*256+X+a+x;u+=U[j];v+=V[j]}C.push([u/25,v/25])}E.push(C);const k=((q>>3)+q)&1;B[k].push(C)}
  const F=B.map(L=>{const A=L.flat();return [med(A.map(c=>c[0])),med(A.map(c=>c[1]))]}),col=[],no=new Uint8Array(64);
  E.forEach((C,q)=>{const f=F[((q>>3)+q)&1],D=C.map(c=>[c[0]-f[0],c[1]-f[1]]),t=Math.max(42,Math.hypot(...f)*.6),n=D.filter(c=>Math.hypot(...c)>t).length;if(n<4)return;no[q]=1;const u=D.reduce((a,c)=>a+c[0],0)/4,v=D.reduce((a,c)=>a+c[1],0)/4;
    /* u>0 rojo frente a verde; v>0 verde frente a azul */
    const a=Math.atan2(v,u)*180/Math.PI;col.push([q,a>118||a<-170?'v':a>35?'a':a>-75?'r':'z'])});
  /* flechas y rayas: una casilla vacía que no se parece a las demás vacías de su color */
  let O='';for(const c of pos)if(c!=='/')O+=c>'0'&&c<'9'?'.'.repeat(+c):c;const mk=new Set(marcas.map(m=>m[0])),G=[[],[]];
  for(let q=0;q<64;q++){if(O[q]!=='.'||no[q]||mk.has(q))continue;const X=(q&7)*32,Y=(q>>3)*32,c=[];for(let b=0;b<4;b++)for(let a=0;a<4;a++){let s=0;for(let y=0;y<4;y++)for(let x=0;x<4;x++){const i=((Y+8+b*4+y)*256+X+8+a*4+x)*4;s+=d[i]*.3+d[i+1]*.59+d[i+2]*.11}c.push(s/16)}G[((q>>3)+q)&1].push(c)}
  let fl=0;for(const L of G){if(L.length<5)continue;const m=L[0].map((_,i)=>med(L.map(c=>c[i])));for(const c of L){let n=0;for(let i=0;i<16;i++)if(Math.abs(c[i]-m[i])>30)n++;if(n>=3)fl++}}
  return {col:col.length>24?[]:col,fl:fl>=2}}
