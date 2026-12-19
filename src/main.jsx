import React, {useEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Bar,CartesianGrid,Cell,ComposedChart,Line,ReferenceDot,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {Orbit,ArrowUpRight,UploadCloud,FileSpreadsheet} from 'lucide-react'
import Papa from 'papaparse'
import data from './data.json'
import {parseRows} from './math.js'
import {describe,focusText,format,confirmations,signed} from './insights.js'
import Globe, {OrbitalLens} from './Globe.jsx'
import Learn from './Learn.jsx'
import './style.css'

const tabs = [['space','Exoplanets'],['global','Global temperature'],['city','City weather'],['csv','Upload CSV']]
const locations = Object.fromEntries(Object.entries(data.cities).map(([name,entry])=>{
  const params = new URL(entry.url).searchParams
  return [name,[Number(params.get('latitude')),Number(params.get('longitude'))]]
}))
const sample = {...data.global,name:'NASA GISTEMP example',unit:'°C',sample:true}

function UploadData({load}) {
  const [unit,setUnit]=useState('units')
  const [error,setError]=useState('')
  const [file,setFile]=useState(null)
  const [dragging,setDragging]=useState(false)
  const picker=useRef(null)
  function choose(files) {
    setDragging(false)
    if (!files?.length) return
    const next=files[0]
    if (files.length!==1||next.size>2000000||!next.name.toLowerCase().endsWith('.csv')) {
      setFile(null)
      setError('Choose one CSV file up to 2 MB.')
      return
    }
    setFile(next)
    setError('')
  }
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
    <input ref={picker} className="file-input" aria-label="Annual CSV file" type="file" accept=".csv,text/csv" onChange={e=>{choose(e.target.files);e.target.value=''}} tabIndex={-1}/>
    <button type="button" className={'dropzone'+(dragging?' is-dragging':'')} onClick={()=>picker.current?.click()}
      onDragEnter={e=>{e.preventDefault();setDragging(true)}}
      onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';setDragging(true)}}
      onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))setDragging(false)}}
      onDrop={e=>{e.preventDefault();choose(e.dataTransfer.files)}}>
      {file?<FileSpreadsheet size={21} strokeWidth={1.6}/>:<UploadCloud size={21} strokeWidth={1.6}/>}
      <span><b>{file?file.name:'Drop a CSV here, or browse files'}</b><small>{file?'Ready to explore · '+(file.size/1024).toFixed(1)+' KB':'Year,Value · up to 2 MB'}</small></span>
    </button>
    <label className="upload-unit">Unit <select aria-label="Measurement unit" value={unit} onChange={e=>setUnit(e.target.value)}>
      {['units','°C','mm','%','km','ppm'].map(x=><option key={x}>{x}</option>)}
    </select></label>
    <button className="explore-file" disabled={!file}>Explore file</button>{error&&<p className="upload-error" role="alert">{error}</p>}
  </form>
}

function WarmingStripes({facts:a,points,select}) {
  const [hover,setHover]=useState(null)
  const max=Math.max(...points.map(p=>Math.abs(p.value-a.mean)),1e-12)
  const focused=points.find(p=>p.year===hover)
  function color(value) {
    const offset=(value-a.mean)/max
    const neutral=[221,227,222], endpoint=offset<0?[66,101,132]:[184,77,36]
    const t=Math.min(1,Math.abs(offset))
    return 'rgb('+neutral.map((v,i)=>Math.round(v+(endpoint[i]-v)*t)).join(',')+')'
  }
  return <div className="warming-stripes">
    <div className="stripe-caption">
      <span className="figure">Warming stripes</span>
      <span className="stripe-readout">{focused?focused.year+' · '+format(focused.value)+a.unit:'Cooler ↔ warmer vs. selected mean '+format(a.mean)+a.unit}</span>
    </div>
    <div className="stripe-bar" role="group" aria-label={'Annual values relative to the selected range mean '+format(a.mean)+a.unit} onMouseLeave={()=>setHover(null)}>
      {points.map(p=><button key={p.year} type="button" className="stripe" style={{backgroundColor:color(p.value)}}
        title={p.year+' · '+format(p.value)+a.unit} aria-label={p.year+': '+format(p.value)+a.unit}
        aria-pressed={p.year===a.focus.year} tabIndex={p.year===a.focus.year?0:-1}
        onMouseEnter={()=>setHover(p.year)} onFocus={()=>setHover(p.year)} onBlur={()=>setHover(null)}
        onClick={()=>select(p.year)} onKeyDown={e=>{
          if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
          e.preventDefault()
          const next=points[points.findIndex(v=>v.year===p.year)+(e.key==='ArrowLeft'?-1:1)]
          if(next){select(next.year);(e.key==='ArrowLeft'?e.currentTarget.previousElementSibling:e.currentTarget.nextElementSibling)?.focus()}
        }}/>)}
    </div>
  </div>
}

