/* Lo justo para usar en el navegador las redes pequeñas entrenadas aparte. */
/* capas: [[pesos, filtros]…]; cada una trae escala por filtro, pesos de 8 bits y sesgos */
export function pesos(txt,capas){const d=Uint8Array.from(atob(txt),c=>c.charCodeAt(0)).buffer;let o=0;const f=n=>{const r=new Float32Array(d.slice(o,o+4*n));o+=4*n;return r};
  return capas.map(([n,c])=>{const s=f(c),q=new Int8Array(d,o,n),r=new Float32Array(n);for(let i=0;i<n;i++)r[i]=q[i]*s[i%c];o+=n+((4-n%4)%4);return [r,f(c)]})}
/* convolución con paso 2; las entradas a cero se saltan */
export function conv(x,n,ci,w,b,k,co,p){const m=n/2,y=new Float32Array(m*m*co);for(let i=0;i<m;i++)for(let j=0;j<m;j++){const o=(i*m+j)*co;for(let c=0;c<co;c++)y[o+c]=b[c];for(let u=0;u<k;u++){const r=i*2+u-p;if(r<0||r>=n)continue;for(let v=0;v<k;v++){const s=j*2+v-p;if(s<0||s>=n)continue;for(let q=0;q<ci;q++){const e=x[(r*n+s)*ci+q];if(e===0)continue;const t=((u*k+v)*ci+q)*co;for(let c=0;c<co;c++)y[o+c]+=e*w[t+c]}}}for(let c=0;c<co;c++)if(y[o+c]<0)y[o+c]=0}return y}
