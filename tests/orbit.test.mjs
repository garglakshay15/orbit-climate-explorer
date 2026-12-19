import {test} from 'node:test'
import assert from 'node:assert/strict'
import data from '../src/data.json' with {type:'json'}
import {analyse,quiz,parseRows,closestStart} from '../src/math.js'
import {metadata,packet,choices,localStory,directAnswer,unknown} from '../src/insights.js'
import {activeRequest,interpret} from '../src/request.js'
import explain,{schema,validateStory} from '../netlify/functions/explain.mjs'

const space=analyse(data.space.rows.filter(([year])=>year>=2010),'space')
const e=packet(space,metadata('space',null,data.space),null,'saved')
test('source-backed totals, concentration, historical context and stable identity',()=>{
  assert.equal(space.total,5684)
  assert.equal(space.peakYear,2016)
  assert.equal(space.peak,1503)
  assert.equal(space.share.toFixed(1),'26.4')
  assert.ok(Object.isFrozen(e.facts))
  assert.ok(!('focus' in e))
  assert.match(e.source.context,/kepler/)
  assert.equal(e.source.url,data.space.url)
  assert.equal(closestStart(data.cities.Delhi.rows,1992),2010)
  assert.equal(closestStart(data.space.rows,2018),2018)
  assert.equal(directAnswer('temperature in 2010',e,space),unknown)
  assert.equal(directAnswer('forecast 2030',e,space),unknown)
  assert.match(directAnswer('Compare 2010 and 2025',e,space),/153 planets/)
})
test('three numeric cards for every start year, no other city or domain',()=>{
  for(const [kind,city,source] of [['space',null,data.space],['global',null,data.global],
    ...Object.entries(data.cities).map(([city,s])=>['city',city,s])]){
    source.rows.slice(0,-2).forEach((_,index)=>{
      const a=analyse(source.rows.slice(index),kind)
      const active=packet(a,metadata(kind,city,source),city,'v1')
      schema.parse(active)
      const cards=localStory(active)
      assert.deepEqual(cards.map(c=>c.role),['context','discovery','meaning'])
      for(const c of choices(active)){
        assert.match(c.body,/\d/)
        assert.ok(c.refs.every(id=>active.facts[id]!=null))
        if(kind==='space')assert.doesNotMatch(c.body,/temperature|weather|anomaly|warming/i)
        else assert.doesNotMatch(c.body,/kepler|planet|galaxy/i)
        for(const name of Object.keys(data.cities))if(name!==city)assert.ok(!c.body.includes(name))
      }
    })
  }
})
test('direction, ties, flat series, sparse years, very small and large values',()=>{
  const reversing=analyse([[2001,4],[2002,-10],[2003,11],[2004,3]],'csv')
  assert.ok(reversing.opposed)
  const meta=metadata('csv',null,{name:'test.csv',unit:'mm',date:'2026-12-19'})
  assert.equal(meta.url,undefined)
  assert.equal(localStory(packet(reversing,meta,null,'csv'))[2].id,'opposite')
  for(const values of [[0,0,0],[-2,4,4],[1e-16,2e-16,5e-16],[1e200,4e200,3e200]]){
    const a=analyse(values.map((value,i)=>[[1999,2005,2023][i],value]),'csv')
    assert.ok(Number.isFinite(a.slope))
    const items=quiz(a)
    assert.equal(items[0].answer,a.peakYear)
    assert.ok(items[0].options.every(y=>a.years.includes(y)))
    assert.equal(items[2].answer,3)
    for(const item of items){
      assert.equal(new Set(item.options).size,3)
      assert.ok(item.options.includes(item.answer))
    }
  }
  const flat=analyse([[2001,0],[2002,0],[2003,0]],'space')
  assert.equal(flat.gap,null)
  assert.equal(flat.share,null)
  assert.equal(analyse([[2000,2],[2002,6],[2005,12]],'csv').gap,null)
  assert.throws(()=>parseRows([['Year','Value'],['2000','NaN'],['2001','5'],['2002','9']]))
})
const plan={identity:e.identity,uncertainty:'descriptive-only',beats:localStory(e).map(c=>({
  role:c.role,relation:c.id,refs:c.refs,explanation:'evidence-first'
}))}
test('reject stale or invented identity, citations, numbers, relations and vocabulary',()=>{
  assert.equal(validateStory(e,plan).length,3)
  for(const mutation of [
    x=>x.identity.city='London',x=>x.identity.start=1999,x=>x.identity.kind='global',
    x=>x.beats[0].refs=['slope'],x=>x.beats[1].relation='weather',x=>x.beats.pop(),
    x=>x.beats[0].title='Temperature 99',x=>x.url='https://invalid.example',x=>x.beats[2]=x.beats[1]
  ]){
    const copy=structuredClone(plan)
    mutation(copy)
    assert.throws(()=>validateStory(e,copy))
  }
})
test('aborted responses never update the workspace',async()=>{
  const results=[]
  let resolve
  const cancel=activeRequest(()=>new Promise(r=>{resolve=r}),x=>results.push(x))
  cancel()
  resolve('old')
  await Promise.resolve()
  assert.deepEqual(results,[])
})
test('malformed and unchanged plans stay local, distinct validated evidence is accepted',async()=>{
  const original=global.fetch
  const originalKey=process.env.GROQ_API_KEY
  try{
    process.env.GROQ_API_KEY='mock'
    const call=async output=>{
      global.fetch=async()=>Response.json({choices:[{message:{content:output}}]})
      const req=new Request('https://example.org/api/explain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({evidence:e})})
      return (await explain(req)).json()
    }
    assert.equal((await call('bad JSON')).mode,'local')
    assert.equal((await call(JSON.stringify(plan))).mode,'local')
    const alt=structuredClone(plan)
    const relation=choices(e).find(x=>x.id==='concentration')
    alt.beats[2].relation=relation.id
    alt.beats[2].refs=relation.refs
    assert.equal((await call(JSON.stringify(alt))).cards[2].id,'concentration')
    global.fetch=async()=>Response.json({identity:{...e.identity,end:2000}})
    assert.equal(await interpret(e,'question',new AbortController().signal),null)
  }finally{
    global.fetch=original
    if(originalKey===undefined)delete process.env.GROQ_API_KEY
    else process.env.GROQ_API_KEY=originalKey
  }
})