import {test} from 'node:test'
import assert from 'node:assert/strict'
import data from '../src/data.json' with {type:'json'}
import {analyse,parseRows,quiz} from '../src/math.js'
import {annual} from '../src/weather.js'
import {packet,metadata} from '../src/insights.js'
import explain from '../netlify/functions/explain.mjs'
import weather from '../netlify/functions/weather.mjs'
test('all saved series are complete',()=>{
 for(const [s,start] of [[data.global,1880],[data.space,1992],...Object.values(data.cities).map(c=>[c,2010])]){
 assert.equal(s.rows.length,2026-start)
 s.rows.forEach(([y,v],i)=>assert.ok(y===start+i&&Number.isFinite(v)))
 }
 assert.equal(analyse(data.space.rows.slice(18),'space').total,5684)
 assert.equal(data.global.rows.at(-1)[1],1.19)
})
test('regression and quiz',()=>{
 const a=analyse([[2000,2],[2002,6],[2005,12]],'csv')
 assert.equal(a.slope,2)
 assert.equal(a.mean,20/3)
 assert.ok(quiz(a).every(q=>q.options.length===3&&q.options.includes(q.answer)))
 assert.throws(()=>parseRows([['Year','Value'],['2020','1'],['2020','2'],['2021','3']]))
 assert.throws(()=>annual({daily:{time:[],temperature_2m_mean:[]},daily_units:{temperature_2m_mean:'°C'}}))
})
test('outage paths',async()=>{
 const old=global.fetch
 try{
 const calls=[]
 global.fetch=async url=>{calls.push(url);return new Response(null,{status:429})}
 process.env.GROQ_API_KEY='test'
 const a=analyse(data.space.rows,'space')
 const r=await explain(new Request('https://example.org/api/explain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({evidence:packet(a,metadata('space',null,data.space),null,'saved')})}))
 assert.equal((await r.json()).mode,'local')
 const w=await weather(new Request('https://example.org/api/weather?city=Delhi'))
 assert.deepEqual((await w.json()).rows,data.cities.Delhi.rows)
 assert.equal(calls.length,2)
 assert.match(calls[0],/api.groq.com/)
 assert.equal(calls[1],data.cities.Delhi.url)
 }finally{global.fetch=old}
})
