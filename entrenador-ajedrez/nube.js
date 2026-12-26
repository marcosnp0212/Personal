/* Progreso compartido entre dispositivos: un repositorio privado de GitHub del propio usuario (ajedrez-progreso).
   Las partidas van en un archivo por mes; ejercicios, aperturas y ajustes, en otro. Solo viaja lo que cambia y
   nunca se sobrescribe a ciegas: primero se junta lo de los dos lados y luego se sube. */
const Nube=(()=>{
  const REPO='ajedrez-progreso',API='https://api.github.com',COL=['cartas','lineas','ajustes'];
  const fallo=(m,x={})=>Object.assign(new Error(m),x);
  /* a = lo de aquí, b = lo de fuera → el que queda (el mismo resultado en los dos dispositivos) */
  function junta(col,a,b){
    if(!a)return b;if(!b)return a;
    const [n,v]=(b.t||0)>(a.t||0)||((b.t||0)===(a.t||0)&&JSON.stringify(b)>JSON.stringify(a))?[b,a]:[a,b],con=x=>{const r={...n,...x};return JSON.stringify(r)===JSON.stringify(n)?n:{...r,t:(n.t||0)+1}};
    if(col==='ajustes')return con({...v,...n});
    if(n.borrada||v.borrada)return n;
    // importar otra vez una partida ya revisada no borra su análisis
    if(col==='partidas'){const x={};if(v.lista&&!n.lista)for(const k in v)if(!['t','alta','yo'].includes(k))x[k]=v[k];if(!n.yo&&v.yo)x.yo=v.yo;if(v.ck&&!n.ck){x.ck=v.ck;x.ct=v.ct}if(v.coach&&!n.coach)x.coach=v.coach;return con(x)}
    // un ejercicio recién creado no borra lo que ya habías practicado en el otro
    if(col==='cartas'&&(v.ok||0)+(v.mal||0)>(n.ok||0)+(n.mal||0))return con({ok:v.ok,mal:v.mal,caja:v.caja,prox:v.prox});
    return n;
  }
  const mes=d=>{const h=new Date(d.alta||0);return `partidas/${h.getUTCFullYear()}-${String(h.getUTCMonth()+1).padStart(2,'0')}.json`};
  /* los id que empiezan por _ son de este dispositivo */
  const orden=o=>Object.values(o).filter(d=>d.id[0]!=='_').sort((a,b)=>a.id<b.id?-1:1);
  /* archivos que salen de los datos de aquí: ruta → texto */
  function grupos(D){
    const r=new Map(),m={};for(const id in D.partidas){const d=D.partidas[id];if(id[0]!=='_')(m[mes(d)]=m[mes(d)]||{})[id]=d}
    for(const k in m)r.set(k,{L:[m[k]],texto:()=>'{"partidas":[\n'+orden(m[k]).map(d=>JSON.stringify(d)).join(',\n')+'\n]}\n'});
    if(COL.some(c=>orden(D[c]).length))r.set('progreso.json',{L:COL.map(c=>D[c]),texto:()=>'{'+COL.map(c=>`"${c}":[\n${orden(D[c]).map(d=>JSON.stringify(d)).join(',\n')}\n]`).join(',\n')+'}\n'});
    return r;
  }
  const archivos=D=>new Map([...grupos(D)].map(([k,g])=>[k,g.texto()]));
  /* huella barata de un archivo (qué documentos y de cuándo): si no cambia, no se vuelve a escribir ni a resumir. Con mil partidas, hacerlo todo cada vez paraba la pantalla */
  function huella(L){let a=0,b=0,n=0;for(const o of L)for(const id in o){if(id[0]==='_')continue;n++;let h=2166136261;const s=id+'·'+(o[id].t||0);for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);a=(a+h)|0;b=(b+Math.imul(h,h>>>7|1))|0}return n+'.'+(a>>>0).toString(36)+'.'+(b>>>0).toString(36)}
  const resumen=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');
  async function pide(clave,ruta,{metodo='GET',cuerpo,crudo}={}){
    let r;try{r=await fetch(API+ruta,{method:metodo,cache:'no-store',headers:{Authorization:'Bearer '+clave,Accept:crudo?'application/vnd.github.raw+json':'application/vnd.github+json'},...(cuerpo?{body:JSON.stringify(cuerpo)}:{})})}catch(e){throw fallo('sin conexión',{red:true})}
    if(!r.ok)throw fallo('GitHub '+r.status,{st:r.status,espera:r.status===429||r.headers.get('x-ratelimit-remaining')==='0'||r.headers.has('retry-after')});
    return crudo?r.text():r.json();
  }
  /* e: estado de este dispositivo {repo,rama,cab,ar:{ruta:{sha,h}}}. aplica(col,[docs]) guarda aquí lo que llega. Devuelve cuántas cosas han llegado y si se ha subido algo */
  async function sincroniza({clave,e,D,aplica}){
    const q=(r,o)=>pide(clave,r,o);let llega=0,sube=false,primero=false;
    if(!e.repo){
      const yo=await q('/user');let r;
      try{r=await q(`/repos/${yo.login}/${REPO}`)}catch(x){throw x.st===404||x.st===403?fallo(`La clave funciona, pero no llega al repositorio ${REPO}. Comprueba que existe y que la clave lo incluye.`):x}
      if(!r.private)throw fallo(`El repositorio ${REPO} es público. Hazlo privado en GitHub y vuelve a probar.`);
      Object.assign(e,{repo:r.full_name,rama:r.default_branch||'main',cab:'',ar:{}});
    }
    const R='/repos/'+e.repo;
    for(let v=0;;v++){
      let cab;
      try{cab=(await q(`${R}/git/ref/heads/${e.rama}`)).object.sha}
      catch(x){
        if(x.st!==409&&x.st!==404||v>4)throw x;
        if(primero){await new Promise(r=>setTimeout(r,800));continue}primero=true;
        // repositorio recién creado y vacío: hace falta un primer archivo
        await escribe(()=>q(`${R}/contents/README.md`,{metodo:'PUT',cuerpo:{message:'Primer guardado',content:btoa('# Progreso de ajedrez\n\nLo escribe la app Entrenador de ajedrez. No hace falta tocar nada.\n')}}));continue;
      }
      // una clave de solo lectura no se nota hasta que hay algo que subir: se comprueba una vez, sin dejar rastro
      if(!e.w){await escribe(()=>q(`${R}/git/blobs`,{metodo:'POST',cuerpo:{content:'prueba',encoding:'utf-8'}}));e.w=1}
      if(cab!==e.cab){
        const a=await q(`${R}/git/trees/${cab}?recursive=1`),fu=a.tree.filter(x=>x.type==='blob'&&/^(progreso|partidas\/[\d-]+)\.json$/.test(x.path));
        const nue=fu.filter(x=>e.ar[x.path]?.sha!==x.sha);
        for(let i=0;i<nue.length;i+=5)await Promise.all(nue.slice(i,i+5).map(async x=>{
          const t=await q(`${R}/git/blobs/${x.sha}`,{crudo:true});let j;try{j=JSON.parse(t)}catch(_){throw fallo(`El archivo ${x.path} está dañado. No he tocado nada.`)}
          for(const col of ['partidas',...COL]){const ds=(j[col]||[]).filter(b=>b&&b.id&&b.id[0]!=='_').map(b=>[junta(col,D[col][b.id],b),D[col][b.id]]).filter(([m,a])=>m!==a).map(([m])=>m);if(ds.length){llega+=ds.length;await aplica(col,ds)}}
          e.ar[x.path]={sha:x.sha,h:await resumen(t)}}));
        const hay=new Set(fu.map(x=>x.path));for(const k in e.ar)if(!hay.has(k))delete e.ar[k];
        e.cab=cab;
      }
      const camb=[];for(const [path,g] of grupos(D)){const s=huella(g.L);if(e.ar[path]?.s===s)continue;const t=g.texto(),h=await resumen(t);if(e.ar[path]?.h!==h)camb.push({path,t,h,s});else e.ar[path].s=s;await new Promise(r=>setTimeout(r))}
      if(!camb.length)return {llega,sube};
      try{
        await escribe(async()=>{
          for(const c of camb)c.sha=(await q(`${R}/git/blobs`,{metodo:'POST',cuerpo:{content:c.t,encoding:'utf-8'}})).sha;
          const ar=await q(`${R}/git/trees`,{metodo:'POST',cuerpo:{base_tree:cab,tree:camb.map(c=>({path:c.path,mode:'100644',type:'blob',sha:c.sha}))}});
          const co=await q(`${R}/git/commits`,{metodo:'POST',cuerpo:{message:'Progreso',tree:ar.sha,parents:[cab]}});
          await q(`${R}/git/refs/heads/${e.rama}`,{metodo:'PATCH',cuerpo:{sha:co.sha,force:false}});
          for(const c of camb)e.ar[c.path]={sha:c.sha,h:c.h,s:c.s};e.cab=co.sha;sube=true});
        return {llega,sube};
      }catch(x){if((x.st===422||x.st===409)&&v<4){await new Promise(r=>setTimeout(r,300+Math.random()*900));continue}throw x} // el otro dispositivo ha guardado a la vez: juntar y repetir
    }
  }
  async function escribe(f){try{return await f()}catch(x){if((x.st===403||x.st===404)&&!x.espera)throw fallo('La clave puede leer, pero no guardar. En GitHub ponle el permiso Contents: Read and write.');throw x}}
  const explica=x=>x.red?'sin conexión; se pondrá al día después':x.espera?'GitHub pide esperar un rato; lo reintento luego':x.st===401?'La clave de GitHub no vale o ha caducado. Crea otra y pégala aquí.':x.message;
  return {REPO,junta,archivos,sincroniza,explica};
})();
