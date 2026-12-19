import {test} from 'node:test'
import assert from 'node:assert/strict'
import data from '../src/data.json' with {type:'json'}
import {describe,answer,matchQuestion,lesson} from '../src/insights.js'
import {renderCards} from '../netlify/functions/explain.mjs'

const {facts,points}=describe(data.space.rows.slice(18),'space',null,'Delhi',' planets')
const titles={hook:'Your birthday',twist:'A burst of confirmations',takeaway:'A roll call of worlds'}
test('off-topic text and model numbers cannot enter space copy',()=>{
  const cards=renderCards(facts,{...titles,lines:['Your temperature mark is here.','9999 worlds','A warming city.']})
  assert.equal(cards.length,3)
  assert.doesNotMatch(JSON.stringify(cards),/temperature|9999|warming/i)
  assert.throws(()=>renderCards(facts,{...titles,hook:'A temperature mark'}))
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