import React, {useState,useEffect} from 'react'
import {ArrowUp, BookOpen, Brain, GraduationCap, Sparkles} from 'lucide-react'
import {answer,format,lesson,matchQuestion,signed,starters,kepler,confirmations} from './insights.js'
import {quiz} from './math.js'

const cache = new Map()
async function consult(payload,signal) {
  const body = JSON.stringify(payload)
  if (cache.has(body)) return cache.get(body)
  try {
    const response = await fetch('/api/explain',{
      method:'POST',headers:{'content-type':'application/json'},body,
      signal:AbortSignal.any([signal,AbortSignal.timeout(8500)])
    })
    if (!response.ok) return
    const result = await response.json()
    if (result.mode==='groq') {
      if (cache.size>=80) cache.delete(cache.keys().next().value)
      cache.set(body,result)
      return result
    }
  } catch { return }
}

function Ask({facts,points}) {
  const [text,setText] = useState('')
  const [question,send] = useState('')
  const [reply,setReply] = useState('')
  const [busy,setBusy] = useState(false)
  useEffect(()=>{
    if (!question) return
    const controller = new AbortController()
    const request = matchQuestion(question,facts,points)
    const local = answer(facts,points,request)
    const classify = request.intent==='classify'
    setBusy(classify)
    setReply(classify?'':local)
    consult({...facts,question},controller.signal).then(result=>{
      if (controller.signal.aborted) return
      setBusy(false)
      setReply(answer(facts,points,request,result?.intent))
    })
    return ()=>controller.abort()
  },[question,facts,points])
  return <section className="ask">
    <h2><Sparkles size={21}/> Ask Orbit about this dataset</h2>
    <form onSubmit={e=>{e.preventDefault();if(text.trim()){send(text.trim());setText('')}}}>
      <input aria-label="Ask Orbit" maxLength={180} value={text} onChange={e=>setText(e.target.value)}
        placeholder={'Compare '+facts.start+' and '+facts.end+'…'}/>
      <button aria-label="Ask question" disabled={!text.trim()}><ArrowUp size={20}/></button>
    </form>
    <div className="chips">{starters(facts).map(q=><button key={q} onClick={()=>send(q)}>{q}</button>)}</div>
    {question&&<div className="reply" aria-live="polite"><b>{question}</b><p>{busy?'Checking the chart…':reply}</p>
    {facts.kind==='space'&&question.includes('2016')&&<a href={kepler}>NASA · Kepler announcement ↗</a>}</div>}
  </section>
}

function Quiz({facts}) {
  const [answers,set] = useState({})
  const items = quiz(facts)
  return <div className="cards">{items.map(({question,options,answer,why},index)=>
    <fieldset key={index}><legend>{question}</legend>
      {options.map(value=><button key={value} aria-pressed={answers[index]===value}
        onClick={()=>set({...answers,[index]:value})}>{value}</button>)}
      {answers[index]!==undefined&&<p role="status">{answers[index]===answer?'Correct. ':'Try again. '}{why}</p>}
    </fieldset>)}</div>
}

function Story({facts}) {
  const [response,setResponse] = useState(null)
  const key = JSON.stringify(facts)
  const cards = response?.key===key ? response.cards : null
  useEffect(()=>{
    const controller = new AbortController()
    const timer = setTimeout(()=>consult(facts,controller.signal).then(result=>{
      if (!controller.signal.aborted && result?.cards?.length===3) setResponse({key,cards:result.cards})
    }),250)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[key])
  const fallback = lesson(facts)
  return <><div className="cards story-row" data-dataset={facts.kind} data-city={facts.city||undefined}>{['In Your Lifetime','The Plot Twist','Why It Matters'].map((label,i)=>
    <article key={label}>
      <span className="cap">{label}</span>
      <h3>{fallback.titles[i]}</h3>
      {cards?.[i]?.question&&<p className="story-question">{cards[i].question}</p>}
      <p>{[fallback.hook,fallback.twist,fallback.takeaway][i]}</p>
      {i===1&&facts.kind==='space'&&confirmations[facts.spikes[0][0]]&&<a href={confirmations[facts.spikes[0][0]].url}>NASA · Kepler ↗</a>}
    </article>)}</div>
    <small className="story-status">{cards?'Groq-assisted story':'Chart-based story'} · Numbers calculated in Orbit</small></>
}

function Concept({facts:a}) {
  const [year,residual] = a.spikes[0]
  return <div className="cards">
    <article><span className="cap">Ordinary least squares</span><h3>{a.n} annual observations</h3>
    <p>Let x be the year and y the observed value. The fitted line minimises the sum of squared vertical distances to the points.</p>
    <strong>m = Σ[(x − x̄)(y − ȳ)] / Σ(x − x̄)²</strong></article>
    <article><span className="cap">Slope</span><h3>{signed(a.slope)}{a.unit} / year</h3>
    <p>{lesson(a).trend} The mean of all {a.n} observations is {format(a.mean)}{a.unit}.</p></article>
    <article><span className="cap">Residuals</span><h3>{Math.abs(residual)<1e-9?'The points line up':year+' stands out'}</h3>
    <p>Subtract the fitted value from the observed value. The largest absolute gap occurs in {year}, with a signed residual of {signed(residual)}{a.unit}. A trend alone cannot establish cause.</p></article>
  </div>
}

export default function Learn({facts,points}) {
  const [tab,choose] = useState(0)
  const tabs = [[BookOpen,'Story'],[GraduationCap,'Concept'],[Brain,'Quiz']]
  const key = JSON.stringify(facts)
  return <section className="learn">
    <div className="workspace">
      <div className="modes" role="tablist" aria-label="Learning workspace">{tabs.map(([Icon,title],i)=><button key={title} id={"learn-tab-"+i} role="tab" aria-selected={i===tab} aria-controls="learn-panel" onClick={()=>choose(i)}><Icon size={18}/>{title}</button>)}</div>
      <div id="learn-panel" role="tabpanel" aria-labelledby={"learn-tab-"+tab} key={key+":"+tab}>
        {tab===0?<Story facts={facts}/>:tab===1?<Concept facts={facts}/>:<Quiz facts={facts}/>}
      </div>
      <Ask key={key} facts={facts} points={points}/>
    </div>
  </section>
}