/* Reconoce el dibujito de una pieza dentro del texto: entra un recorte de 32×32, sale K Q R B N P si es una pieza, a-h, 1-8 o x si es parte de una casilla, y '' si es otra cosa. */
import W from './figuras-red.js';import {pesos,conv} from './red.js';
let R;const S=['',...'KQRBNPabcdefgh12345678x'];
export function figura(t){R||=pesos(W,[[200,8],[1152,16],[3456,24],[9216,24]]);const x=new Float32Array(1024);for(let i=0;i<1024;i++)x[i]=t[i]/255;
  const h=conv(conv(conv(x,32,1,...R[0],5,8,1),16,8,...R[1],3,16,0),8,16,...R[2],3,24,0),z=Float32Array.from(R[3][1]);for(let i=0;i<384;i++)if(h[i])for(let c=0;c<24;c++)z[c]+=h[i]*R[3][0][i*24+c];let b=0;for(let c=1;c<24;c++)if(z[c]>z[b])b=c;let s=0;for(const v of z)s+=Math.exp(v-z[b]);return [S[b],1/s]}
