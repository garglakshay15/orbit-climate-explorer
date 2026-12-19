import React,{useState,useEffect,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {ResponsiveContainer,ComposedChart,Bar,Area,Line,XAxis,YAxis,CartesianGrid,Tooltip,ReferenceLine} from 'recharts'
import {Orbit,Globe2,CloudSun,Upload,ArrowUpRight,BookOpen,GraduationCap,Lightbulb} from 'lucide-react'
import Papa from 'papaparse'
import data from './data.json'
import {analyse,parseRows,quiz} from './math.js'
import '@fontsource-variable/manrope'
import './style.css'

const tabs=[['space','Exoplanets',Orbit],['global','Global temperature',Globe2],['city','City weather',CloudSun],['csv','Your CSV',Upload]]
const modes=[[BookOpen,'Story mode'],[GraduationCap,'Class 11 concept'],[Lightbulb,'Quick quiz']]
const fmt=x=>Math.abs(x)>0&&Math.abs(x)<0.001?x.toExponential(2):x.toLocaleString('en-US',{maximumFractionDigits:3})
const signed=x=>Math.abs(x)<1e-10?'0':(x>0?'+':'')+fmt(x)
const lessons=new Map()
function useLesson(a){
 const [result,set]=useState(null),key=JSON.stringify(a)
 useEffect(()=>{
  if(lessons.has(key)){set({key,data:lessons.get(key)});return}
  const controller=new AbortController()
  const timer=setTimeout(async()=>{
   try{
    const r=await fetch('/api/explain',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:key})
    if(!r.ok)return
    const item=await r.json()
    if(item.mode==='groq'){
     if(lessons.size>=100)lessons.delete(lessons.keys().next().value)
     lessons.set(key,item)
     set({key,data:item})
    }
   }catch{}
  },350)
  return ()=>{clearTimeout(timer);controller.abort()}
 },[key])
 return result?.key===key?result.data:lessons.get(key)
}
function Questions({a,ai}){
 const [answers,set]=useState({})
 const list=quiz(a)
 return <div>{list.map(({question,options,answer,why},i)=><fieldset key={i}>
 <legend>{i+1}. {question}</legend>
 {options.map(o=><button key={o} className={answers[i]===o?'chosen':''} onClick={()=>set({...answers,[i]:o})}>{o}</button>)}
 <p>{answers[i]===undefined?ai?.hints[i]:answers[i]===answer?'Correct! '+why:'Try again. '+why}</p></fieldset>)}
 <b>Score {list.filter((q,i)=>answers[i]===q.answer).length} / 3</b></div>
}
function UploadPanel({onLoad}){
 const [error,set]=useState(''),[unit,change]=useState('units')
 return <section className="upload">
 <h2>Explore your annual data</h2><p>Use two columns, Year and Value. Include at least three unique years. Maximum 2 MB. Only numerical summaries go to the lesson service.</p>
 <label>Unit <select value={unit} onChange={e=>change(e.target.value)}>{['units','°C','mm','%','km','ppm'].map(x=><option key={x}>{x}</option>)}</select></label>
 <input type="file" aria-label="Select annual CSV" accept=".csv,text/csv" onChange={async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{
 if(file.size>2000000||!file.name.toLowerCase().endsWith('.csv'))throw Error('Choose a CSV under 2 MB.')
 const p=Papa.parse(await file.text(),{delimiter:',',skipEmptyLines:'greedy'})
 if(p.errors.length)throw Error('Check commas and quotation marks.')
 const rows=parseRows(p.data)
 set('');onLoad({rows,name:file.name,unit})
 }catch(err){set(err.message)}
 }}/>
 <a download="NASA-annual.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent('Year,Value\n'+data.global.rows.join('\n'))}>Download NASA example (°C)</a>
 <p role="alert">{error}</p></section>
}
function App(){
 const [kind,choose]=useState('space'),[city,pick]=useState('Delhi'),[live,update]=useState(null),[start,select]=useState(2010),[csv,upload]=useState(null)
 useEffect(()=>{
 if(kind!=='city')return
 const abort=new AbortController()
 const timeout=setTimeout(()=>abort.abort(),5500)
 fetch('/api/weather?city='+city,{signal:abort.signal}).then(r=>r.json()).then(d=>{
 if(!abort.signal.aborted&&d.fresh&&d.rows?.length===16&&d.rows.every(([x,y],i)=>x===2010+i&&Number.isFinite(y)))update({...d,city})
 }).catch(()=>{}).finally(()=>clearTimeout(timeout))
 return ()=>{abort.abort();clearTimeout(timeout)}
 },[city,kind])
 const fresh=kind==='city'&&live?.city===city
 const source=kind==='csv'?csv:kind==='city'?data.cities[city]:data[kind]
 const rows=fresh?live.rows:source?.rows
 return <><header><div className="wrap flex items-center justify-between"><div className="brand"><Orbit size={29}/>orbit</div><span className="eyebrow">Earth & space lab</span></div></header>
 <main className="wrap"><div className="intro"><h1>In your lifetime<span>.</span></h1><p>Pick a starting year. See what changed on Earth and beyond.</p></div>
 <nav>{tabs.map(([id,label,Icon])=><button key={id} aria-pressed={kind===id} onClick={()=>{choose(id);select(id==='csv'&&csv?csv.rows[0][0]:2010);pick('Delhi');update(null)}}><Icon size={18}/>{label}</button>)}</nav>
 {kind==='csv'&&<UploadPanel onLoad={v=>{upload(v);select(v.rows[0][0])}}/>}
 {rows&&<Explore key={kind+city+start} {...{rows,kind,city,pick,source,start,select,fresh,date:fresh?live.date:data.accessed}}/>}
 </main></>
}
function Explore({rows,kind,city,pick,source,start,select,fresh,date}){
 const [mode,setMode]=useState(0)
 const subset=useMemo(()=>rows.filter(r=>r[0]>=start),[rows,start])
 const a=analyse(subset,kind),ai=useLesson(a)
 const space=kind==='space',global=kind==='global',local=kind==='city',csv=kind==='csv'
 const unit=space?' planets':csv?' '+source.unit:'°C'
 const title=space?'How many new worlds have we discovered?':global?'How has Earth’s temperature changed?':local?'How has '+city+' changed?':'What changed in your data?'
 const metric=space?'confirmed exoplanets discovered':global?'change in global temperature anomaly':local?'change in annual mean air temperature':'change in the measured value'
 const middle=subset.reduce((s,r)=>s+r[0],0)/a.n
 const points=subset.map(([year,value])=>({year,value,fit:a.mean+a.slope*(year-middle)}))
 const lead=space?'Imagine adding a pin to a star map for every planet discovered beyond our solar system. From '+start+' through '+a.end+', you would need '+fmt(a.total)+' pins. The busiest year was '+a.top[0][0]+', with '+fmt(a.top[0][1])+' discoveries.':
 global?'Imagine a thermometer with zero set to Earth’s average for 1951–1980. In '+start+' it read '+signed(a.first)+'°C relative to that mark. In '+a.end+' it read '+signed(a.last)+'°C.':
 local?'Picture a weather diary for '+city+'. Average every daily temperature in '+start+' and you get '+fmt(a.first)+'°C. Repeat for '+a.end+' and you get '+fmt(a.last)+'°C.':
 'Follow the first point from '+fmt(a.first)+unit+' in '+start+' to '+fmt(a.last)+unit+' in '+a.end+'. Look for the biggest detour along the way.'
 const caution=space?'Discovery year tells us when we found a planet, not when it formed.':global?'An anomaly is a difference from a baseline. It is not an absolute temperature.':local?'ERA5 estimates conditions across a grid cell. A short local trend cannot establish a global climate cause.':'Missing years are skipped. The fitted line uses actual calendar years.'
 const label=space?'NASA Exoplanet Archive · PS':global?'NASA GISS · GISTEMP v4':local?'Open-Meteo · ECMWF ERA5':source.name
 return <><article><div className="flex flex-wrap items-center justify-between gap-3"><span className="eyebrow status">{csv?'User data':fresh?'Live archive':local?'Saved snapshot':'NASA snapshot'} {!csv&&' · '+date}</span>
 <div className="flex gap-3 flex-wrap">{local&&<select aria-label="City" value={city} onChange={e=>pick(e.target.value)}>{Object.keys(data.cities).map(c=><option key={c}>{c}</option>)}</select>}
 <label>{csv?'From':'Born in'} <select value={start} onChange={e=>select(+e.target.value)}>{rows.slice(0,-2).map(([y])=><option key={y}>{y}</option>)}</select></label></div></div>
 <h2>{title}</h2>
 <div className="hero"><strong>{space?fmt(a.total):signed(a.delta)+unit}</strong><p>{metric}<br/>{start} to {a.end} inclusive</p></div>
 <div className="chart"><ResponsiveContainer width="100%" height="100%" minWidth={0}>
 <ComposedChart data={points} margin={{top:10,right:19,left:0,bottom:4}}>
 <defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#435de6" stopOpacity=".24"/><stop offset="100%" stopColor="#435de6" stopOpacity=".01"/></linearGradient></defs>
 <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="#dce2ee"/>
 <XAxis dataKey="year" type={csv?'number':'category'} domain={['dataMin','dataMax']} allowDecimals={false} tickLine={false} axisLine={false} minTickGap={24} interval="preserveStartEnd"/>
 <YAxis width={55} tickLine={false} axisLine={false} domain={space?[0,'auto']:['auto','auto']} tickFormatter={fmt}/>
 <Tooltip formatter={v=>fmt(v)+unit} contentStyle={{borderRadius:12}}/>
 {global&&<ReferenceLine y={0} stroke="#8c99ab"/>}
 {space?<Bar name="Discoveries" dataKey="value" fill="#455ad9" radius={[5,5,0,0]} maxBarSize={44} isAnimationActive={false}/>:<Area name={global?'Anomaly':local?'Air temperature':'Value'} dataKey="value" stroke="#425ae1" fill="url(#wash)" strokeWidth={3} dot={a.n<35} isAnimationActive={false}/>}
 <Line dataKey="fit" name="Linear fit" stroke="#dd632d" strokeDasharray="6 5" strokeWidth={2} dot={false} isAnimationActive={false}/>
 </ComposedChart></ResponsiveContainer></div>
 <div className="legend"><i/>{space?'Planets per year':global?'Anomaly (°C)':local?'Annual mean (°C)':'Value ('+source.unit+')'} <em/>Linear fit</div>
 <div className="stats">{[['Annual average',fmt(a.mean)+unit],['Trend per year',signed(a.slope)+unit],['Peak · '+a.top[0][0],fmt(a.top[0][1])+unit]].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
 <details><summary>Top years & unusual observations</summary>
 <p>Highest values · {a.top.map(([x,y])=>x+' ('+fmt(y)+unit+')').join(', ')}</p>
 <p>Largest deviations from the fitted line · {a.spikes.map(([x,y])=>x+' ('+signed(y)+unit+')').join(', ')}</p></details>
 <div className="source">Source · {csv?label:<a href={source.url} target="_blank" rel="noreferrer">{label} <ArrowUpRight size={14}/></a>}
 {global&&<> · J-D, 1951–1980 baseline · <a href="https://doi.org/10.1029/2023JD040179">Lenssen et al. (2024)</a></>}
 {local&&<> · Grid {source.grid.join(', ')} · <a href="https://doi.org/10.24381/cds.adbb2d47">ERA5 dataset</a></>}
 {space&&<> · One default record per confirmed planet, grouped by discovery year. No records in 1993.</>}</div></article>
 <aside><nav>{modes.map(([Icon,name],i)=><button key={name} aria-pressed={mode===i} onClick={()=>setMode(i)}><Icon size={17}/>{name}</button>)}</nav>
 <div className="lesson">{mode===2?<Questions key={JSON.stringify(a)} a={a} ai={ai}/>:<>
 <h2>{mode===0?'The story behind the chart':'What does the slope mean?'}</h2>
 <p>{mode===0?lead:'The least-squares line uses all '+a.n+' observations. Its slope is '+signed(a.slope)+unit+' per year. The endpoint change of '+signed(a.delta)+unit+' compares only '+start+' and '+a.end+'.'}</p>
 <p>{mode===0?ai?.story:ai?.concept}</p><p className="note">{caution}</p></>}
 <small>{ai?'Groq-assisted lesson · Calculations verified locally':'Local lesson · Calculated from the chart'}</small></div></aside></>
}
createRoot(document.getElementById('root')).render(<App/>)
