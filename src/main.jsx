import React,{useState,useMemo,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Bar,CartesianGrid,Cell,ComposedChart,Line,ReferenceDot,ReferenceLine,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import Papa from 'papaparse'
import data from './data.json'
import {analyse,closestStart} from './math.js'
import {metadata,packet,datasets,units,format,quantity,signed,observation} from './insights.js'
import {activeRequest} from './request.js'
import Globe from './Globe.jsx'
import Learn from './Learn.jsx'
import '@fontsource-variable/manrope/latin.css'
import '@fontsource-variable/source-serif-4/latin.css'
import './style.css'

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
      if(!units.includes(unit))throw Error('Select a unit.')
      load({name:file.name,unit,rows:parseRows(result.data),date:new Date().toISOString().slice(0,10),id:crypto.randomUUID()})
      setError('')
    } catch(err) { setError(err.message) }
  }
  return <form className="upload" onSubmit={submit}>
    <p>Use Year,Value with at least three unique years. Your file stays in the browser. Orbit sends summaries, units and conceptual questions to the lesson service. <a download="NASA-annual.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent('Year,Value\n'+data.global.rows.join('\n'))}>Example CSV ↓</a></p>
    <input aria-label="Annual CSV file" type="file" accept=".csv,text/csv" onChange={e=>setFile(e.target.files[0])}/>
    <select aria-label="Measurement unit" value={unit} onChange={e=>setUnit(e.target.value)}>
      {units.map(x=><option key={x}>{x}</option>)}
    </select>
    <button>Explore file</button>{error&&<p role="alert">{error}</p>}
  </form>
}


function Discovery({a,meta,city}){
  const space=a.kind==='space'
  const headline={space:'confirmed worlds discovered',global:'change in global temperature anomaly',
    city:'change in annual mean air temperature near '+city,csv:'change between recorded endpoints'}
  const caption={
    space:'In '+a.peakYear+', astronomers recorded '+format(a.peak)+' discoveries'+(a.share===null?'.':', '+a.share.toFixed(1)+'% of the selected total.'),
    global:'Annual land and ocean anomalies measured against NASA’s 1951–1980 global average.',
    city:'Annual averages of ERA5 daily air temperature estimates, two metres above ground.',
    csv:'Across '+a.n+' observations, values range from '+quantity(a.min,meta.unit)+' to '+quantity(a.peak,meta.unit)+'.'
  }
  return <section className="discovery">
    <div>
      <h1><strong>{space?format(a.total):signed(a.delta)+' '+meta.unit}</strong>{headline[a.kind]}</h1>
      <p>{caption[a.kind]}</p>
      <a href={meta.url||'#source'}>{meta.name} {meta.url?'↗':'↓'}</a>
    </div>
    {a.kind==='city'?<Globe location={locations[city]} city={city}/>:<dl className="bookends">
      {[[a.start,a.first],[a.end,a.last]].map(([year,value])=><div key={year}>
        <dt>{year}{space?' discoveries':a.kind==='global'?' anomaly':' value'}</dt><dd>{quantity(value,meta.unit)}</dd>
      </div>)}
    </dl>}
  </section>
}

function Chart({a,p,select,unit,fit,setFit}){
  const space=a.kind==='space'
  const metric={space:'Annual discoveries',global:'Annual anomaly · 1951–1980 baseline',city:'Annual mean air temperature',csv:'Recorded values'}[a.kind]
  const info=observation(a,p,unit)
  function click(state){
    const match=a.points.find(pt=>pt.year===Number(state?.activeLabel))
    if(match)select(match.year)
  }
  return <section className="analysis" id="analysis">
    <div className="plot">
      <div className="line">
        <h2>{metric}{space?'':' ('+unit+')'}</h2>
        <select aria-label="Chart layers" value={fit?'both':'observed'} onChange={event=>setFit(event.target.value==='both')}>
          <option value="observed">Observed</option><option value="both">Observed + fitted trend</option>
        </select>
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={a.points} onClick={click} margin={{top:12,right:20,bottom:6,left:0}}>
            <CartesianGrid vertical={false} stroke="#dde3de"/>
            <XAxis dataKey="year" type={space?'category':'number'} domain={['dataMin','dataMax']} allowDecimals={false}
              ticks={space?undefined:a.years.filter((_,i)=>i%Math.ceil(a.n/7)===0||i===a.n-1)}
              axisLine={false} tickLine={false} minTickGap={18} interval="preserveStartEnd" tickMargin={7}/>
            <YAxis width={65} domain={space?[0,'auto']:['auto','auto']} tickFormatter={format} axisLine={false} tickLine={false}/>
            <Tooltip cursor={{fill:'#e6ebe7',stroke:'#9aa89e'}} formatter={v=>quantity(v,unit)} isAnimationActive={false}/>
            {a.min<0&&a.peak>0&&<ReferenceLine y={0} stroke="#728278"/>}
            {space?<Bar dataKey="value" name="Discovered" maxBarSize={42} radius={[2,2,0,0]} isAnimationActive={false}>
              {a.points.map(pt=><Cell key={pt.year} fill={p.year===pt.year?'var(--accent)':'#a9bbc8'}/>)}
            </Bar>:<Line dataKey="value" name="Observed" stroke="var(--accent)" strokeWidth={2.2} dot={a.n<40?{r:2.5}:false} isAnimationActive={false}/>}
            {fit&&<Line dataKey="fit" name="Descriptive fit" stroke="#53625d" strokeDasharray="5 4" dot={false} isAnimationActive={false}/>}
            {(!space||p.value===0)&&<ReferenceDot x={p.year} y={p.value} r={6} fill="var(--accent)" stroke="white" strokeWidth={2}/>}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="annotations">
        {a.flat?<span>All {a.n} readings equal</span>:<button onClick={()=>select(a.peakYear)}>{a.peakCount>1?'First tied maximum':'Highest'} · {a.peakYear}</button>}
        {a.gap?<button onClick={()=>select(a.gap.year)}>Largest gap from fit · {a.gap.year}</button>:<span>All points follow the line</span>}
        {fit&&<span>Dashed line · descriptive fit</span>}
      </div>
    </div>
    <aside aria-label="Selected observation">
      <div className="line"><label htmlFor="observed">Observation</label>
        <select id="observed" value={p.year} onChange={event=>select(+event.target.value)}>
          {a.years.map(year=><option key={year}>{year}</option>)}
        </select>
      </div>
      <div aria-live="polite">
        <h2>{quantity(p.value,unit)}</h2>
        <p>{info.compare}</p>
        {info.history?<p>{info.history.text} <a href={info.history.url}>NASA ↗</a></p>:
          <p>{a.kind==='global'?'The reference zero is the global average for 1951–1980.':a.kind==='city'?'This value averages all daily estimates for the selected year.':space?'The year identifies when these worlds entered the discovery record.':'The source file supplies a value for this year. Its cause is unknown.'}</p>}
        {fit&&<small>Fit {quantity(p.fit,unit)} · Residual {quantity(p.residual,unit)}</small>}
      </div>
    </aside>
  </section>
}

