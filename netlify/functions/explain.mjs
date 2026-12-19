import {z} from 'zod'
export const config={path:'/api/explain',rateLimit:{windowLimit:20,windowSize:60,aggregateBy:['ip']}}
const num=z.number().finite().min(-1e16).max(1e16),year=z.number().int().min(0).max(9999)
const ranks=z.array(z.tuple([year,num])).length(3)
const schema=z.object({kind:z.enum(['space','global','city','csv']),n:year.min(3).max(10000),start:year,end:year,first:num,last:num,mean:num,slope:num,delta:num,top:ranks,spikes:ranks,total:num.optional()}).strict().refine(a=>a.end-a.start+1>=a.n && (a.kind!=='space'||a.total!==undefined))
const phrase=z.string().trim().min(12).max(300).regex(/^[a-zA-Z ,.'?!()’“”-]+$/u)
const lesson=z.object({story:phrase,concept:phrase,hints:z.array(phrase).length(3)}).strict()
const cache=new Map()
const local=()=>Response.json({mode:'local'})
export default async function(req){
 if(req.method!=='POST'||!req.headers.get('content-type')?.includes('application/json'))return new Response(null,{status:405})
 try{
  const body=await req.text()
  if(body.length>2400)return new Response(null,{status:413})
  const facts=schema.parse(JSON.parse(body)),key=JSON.stringify(facts)
  if(cache.has(key))return Response.json(cache.get(key))
  if(!process.env.GROQ_API_KEY)return local()
  const model=process.env.GROQ_MODEL||'openai/gpt-oss-20b'
  const prompt="Return JSON only with story, concept and hints (array of three strings). Use short English sentences. No digits, spelled numbers, numerical claims, links or markdown. Story: give a student a vivid classroom analogy for this dataset, then suggest one observation to check. Concept: explain slope versus endpoint change at grade eleven level. Hints: one clue each for finding the peak, interpreting slope, and counting observations. Never invent causes or extrapolate. Space counts discoveries by year, not planet formation. Global is a temperature anomaly relative to a reference period. City is an annual mean air temperature. CSV has unknown meaning. Use only the supplied facts."
  const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.GROQ_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),body:JSON.stringify({model,messages:[{role:'system',content:prompt},{role:'user',content:key}],response_format:{type:'json_object'},max_completion_tokens:1400,...(model.startsWith('openai/')?{reasoning_effort:'low'}:{})})})
  if(!r.ok)return local()
  const data=lesson.parse(JSON.parse((await r.json()).choices[0].message.content))
  const out={mode:'groq',...data}
  if(cache.size>=100)cache.delete(cache.keys().next().value)
  cache.set(key,out)
  return Response.json(out)
 }catch{return local()}
}
