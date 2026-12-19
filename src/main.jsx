import React, {useEffect,useMemo,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Area,Bar,CartesianGrid,Cell,ComposedChart,Line,ReferenceDot,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {Orbit,Globe2,CloudSun,Upload,CalendarDays,ArrowUpRight,ScanLine} from 'lucide-react'
import Papa from 'papaparse'
import data from './data.json'
import {parseRows} from './math.js'
import {describe,focusText,format,confirmations,signed} from './insights.js'
import Globe from './Globe.jsx'
import Learn from './Learn.jsx'
import '@fontsource-variable/manrope'
import './style.css'

const tabs = [['space','Exoplanets',Orbit],['global','Global temperature',Globe2],['city','City weather',CloudSun],['csv','Upload CSV',Upload]]
const locations = Object.fromEntries(Object.entries(data.cities).map(([name,entry])=>{
  const params = new URL(entry.url).searchParams
  return [name,[Number(params.get('latitude')),Number(params.get('longitude'))]]
}))
const sample = {...data.global,name:'NASA GISTEMP example',unit:'°C',sample:true}

function UploadData({load}) {
  const [unit,setUnit]=useState('units')
  const [error,setError]=useState('')
  const [file,setFile]=useState(null)
  async function submit(e) {
    e.preventDefault()
    try {
      if (!file||file.size>2000000||!file.name.toLowerCase().endsWith('.csv')) throw Error('Choose a CSV file up to 2 MB.')
      const result=Papa.parse(await file.text(),{delimiter:',',skipEmptyLines:'greedy'})
      if(result.errors.length) throw Error('Check quotation marks and commas.')
      load({name:file.name,unit,rows:parseRows(result.data)})
      setError('')
    } catch(err) { setError(err.message) }
  }
  return <form className="upload" onSubmit={submit}>
    <p>Use Year,Value with at least three unique years. Only numeric summaries, your chosen unit and questions go to the lesson service. <a download="NASA-annual.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent('Year,Value\n'+data.global.rows.join('\n'))}>Example CSV ↓</a></p>
    <input aria-label="Annual CSV file" type="file" accept=".csv,text/csv" onChange={e=>setFile(e.target.files[0])}/>
    <select aria-label="Measurement unit" value={unit} onChange={e=>setUnit(e.target.value)}>
      {['units','°C','mm','%','km','ppm'].map(x=><option key={x}>{x}</option>)}
    </select>
    <button>Explore file</button>{error&&<p role="alert">{error}</p>}
  </form>
}

function Chart({facts:a,points,select}) {
  const space=a.kind==='space'
  const metric=space?'Confirmed discoveries':a.kind==='global'?'Global anomaly (°C)':a.kind==='city'?'Annual mean (°C)':'Value ('+a.unit.trim()+')'
  const [peak]=a.top[0]
  const highlights=[...new Set([a.spikes[0][0],...a.top.map(r=>r[0])])].map(y=>points.find(p=>p.year===y))
  const click=state=>{
    const point=points.find(p=>p.year===Number(state?.activeLabel))
    if(point) select(point.year)
  }
  return <section className="panel">
    <div className="lineup"><h2>{metric}</h2><span className="legend"><i/>Linear trend</span></div>
    <div className="chips peaks">{highlights.map(p=><button key={p.year} aria-pressed={p.year===a.focus.year} onClick={()=>select(p.year)}>
      {p.year===peak?'Peak · ':p.year===a.spikes[0][0]?'Largest gap · ':''}{p.year} <b>{format(p.value)}{a.unit}</b>
    </button>)}</div>
    <div className="chart" aria-label={metric+' from '+a.start+' to '+a.end}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={points} onClick={click} margin={{top:12,right:18,left:0,bottom:0}}>
          <defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".21"/><stop offset="100%" stopColor="var(--accent)" stopOpacity="0"/></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="#e5e8f2" strokeDasharray="3 4"/>
          <XAxis dataKey="year" type={space?'category':'number'} domain={['dataMin','dataMax']} allowDecimals={false} axisLine={false} tickLine={false} minTickGap={17} tickMargin={9} interval="preserveStartEnd"/>
          <YAxis width={56} domain={space?[0,'auto']:['auto','auto']} tickFormatter={format} axisLine={false} tickLine={false}/>
          <Tooltip formatter={v=>format(v)+a.unit} contentStyle={{borderRadius:12}} cursor={{fill:'#e9eaff',opacity:.5}}/>
          {space?<Bar dataKey="value" name="Discoveries" maxBarSize={46} radius={[6,6,0,0]} isAnimationActive={false}>
            {points.map(p=><Cell key={p.year} fill={a.focus.year===p.year?'#4935e8':'#aba9fa'}/>)}
          </Bar>:<Area dataKey="value" name="Observed" fill="url(#fade)" stroke="var(--accent)" strokeWidth={2.7} dot={points.length<35} isAnimationActive={false}/>}
          <Line dataKey="fit" name="Fitted" stroke="#192646" strokeDasharray="5 5" strokeWidth={2} dot={false} isAnimationActive={false}/>
          {!space&&<ReferenceDot x={a.focus.year} y={a.focus.value} r={7} fill="var(--accent)" stroke="white" strokeWidth={2}/>}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
    <div className="focus" aria-live="polite"><ScanLine size={21}/><p>{focusText(a)} {space&&confirmations[a.focus.year]&&<a href={confirmations[a.focus.year].url}>NASA announcement ↗</a>}</p></div>
    <details><summary>Statistics and biggest deviations</summary><p>Mean {format(a.mean)}{a.unit} · Annual slope {signed(a.slope)}{a.unit} · Endpoint change {signed(a.delta)}{a.unit}</p>
    <p>Largest gaps from the fitted line · {a.spikes.map(([year,gap])=>year+' ('+signed(gap)+a.unit+')').join(', ')}</p></details>
  </section>
}

function App(){
  const [kind,setKind]=useState('space')
  const [city,setCity]=useState('Delhi')
  const [start,setStart]=useState(2010)
  const [live,setLive]=useState(null)
  const [file,setFile]=useState(sample)
  const [selected,focus]=useState(null)
  const space=kind==='space',global=kind==='global',local=kind==='city',csv=kind==='csv'
  const source=csv?file:local?data.cities[city]:data[kind]
  const fresh=local&&live?.city===city
  const rows=fresh?live.rows:source.rows
  const unit=csv?' '+file.unit:space?' planets':'°C'
  const {facts:a,points}=useMemo(()=>describe(rows.filter(r=>r[0]>=start),kind,selected,city,unit),[rows,start,kind,selected,city,unit])
  useEffect(()=>{
    if(!local) return
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),6000)
    fetch('/api/weather?city='+city,{signal:controller.signal}).then(r=>r.json()).then(d=>{
      if(!controller.signal.aborted&&d.fresh&&d.rows?.length===16&&d.rows.every(([y,v],i)=>y===2010+i&&Number.isFinite(v)))setLive({...d,city})
    }).catch(()=>{}).finally(()=>clearTimeout(timeout))
    return ()=>{controller.abort();clearTimeout(timeout)}
  },[local,city])
  function switchTo(id){
    setKind(id)
    setStart(id==='csv'&&!file.sample?file.rows[0][0]:2010)
    focus(null)
  }
  const label=space?'NASA Exoplanet Archive':global||file.sample&&csv?'NASA GISS · GISTEMP v4':local?'Open-Meteo · ERA5':file.name
  return <div className={'app '+kind}>
    <header><div className="wrap">
      <div className="brand"><Orbit size={35} strokeWidth={2.4}/>orbit</div>
      <nav>{tabs.map(([id,text,Icon])=><button key={id} aria-pressed={id===kind} onClick={()=>switchTo(id)}><Icon size={17}/>{text}</button>)}</nav>
    </div></header>
    <main className="wrap">
      {csv&&<UploadData load={v=>{setFile(v);setStart(v.rows[0][0]);focus(null)}}/>}
      <section className="hero">
        <div className="copy">
          <div className="controls">
            <label><CalendarDays size={16}/>{csv?'From':'Born in'} <select value={start} onChange={e=>{setStart(+e.target.value);focus(null)}}>
              {rows.slice(0,-2).map(([y])=><option key={y}>{y}</option>)}
            </select></label>
            {local&&<select aria-label="Select city" value={city} onChange={e=>{setCity(e.target.value);focus(null)}}>{Object.keys(locations).map(x=><option key={x}>{x}</option>)}</select>}
            <span>{start} – {a.end}</span>
          </div>
          <h1>{space?<><em>{format(a.total)}</em> new worlds<br/>in your lifetime.</>:<><em>{signed(a.delta)}{unit}</em><br/>{global?'Global anomaly change':local?'Change in '+city:'Change in your series'}</>}</h1>
          <p>{space?'Every one of them lies beyond our solar system. Explore confirmed discoveries from '+start+' through '+a.end+', including your birth year.':global?'Compare two annual global temperatures against NASA’s 1951–1980 baseline. The dotted line shows the trend across every selected year.':local?'Annual mean air temperatures near '+city+' went from '+format(a.first)+'°C to '+format(a.last)+'°C. Each point averages every day of the year.':file.sample?'Explore NASA’s example or load your own annual measurements.':file.name+' · '+a.n+' observations. Missing years are skipped.'}</p>
          <div className="source">{source.url?<a href={source.url} target="_blank" rel="noreferrer">{label} <ArrowUpRight size={14}/></a>:<span>User-provided data</span>}
          {source.url&&<span>{fresh?'Live archive':'Snapshot'} · {fresh?live.date:data.accessed}</span>}</div>
        </div>
        {!csv&&<Globe key={kind} kind={kind} location={local?locations[city]:null}/>}
      </section>
      <Chart facts={a} points={points} select={focus}/>
      <Learn key={kind+":"+(local?city:"")} facts={a} points={points}/>
      <footer>{space?'NASA Exoplanet Archive · Planetary Systems, one default record per planet, grouped by discovery year. The archive returns zero records for 1993.':local?<span>Grid centre {source.grid.join(', ')} · <a href="https://doi.org/10.24381/cds.adbb2d47">ECMWF ERA5 via Open-Meteo ↗</a></span>:global||file.sample?<a href="https://doi.org/10.1029/2023JD040179">NASA GISS annual J–D anomalies · Lenssen et al. (2024) ↗</a>:'Source · '+file.name}</footer>
    </main>
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)