function Method({meta}){
  return <details id="source"><summary>Source and methodology · {meta.name}</summary>
    <p>{meta.version} · {meta.date} · {meta.unit}</p>
    <p>{meta.definition} {meta.method}</p>
    <p>{meta.limit}</p>
    {meta.url&&<a href={meta.url}>{meta.url}</a>}
    {meta.paper&&<p><a href={meta.paper}>Scientific reference ↗</a></p>}
  </details>
}

function App(){
  const [kind,setKind]=useState('space')
  const [city,setCity]=useState('Delhi')
  const [from,setFrom]=useState(2010)
  const [file,setFile]=useState(sample)
  const [selected,select]=useState(null)
  const [fit,setFit]=useState(false)
  const [weather,setWeather]=useState(null)
  const [notice,announce]=useState('')
  const local=kind==='city'
  const base=local?data.cities[city]:kind==='csv'?file:data[kind]
  const live=local&&weather?.city===city?weather:null
  const source=useMemo(()=>live?.fresh?{...base,...live}:base,[base,live])
  const meta=useMemo(()=>metadata(kind,city,source),[kind,city,source])
  const a=useMemo(()=>analyse(source.rows.filter(([year])=>year>=from),kind),[source,from,kind])
  const p=a.points.find(pt=>pt.year===selected)||a.points.find(pt=>pt.year===a.peakYear)
  const e=useMemo(()=>packet(a,meta,city,source.id||((source.fresh?'live:':'saved:')+meta.date+':'+(source.sample?'example':'original'))),[a,meta,city,source])
  useEffect(()=>{
    if(!local)return
    return activeRequest(async signal=>{
      const response=await fetch('/api/weather?city='+city,{signal:AbortSignal.any([signal,AbortSignal.timeout(5500)])})
      const record=await response.json()
      if(!response.ok||!record.fresh||record.rows.length!==base.rows.length||
        !record.rows.every(([y,v],i)=>y===base.rows[i][0]&&Number.isFinite(v)))return null
      return record
    },result=>setWeather({city,...result}))
  },[city,local,base])
  function switchTo(id,nextFile=file){
    const target=id==='city'?data.cities[city]:id==='csv'?nextFile:data[id]
    const next=closestStart(target.rows,from)
    announce(next===from?'':'From year adjusted to '+next+' to keep at least three recorded years.')
    setFrom(next)
    setKind(id)
    select(null)
    if(id!=='city')setWeather(null)
  }
  useEffect(()=>{
    const show=()=>{if(location.hash==='#source')document.getElementById('source').open=true}
    window.addEventListener('hashchange',show)
    show()
    return ()=>window.removeEventListener('hashchange',show)
  },[])
  return <div className={'app '+kind}>
    <header><div className="wrap"><div className="brand">Orbit</div>
      <nav>{Object.entries(datasets).map(([id,label])=><button key={id} aria-pressed={kind===id} onClick={()=>switchTo(id)}>{label}</button>)}</nav>
    </div></header>
    <main className="wrap">
      <section className="tools">
        <strong>{datasets[kind]}</strong>
        {local&&<label>City <select value={city} onChange={event=>{setCity(event.target.value);select(null);setWeather(null)}}>
          {Object.keys(locations).map(name=><option key={name}>{name}</option>)}
        </select></label>}
        <label>From year <select value={from} onChange={event=>{setFrom(+event.target.value);select(null);announce('')}}>
          {source.rows.slice(0,-2).map(([y])=><option key={y}>{y}</option>)}
        </select></label><span>to {a.end}</span>
        <small role="status">{source.sample?'Example CSV · ':''}{meta.version} · {meta.date}{local&&!live?' · Checking archive…':''}</small>
      </section>
      {notice&&<small role="status">{notice}</small>}
      {kind==='csv'&&<UploadData load={next=>{setFile(next);switchTo('csv',next)}}/>}
      <Discovery a={a} meta={meta} city={city}/>
      <Chart a={a} p={p} select={select} unit={meta.unit} fit={fit} setFit={setFit}/>
      <Learn key={JSON.stringify(e.identity)} e={e} a={a} p={p}/>
      <Method meta={meta}/>
    </main>
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)
