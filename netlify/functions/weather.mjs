import data from '../../src/data.json' with {type:'json'}
import {annual} from '../../src/weather.js'
export const config={path:'/api/weather'}
export default async function(req){
 const city=new URL(req.url).searchParams.get('city')
 if(req.method!=='GET'||!Object.hasOwn(data.cities,city))return new Response(null,{status:400})
 const saved=data.cities[city]
 try{
  const response=await fetch(saved.url,{signal:AbortSignal.timeout(4300)})
  if(!response.ok)throw Error()
  const j=await response.json()
  if(j.latitude!==saved.grid[0]||j.longitude!==saved.grid[1])throw Error()
  return Response.json({rows:annual(j),fresh:true,date:new Date().toISOString().slice(0,10)},{headers:{'Netlify-CDN-Cache-Control':'public, s-maxage=3600'}})
 }catch{return Response.json({rows:saved.rows,fresh:false,date:data.accessed})}
}
