/* Trabajador: saca el tablero de una imagen y lee la posición sin frenar la pantalla. */
import {tinta,tableros} from './pagina.js';import {diagrama} from './diagrama.js';
import {colores} from './colores.js';
onmessage=async({data:{id,blob}})=>{let r=null;try{const i=await createImageBitmap(blob),e=Math.max(1,400/Math.min(i.width,i.height)),m=40;
  if(i.width>60&&i.height>60&&i.width<4000){const c=new OffscreenCanvas(i.width*e+2*m|0,i.height*e+2*m|0),x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,m,m,i.width*e,i.height*e);
    const T=tableros(tinta(x.getImageData(0,0,c.width,c.height)));if(T.length===1){const t=T[0],q=new OffscreenCanvas(256,256),y=q.getContext('2d',{willReadFrequently:true});y.drawImage(c,t.x,t.y,t.n,t.n,0,0,256,256);const g=y.getImageData(0,0,256,256);r=diagrama(tinta(g).t);Object.assign(r,colores(g.data,r.pos,r.marcas))}}
  i.close()}catch{}postMessage({id,r})};
