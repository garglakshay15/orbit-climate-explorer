import {test} from 'node:test'
import assert from 'node:assert/strict'
import data from '../src/data.json' with {type:'json'}
import {describe,answer,matchQuestion,lesson} from '../src/insights.js'
import {renderCards} from '../netlify/functions/explain.mjs'

const {facts,points}=describe(data.space.rows.slice(18),'space',null,'Delhi',' planets')
test('off-topic text and model numbers cannot enter space copy',()=>{
  const cards=renderCards(facts,{lines:['Your temperature mark is here.','9999 worlds','A warming city.']})
  assert.equal(cards.length,3)
  assert.doesNotMatch(JSON.stringify(cards),/temperature|9999|warming/i)
  assert.throws(()=>renderCards(facts,{lines:['Only one line']}))
  assert.equal(facts.focus.year,2016)
  assert.match(cards[1].body,/1,503/)
  assert.match(cards[0].body,/5,684/)
})
test('ask uses selected observations and refuses unsupported years and domains',()=>{
  const ask=q=>answer(facts,points,matchQuestion(q,facts,points),'trend')
  assert.match(ask('Why did 2016 jump?'),/Kepler/)
  assert.match(ask('Compare 2010 and 2025'),/153 planets/)
  assert.match(ask('temperature in 2010'),/I can check/)
  assert.match(ask('forecast 2030'),/I can check/)
})
test('all available birth years produce finite summaries',()=>{
  for (const [kind,dataset] of [['space',data.space],['global',data.global],...Object.values(data.cities).map(city=>['city',city])]) {
    dataset.rows.slice(0,-2).forEach((_,i)=>{
      const {facts:a}=describe(dataset.rows.slice(i),kind,null,'Delhi',kind==='space'?' planets':'°C')
      assert.doesNotMatch(JSON.stringify(lesson(a)),/NaN|undefined|Infinity/)
    })
  }
})
test('city comparison uses the same years',()=>{
  const {facts:a,points:p}=describe(data.cities.Delhi.rows,'city',null,'Delhi','°C')
  const result=answer(a,p,matchQuestion('Is Delhi warming faster than London?',a,p))
  assert.match(result,/London/)
  assert.match(result,/Delhi/)
})

test('every story has three evidence-backed, distinct cards for one active dataset',()=>{
  const series=[
    ['space',null,data.space.rows.slice(18),' planets'],
    ['global',null,data.global.rows.slice(-16),'°C'],
    ...Object.entries(data.cities).map(([city,source])=>['city',city,source.rows,'°C']),
    ['csv',null,[[2010,10],[2011,20],[2012,40]],' mm'],
    ['csv',null,[[2010,1],[2011,1],[2012,1]],' units']
  ]
  for(const [kind,city,rows,unit] of series){
    const {facts:a}=describe(rows,kind,null,city,unit)
    const cards=renderCards(a,{lines:['What does the chart show?','What does the chart show?','A temperature mark?']})
    assert.equal(cards.length,3)
    assert.equal(new Set(cards.map(card=>card.title)).size,3)
    for(const card of cards){
      assert.match(card.title,/\d/)
      assert.match(card.body,/\d/)
      for(const other of Object.keys(data.cities).filter(name=>name!==city)){
        assert.ok(!card.title.includes(other)&&!card.body.includes(other))
      }
    }
    if(city) assert.ok(cards.every(card=>card.title.includes(city)||card.body.includes(city)))
    assert.doesNotMatch(JSON.stringify(cards),/A diary of days and nights|One scorching afternoon barely moves|The peak and the biggest surprise can land in different years/i)
  }
})
test('Groq writes all beats, with protected numerical anchors and strict boundaries',()=>{
  const prose={
    hook:'From {start} through {end}, astronomers confirmed {result} beyond our solar system.',
    twist:'In {year}, astronomers confirmed {value}. Kepler allowed entire batches to be checked together.',
    takeaway:'Across {count} years, astronomers found an average of {average} each year.'
  }
  const cards=renderCards(facts,prose)
  assert.match(cards[1].body,/entire batches/)
  for(const bad of ['Temperature in {start} through {end} was {result}.','{start} to {end}: {result} and 9999 more.','From {start} through {end}, the signed deviation was {result}.','Just a story without evidence.',prose.hook+' extra'.repeat(36)]){
    assert.throws(()=>renderCards(facts,{...prose,hook:bad}))
  }
  assert.throws(()=>renderCards(facts,{...prose,extra:'unexpected'}))
})
test('strict server responses, custom year evidence and unsupported questions',async()=>{
  const {default:explain}=await import('../netlify/functions/explain.mjs')
  const {askEvidence}=await import('../src/insights.js')
  const old=global.fetch, oldKey=process.env.GROQ_API_KEY
  const send=async payload=>(await explain(new Request('https://example.org/api/explain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}))).json()
  let sent
  try {
    process.env.GROQ_API_KEY='test'
    global.fetch=async(url,opts)=>{
      sent=JSON.parse(opts.body)
      const packet=JSON.parse(sent.messages[1].content)
      return Response.json({choices:[{message:{content:JSON.stringify({supported:true,answer:packet.evidence})}}]})
    }
    const reply=await send({...facts,...askEvidence(facts,points,'Compare 2010 and 2025')})
    assert.equal(sent.model,'openai/gpt-oss-20b')
    assert.equal(sent.response_format.json_schema.strict,true)
    assert.equal(reply.mode,'groq')
    assert.match(reply.answer,/153 planets/)
    assert.match((await send({...facts,...askEvidence(facts,points,'What was the temperature in 2010?')})).answer,/outside the current dataset/)
    global.fetch=async()=>new Response(null,{status:429})
    assert.equal((await send(facts)).mode,'local')
  } finally {
    global.fetch=old
    if(oldKey===undefined)delete process.env.GROQ_API_KEY
    else process.env.GROQ_API_KEY=oldKey
  }
})