function Chart({facts:a,points,select}) {
  const space=a.kind==='space'
  const metric=space?'Confirmed discoveries':a.kind==='global'?'Global anomaly (°C)':a.kind==='city'?'Annual mean (°C)':'Value ('+a.unit.trim()+')'
  const [peak]=a.top[0]
  const highlights=[...new Set([a.spikes[0][0],...a.top.map(r=>r[0])])].map(y=>points.find(p=>p.year===y))
  const [animate,setAnimate]=useState(()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(()=>{
    const query=window.matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>{if(query.matches)setAnimate(false)}
    query.addEventListener('change',change)
    return ()=>query.removeEventListener('change',change)
  },[])
  const finish=()=>setAnimate(false)
  const click=state=>{
    const point=points.find(p=>p.year===Number(state?.activeLabel))
    if(point) select(point.year)
  }
  return <section className="analysis" aria-label="Analysis workspace">
    <div className="plot">
      <div className="lineup"><div><span className="figure">FIG. 01 / Annual series</span><h2>{metric}</h2></div><span className="legend"><i/>Linear trend</span></div>
      <div className="chips peaks" aria-label="Select a notable year">{highlights.map(p=><button key={p.year} aria-pressed={p.year===a.focus.year} onClick={()=>select(p.year)}>
        {p.year===peak?'Peak · ':p.year===a.spikes[0][0]?'Largest gap · ':''}{p.year} <b>{format(p.value)}{a.unit}</b>
      </button>)}</div>
      {(a.kind==='global'||a.kind==='city')&&<WarmingStripes facts={a} points={points} select={select}/>}
      <div className="chart" aria-label={metric+' from '+a.start+' to '+a.end}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={points} onClick={click} margin={{top:10,right:18,left:0,bottom:4}}>
            <CartesianGrid vertical={false} stroke="#DDE3DE"/>
            <XAxis dataKey="year" type={space?'category':'number'} domain={['dataMin','dataMax']} allowDecimals={false} axisLine={false} tickLine={false} minTickGap={17} tickMargin={9} interval="preserveStartEnd"/>
            <YAxis width={56} domain={space?[0,'auto']:['auto','auto']} tickFormatter={format} axisLine={false} tickLine={false}/>
            <Tooltip formatter={v=>format(v)+a.unit} contentStyle={{borderRadius:6,border:'1px solid #DDE3DE',background:'#FFFFFF'}} cursor={{fill:'#DDE3DE',opacity:.45}} isAnimationActive={false}/>
            {space?<Bar dataKey="value" name="Discoveries" maxBarSize={46} radius={[2,2,0,0]} isAnimationActive={animate} animationBegin={0} animationDuration={650} animationEasing="ease-out" onAnimationEnd={finish}>
              {points.map(p=><Cell key={p.year} fill={a.focus.year===p.year?'var(--accent)':'#A5B1AB'}/>)}
            </Bar>:<Line type="linear" dataKey="value" name="Observed" className={a.kind==='csv'?'csv-series':undefined} stroke="#52615A" strokeWidth={2} dot={points.length<35?{r:2,fill:'#52615A',stroke:'none'}:false} activeDot={{r:5,fill:'var(--accent)',stroke:'#FFFFFF'}} isAnimationActive={animate&&a.kind!=='csv'} animationBegin={0} animationDuration={650} animationEasing="ease-out" onAnimationEnd={finish}/>}
            <Line dataKey="fit" name="Fitted" stroke="#17211E" strokeDasharray="5 5" strokeWidth={1.5} dot={false} isAnimationActive={false}/>
            {!space&&<ReferenceDot x={a.focus.year} y={a.focus.value} r={5} fill="var(--accent)" stroke="white" strokeWidth={2}/>}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
    <aside className="observation" aria-live="polite">
      <span className="figure">Selected observation / {a.focus.year}</span>
      <h2 className="observation-value">{format(a.focus.value)}<span>{a.unit}</span></h2>
      <p>{focusText(a)} {space&&confirmations[a.focus.year]&&<a href={confirmations[a.focus.year].url}>NASA announcement ↗</a>}</p>
      <details><summary>Statistics &amp; biggest deviations</summary><p>Mean {format(a.mean)}{a.unit} · Annual slope {signed(a.slope)}{a.unit} · Endpoint change {signed(a.delta)}{a.unit}</p>
      <p>Largest gaps from the fitted line · {a.spikes.map(([year,gap])=>year+' ('+signed(gap)+a.unit+')').join(', ')}</p></details>
    </aside>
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
      <div className="brand"><Orbit size={27} strokeWidth={1.6}/>orbit<span>Climate &amp; space data explorer</span></div>
      <span className="header-note figure">In your lifetime</span>
    </div></header>
    <main className="wrap">
      <div className="toolbar">
        <nav aria-label="Dataset">{tabs.map(([id,text])=><button key={id} aria-pressed={id===kind} onClick={()=>switchTo(id)}>{text}</button>)}</nav>
        <div className="controls">
          <label>{csv?'From year':'Born in'} <select value={start} onChange={e=>{setStart(+e.target.value);focus(null)}}>
            {rows.slice(0,-2).map(([y])=><option key={y}>{y}</option>)}
          </select></label>
          {local&&<label>City <select aria-label="Select city" value={city} onChange={e=>{setCity(e.target.value);focus(null)}}>{Object.keys(locations).map(x=><option key={x}>{x}</option>)}</select></label>}
          <span className="snapshot figure">{source.url?(fresh?'Live archive':'Snapshot'):'Local file'}{source.url&&' · '+(fresh?live.date:data.accessed)}</span>
        </div>
      </div>
      {csv&&<UploadData load={v=>{setFile(v);setStart(v.rows[0][0]);focus(null)}}/>}
      <section className="discovery">
        <div className="discovery-heading">
          <div className="figure">{start} – {a.end} / {space?'NASA Exoplanet Archive':global?'NASA GISTEMP v4':local?city+' · Open-Meteo':file.sample?'NASA GISTEMP example':'Uploaded annual series'}</div>
          <h1><span className="discovery-number">{space?format(a.total):signed(a.delta)+unit}</span><span className="discovery-title">{space?'new worlds in your lifetime.':global?'Global anomaly change':local?'Change in '+city:'Change in your series'}</span></h1>
        </div>
        <div className="discovery-context">
          <div>
            <p>{space?'Every one of them lies beyond our solar system. Explore confirmed discoveries from '+start+' through '+a.end+', including your birth year.':global?'Compare two annual global temperatures against NASA’s 1951–1980 baseline. The dotted line shows the trend across every selected year.':local?'Annual mean air temperatures near '+city+' went from '+format(a.first)+'°C to '+format(a.last)+'°C. Each point averages every day of the year.':file.sample?'Explore NASA’s example or load your own annual measurements.':file.name+' · '+a.n+' observations. Missing years are skipped.'}</p>
            <div className="source">{source.url?<a href={source.url} target="_blank" rel="noreferrer">{label} <ArrowUpRight size={13}/></a>:<span>User-provided data</span>}</div>
          </div>
          {space?<OrbitalLens year={a.focus.year}/>:local||global?<Globe location={local?locations[city]:null}/>:null}
        </div>
      </section>
      <Chart key={"chart:"+kind+":"+(local?city:"")} facts={a} points={points} select={focus}/>
      <Learn key={"learn:"+kind+":"+(local?city:"")} facts={a} points={points}/>
      <footer>{space?'NASA Exoplanet Archive · Planetary Systems, one default record per planet, grouped by discovery year. The archive returns zero records for 1993.':local?<span>Grid centre {source.grid.join(', ')} · <a href="https://doi.org/10.24381/cds.adbb2d47">ECMWF ERA5 via Open-Meteo ↗</a></span>:global||file.sample?<a href="https://doi.org/10.1029/2023JD040179">NASA GISS annual J–D anomalies · Lenssen et al. (2024) ↗</a>:'Source · '+file.name}</footer>
    </main>
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)