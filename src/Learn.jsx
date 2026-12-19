import React,{useEffect,useState} from 'react'
import {quiz} from './math.js'
import {localStory,quantity,format,rate,prompts,directAnswer,concepts,localConcept,unknown} from './insights.js'
import {activeRequest,interpret} from './request.js'

function Story({e,story}) {
  const ai=story?.cards?.length===3
  const cards=ai?story.cards:localStory(e)
  return <>
    <div className="columns story">{cards.map((c,i)=><article key={c.role}>
      <span className="label">{['Context','Discovery','Significance'][i]}</span>
      <h3>{c.title}</h3>
      <p>{c.reverse?c.reason+' '+c.body:c.body+' '+c.reason}</p>
      {c.url?<a href={c.url}>NASA · Kepler announcement ↗</a>:<a href="#source">Source & method ↓</a>}
    </article>)}</div>
    <small role="status">{ai?'Groq selected evidence and interpretation · Orbit verified each reference. Descriptive only.':
      story===undefined?'Calculated from the chart · Checking interpretations…':'Calculated from the chart · Local interpretation'}</small>
  </>
}

function Concept({a,p,unit}){
  return <div className="columns">
    <article><h3>The dashed line</h3><p>Switch on the fit above. It minimises the sum of squared vertical gaps across {a.n} readings. In {p.year} it estimates {quantity(p.fit,unit)}. It describes this period only.</p></article>
    <article><h3>{rate(a.slope)} {unit} per year</h3>
      <p>Multiply each year’s distance from the mean year by its value’s distance from the mean ({quantity(a.mean,unit)}). Divide their sum by the sum of squared year distances.</p>
      <code>m = Σ[(x − x̄)(y − ȳ)] / Σ(x − x̄)²</code></article>
    <article><h3>The gap in {p.year}</h3>
      <p>Subtract the fitted value from the highlighted reading. A negative residual sits below the line. The fit uses actual calendar years.</p>
      <code>{format(p.value)} − ({format(p.fit)}) ≈ {quantity(p.residual,unit)}</code>
    </article>
  </div>
}

function Quiz({a,answers,setAnswers}){
  return <div className="columns">{quiz(a).map((q,i)=><fieldset key={i}>
    <legend>{q.question}</legend>
    {q.options.map(option=><button key={option} aria-pressed={answers[i]===option}
      onClick={()=>setAnswers({...answers,[i]:option})}>{option}</button>)}
    {answers[i]!==undefined&&<p role="status">{answers[i]===q.answer?'Correct. ':'Try again. '}{q.why}</p>}
  </fieldset>)}</div>
}

function Ask({e,a}){
  const [text,setText]=useState('')
  const [query,setQuery]=useState('')
  const [response,setResponse]=useState('')
  function ask(value){
    if(!value.trim()||value.trim()===query)return
    setResponse('')
    setQuery(value.trim())
    setText('')
  }
  useEffect(()=>{
    if(!query)return
    const direct=directAnswer(query,e,a)
    if(direct!==null){setResponse(direct);return}
    return activeRequest(signal=>interpret(e,query,signal),result=>{
      const answers=concepts(e)
      setResponse(result&&Object.hasOwn(answers,result.concept)?
        'AI-matched explanation · '+answers[result.concept]:localConcept(query,e)||unknown)
    })
  },[e,query,a])
  return <section className="ask">
    <form onSubmit={event=>{event.preventDefault();ask(text)}}>
      <label htmlFor="query">Ask Orbit</label>
      <input id="query" maxLength={180} value={text} onChange={event=>setText(event.target.value)}
        placeholder={'Compare '+a.start+' and '+a.end}/>
      <button disabled={!text.trim()}>Ask ↗</button>
    </form>
    <div className="prompts">{prompts(e).map(q=><button key={q} onClick={()=>ask(q)}>{q}</button>)}</div>
    {query&&<div className="answer" aria-live="polite"><strong>{query}</strong><p>{response||'Checking this selection…'}</p></div>}
  </section>
}

export default function Learn({e,a,p}){
  const [tab,choose]=useState(0)
  const [answers,setAnswers]=useState({})
  const [story,setStory]=useState()
  useEffect(()=>activeRequest(signal=>interpret(e,undefined,signal),setStory),[e])
  return <section className="learn">
    <div className="tabs" role="tablist" aria-label="Explore the evidence">
      {['Story','Concept','Quiz'].map((name,i)=><button key={name} id={'tab'+i} role="tab"
        aria-selected={tab===i} aria-controls="lesson" onClick={()=>choose(i)}
        onKeyDown={event=>{
          if(!['ArrowLeft','ArrowRight'].includes(event.key))return
          const next=(i+(event.key==='ArrowRight'?1:2))%3
          choose(next)
          document.getElementById('tab'+next).focus()
        }}>{name}</button>)}
      <a href="#analysis">Back to chart ↑</a>
    </div>
    <div id="lesson" role="tabpanel" aria-labelledby={'tab'+tab}>
      {tab===0?<Story e={e} story={story}/>:tab===1?<Concept a={a} p={p} unit={e.source.unit}/>:
        <Quiz a={a} answers={answers} setAnswers={setAnswers}/>}
    </div>
    <Ask e={e} a={a}/>
  </section>
}