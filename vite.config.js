import {defineConfig,loadEnv} from 'vite'
import tailwind from '@tailwindcss/vite'
import explain from './netlify/functions/explain.mjs'
import weather from './netlify/functions/weather.mjs'
function localApi(server){
 const env=loadEnv(server.config.mode,process.cwd(),'GROQ_')
 for(const k of ['GROQ_API_KEY','GROQ_MODEL'])if(env[k])process.env[k]=env[k]
 server.middlewares.use(async(req,res,next)=>{
  const url=new URL(req.url,'http://localhost')
  const handler=url.pathname==='/api/weather'?weather:url.pathname==='/api/explain'?explain:null
  if(!handler)return next()
  try{
   let body=''
   for await(const chunk of req){body+=chunk;if(body.length>2500){res.writeHead(413).end();return}}
   const result=await handler(new Request(url,{method:req.method,headers:{'content-type':req.headers['content-type']||''},body:body||undefined}))
   res.writeHead(result.status,{'content-type':'application/json'}).end(await result.text())
  }catch{res.writeHead(503).end()}
 })
}
export default defineConfig({plugins:[tailwind(),{name:'local-api',configureServer:localApi,configurePreviewServer:localApi}]})
