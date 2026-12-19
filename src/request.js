const cache=new Map()
export function activeRequest(request,update){
  const controller=new AbortController()
  request(controller.signal).then(value=>{
    if(!controller.signal.aborted)update(value)
  }).catch(()=>{if(!controller.signal.aborted)update(null)})
  return ()=>controller.abort()
}
export async function interpret(evidence,question,signal){
  const key=JSON.stringify([evidence.identity,question])
  if(cache.has(key))return cache.get(key)
  const response=await fetch('/api/explain',{method:'POST',headers:{'Content-Type':'application/json'},
    signal:AbortSignal.any([signal,AbortSignal.timeout(9200)]),body:JSON.stringify({evidence,question})})
  if(!response.ok)return null
  const result=await response.json()
  if(signal.aborted||!result.identity||Object.keys(evidence.identity).some(k=>result.identity[k]!==evidence.identity[k]))return null
  if(cache.size>=64)cache.delete(cache.keys().next().value)
  if(!question)cache.set(key,result)
  return result
}