/* Claude fuera de Claude: misma forma que claude.use('sample'), con la clave de API de quien usa la app.
   Se empaqueta en ../claude.js con `npm run build`. */
import Anthropic from '@anthropic-ai/sdk';
import {betaTool} from '@anthropic-ai/sdk/helpers/beta/json-schema';

const base={model:'claude-opus-5-6',max_tokens:16000,output_config:{effort:'low'},
  // Si un filtro de seguridad rechaza la petición, la API la repite sola con otro modelo.
  betas:['server-side-fallback-2026-07-01'],fallbacks:'default'};
const FICHA={type:'object',additionalProperties:false,required:['resumen','consejos','momentos'],properties:{
  resumen:{type:'string'},consejos:{type:'array',items:{type:'string'}},
  momentos:{type:'array',items:{type:'object',additionalProperties:false,required:['id','texto'],properties:{id:{type:'integer'},texto:{type:'string'}}}}}};

const falla=(code,text='')=>Object.assign(new Error(code),{code,text});
function traduce(e,text){
  if(e?.code&&!(e instanceof Anthropic.APIError))return e;
  if(e instanceof Anthropic.APIUserAbortError||e?.name==='AbortError')return falla('cancelled',text);
  if(e instanceof Anthropic.AuthenticationError||e instanceof Anthropic.PermissionDeniedError)return falla('mala_clave',text);
  if(e instanceof Anthropic.RateLimitError)return falla('muchas',text);
  if(e instanceof Anthropic.APIConnectionError)return falla('red',text);
  if(e instanceof Anthropic.APIError&&/credit balance/i.test(e.message))return falla('sin_saldo',text);
  return falla('otro',text);
}
const texto=m=>m.content.filter(b=>b.type==='text').map(b=>b.text).join('');
const revisa=m=>{if(!['end_turn','max_tokens','stop_sequence'].includes(m.stop_reason))throw falla('otro');return m};

export function crea(apiKey){
  const api=new Anthropic({apiKey,dangerouslyAllowBrowser:true});
  const pide=async(entrada,{signal,onText,tools=[]}={})=>{
    const messages=typeof entrada==='string'?[{role:'user',content:entrada}]:entrada;let t='';
    try{
      const runner=api.beta.messages.toolRunner({...base,messages,stream:true,thread:false,max_iterations:8,
        tools:tools.map(h=>betaTool({name:h.name,description:h.description,inputSchema:h.inputSchema,run:async x=>JSON.stringify(await h.execute(x))}))},{signal});
      let fin;
      for await(const s of runner){
        let v='';s.on('text',d=>{v+=d;t=v;onText?.({text:v})});fin=await s.finalMessage();
      }
      return {text:texto(revisa(fin))||t};
    }catch(e){throw traduce(e,t)}
  };
  pide.json=async p=>{
    try{const m=revisa(await api.beta.messages.stream({...base,messages:[{role:'user',content:p}],output_config:{...base.output_config,format:{type:'json_schema',schema:FICHA}}}).finalMessage());
      return JSON.parse(texto(m))}catch(e){throw traduce(e)}
  };
  pide.limits=async()=>({tools:true});
  return pide;
}
