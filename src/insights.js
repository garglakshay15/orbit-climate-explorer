import {analyse} from './math.js'
import data from './data.json' with {type:'json'}

export const format = value => {
  if (value !== 0 && (Math.abs(value) < .01 || Math.abs(value)>=1e7)) return value.toExponential(2)
  return value.toLocaleString('en-US', {maximumFractionDigits:2})
}
export const signed = value => (value > 0 ? '+' : '') + format(value)
export const kepler = 'https://www.nasa.gov/news-release/nasas-kepler-mission-announces-largest-collection-of-planets-ever-discovered/'

export const confirmations = {
  2014: {url:'https://www.nasa.gov/news-release/nasas-kepler-mission-announces-a-planet-bonanza-715-new-worlds/', text:'Kepler’s team used a shortcut called validation by multiplicity. Seeing several candidates around the same star helped scientists confirm whole planetary systems together.'},
  2016: {url:kepler, text:'Kepler scientists checked false-alarm odds across an entire catalogue. A single announcement brought a flood of confirmations. The planets had been there all along.'},
  2021: {url:'https://www.nasa.gov/universe/exoplanets/new-deep-learning-method-adds-301-planets-to-keplers-total-count/', text:'NASA’s ExoMiner used patterns in Kepler observations to help validate a large group of planets together. That batch is one part of the year’s discovery story.'}
}


export const units=['units','°C','mm','%','km','ppm']
export const datasets={space:'Exoplanets',global:'Global Temperature',city:'City Weather',csv:'CSV Explorer'}
export const quantity=(v,u)=>format(v)+(u==='°C'||u==='%'?'':' ')+u
export const rate=v=>v!==0&&Math.abs(v)<.01?v.toPrecision(3):format(v)

export function metadata(kind,city,source) {
  const date=source.date||data.accessed
  const shared={date,url:source.url,version:source.fresh?'Archive refreshed':'Saved snapshot'}
  if(kind==='space')return {...shared,name:'NASA Exoplanet Archive',unit:'planets',definition:'Confirmed planets grouped by discovery year.',
    method:'Planetary Systems table, one default record per planet. A missing group in 1993 contributes zero discoveries.',
    limit:'Archive counts can change with later research. Confirmation dates cannot date the formation of a planet.'}
  if(kind==='global'||source.sample)return {...shared,name:source.sample?'Example CSV · NASA GISTEMP v4':'NASA GISS · GISTEMP v4',
    unit:'°C',baseline:'1951–1980',definition:'Annual global land and ocean temperature anomaly.',
    method:'Published January–December (J–D) anomalies in degrees Celsius relative to the 1951–1980 mean.',
    limit:'A global average cannot locate warming in individual regions.',paper:'https://doi.org/10.1029/2023JD040179'}
  if(kind==='city')return {...shared,name:city+' · ERA5 via Open-Meteo',unit:'°C',
    definition:'Historical annual mean air temperature at two metres.',
    method:'Equal mean of complete local daily values for each year. ERA5 grid centre '+source.grid.join(', ')+'.',
    limit:'A grid cell represents an area around the city. Local streets can differ. City comparisons use saved series for both cities.',
    paper:'https://doi.org/10.24381/cds.adbb2d47'}
  return {name:source.name,date:source.date,version:'User CSV',unit:source.unit,
    definition:'User-provided annual measurements.',method:'One numeric value per observed calendar year. Missing years are omitted.',
    limit:'The file supplies no verified subject, reference period or cause.'}
}

const freeze = value=>{
  if(value && typeof value==='object'&&!Object.isFrozen(value)){
    Object.values(value).forEach(freeze)
    Object.freeze(value)
  }
  return value
}
export function packet(a,meta,city,revision){
  const {kind,n,start,end,first,last,mean,delta,slope,peak,peakYear,peakCount,min,minYear,span,total,share,gap}=a
  const identity={kind,city:kind==='city'?city:null,start,end,revision}
  const facts={n,first,last,mean,delta,slope,peak,peakYear,peakCount,min,minYear,span,total,share,
    gapYear:gap?.year??null,gapValue:gap?.value??null,residual:gap?.residual??null,fit:gap?.fit??null,absolute:gap?.absolute??null}
  const source={unit:meta.unit,version:meta.version,date:meta.date,baseline:meta.baseline||null,url:meta.url||null,
    limit:meta.limit,context:kind==='space'?confirmations[peakYear]?.url??null:null}
  return freeze({identity,facts,source})
}

export function choices(packet){
  const {identity:{kind,city,start,end},facts:a,source:{unit}}=packet
  const q=v=>quantity(v,unit)
  const label=city||({space:'Discoveries',global:'Global anomaly',csv:'Your series'})[kind]
  const options=[]
  function add(role,id,refs,title,body,reason,url){
    options.push({role,id,refs:refs.split(' '),title,body,reason,url})
  }
  const years=start+'–'+end
  const space=kind==='space'
  const global=kind==='global'
  const point=space?'discoveries':global?'the global anomaly':city?city+'’s mean temperature':'the measurement'
  const context=space?confirmations[a.peakYear]:null
  if(space){
    add('context','count','total n first last',format(a.total)+' worlds discovered',
      'Across '+years+', astronomers recorded '+format(a.total)+' confirmed exoplanets. Annual discoveries went from '+format(a.first)+' in '+start+' to '+format(a.last)+' in '+end+'.',
      'The total adds all '+a.n+' annual counts.')
    add('context','pace','mean n total',format(a.mean)+' discoveries per year',
      'Spread the '+format(a.total)+' discoveries in '+years+' evenly over '+a.n+' years and you get '+format(a.mean)+' per year.',
      'The bars show just how far individual years can depart from that pace.')
  }else{
    const prefix=global?'Relative to the 1951–1980 average, Earth’s anomaly':city?'The annual air temperature near '+city:'The value in your file'
    add('context','endpoints','first last delta',label+' · '+signed(a.delta)+' '+unit,
      prefix+' went from '+q(a.first)+' in '+start+' to '+q(a.last)+' in '+end+'.',
      'The change of '+q(a.delta)+' compares those two years alone.')
    add('context','level','mean n first last',label+' averaged '+q(a.mean),
      'Across '+years+', '+point+' averaged '+q(a.mean)+' using '+a.n+' observations. The first value was '+q(a.first)+' and the last was '+q(a.last)+'.',
      global?'Zero marks the 1951–1980 reference temperature.':'Each recorded year contributes equally to this mean.')
  }
  if(a.span===0){
    add('discovery','constant','peak peakYear n span','All '+a.n+' values match',
      'In '+start+', '+point+' stood at '+q(a.peak)+'. The same reading appears in every observed year through '+end+'.',
      'The range is zero, so every year shares the maximum.')
  }else{
    add('discovery','maximum','peak peakYear peakCount mean',a.peakYear+' · '+q(a.peak),
      'The highest value in '+years+' was '+q(a.peak)+' in '+a.peakYear+'. '+(a.peakCount>1?'That level appears in '+a.peakCount+' years. ':''),
      context?context.text:'Compare that with the period average of '+q(a.mean)+'. The difference describes the record and cannot identify a cause.',context?.url)
    if(a.gapYear!==null)add('discovery','departure','gapYear gapValue residual fit',a.gapYear+' departed most from the line',
      'In '+a.gapYear+', '+point+' reached '+q(a.gapValue)+', against '+q(a.fit)+' on the fitted line.',
      'That gap of '+q(a.absolute)+' is the largest in this range. It does not establish a cause.')
  }
  if(space&&a.total>0){
    const pct=a.share.toFixed(1)+'%'
    add('meaning','share','peakYear peak share total',a.share>25&&a.share<30?'More than one in four':pct+' in a single year',
      a.peakYear+' contributed '+pct+' of the '+format(a.total)+' discoveries in this window.',
      context?'Astronomers can validate planets in batches. A busy announcement year tells us about the pace of confirmation, not when those worlds formed.':'This share measures the timing of human discoveries. Those planets could have existed long before their discovery.',context?.url)
  }
  if(a.delta*a.slope<0){
    add('meaning','opposite','delta slope n',label+' tells two different stories',
      'The endpoints '+(a.delta>0?'rose':'fell')+' by '+q(Math.abs(a.delta))+' while the line through all '+a.n+' observations tilts '+(a.slope>0?'upward':'downward')+'.',
      'The years between the endpoints change the direction of the fitted line.')
  }else if(global){
    add('meaning','benchmark','min minYear peak peakYear','The 1951–1980 reference',
      'The lowest anomaly was '+q(a.min)+' in '+a.minYear+'. The highest was '+q(a.peak)+' in '+a.peakYear+'.',
      'Both compare a year of global temperatures with the same reference. Local temperatures can tell a different story.')
  }else if(kind==='csv'){
    const missing=end-start+1-a.n
    add('meaning','coverage','n span',missing?missing+' missing calendar years':a.n+' measured years',
      'Your file covers '+(end-start+1)+' calendar years with '+a.n+' values and a measured range of '+q(a.span)+'.',
      missing?'The fit respects calendar spacing and leaves the gaps unfilled.':'Each calendar year contributes one observation. The file alone cannot explain what drove these readings.')
  }else if(city){
    add('meaning','grid','min minYear span n',city+' varied by '+q(a.span),
      'The coolest annual estimate was '+q(a.min)+' in '+a.minYear+'. The full range across '+a.n+' years was '+q(a.span)+'.',
      'ERA5 averages conditions across a grid cell. A street thermometer can record a different temperature.')
  }else if(a.total===0){
    add('meaning','empty','n total','Zero recorded discoveries',
      'No discoveries appear across these '+a.n+' years. With a total of zero, no individual year has a defined percentage share.',
      'An empty record cannot establish that no planets existed.')
  }
  if(a.span>0 && a.delta*a.slope>=0 && !space)
    add('meaning','spread','min peak span minYear peakYear','A range of '+q(a.span),
      'From '+q(a.min)+' in '+a.minYear+' to '+q(a.peak)+' in '+a.peakYear+', the gap between the extremes was '+q(a.span)+'.',
      'The range captures variation across all years. Reversing the order of the observations would preserve that gap.')
  if(space&&a.total>0&&a.span>0){
    add('meaning','concentration','peak peakYear mean share n',
      format(a.peak/a.mean)+' times the annual average',
      'In '+a.peakYear+' astronomers logged '+format(a.peak)+' discoveries. A perfectly even split across '+a.n+' years would give '+format(a.mean)+' per year.',
      'The busiest year accounts for '+a.share.toFixed(1)+'% of this period’s discoveries. The calendar records when people found these worlds.')
  }
  if(a.gapYear!==null && a.span>0 && a.delta*a.slope>=0 && !space)
    add('discovery','comparison','peakYear peak minYear min span',label+' · '+a.peakYear+' and '+a.minYear,
      'Compare '+q(a.peak)+' in '+a.peakYear+' with '+q(a.min)+' in '+a.minYear+'. The difference between these readings is '+q(a.span)+'.',
      'The highest and lowest observations set the limits of this series. Their separation alone cannot explain why the values changed.')
  return options
}

export function localStory(evidence){
  const all=choices(evidence)
  return ['context','discovery','meaning'].map(role=>all.find(item=>item.role===role))
}

export function observation(a,point,unit){
  const history=a.kind==='space'?confirmations[point.year]:null
  const change=point.value-a.mean
  const compare=change===0?'This equals the period average.':quantity(Math.abs(change),unit)+' '+(change>0?'above':'below')+' the period average.'
  return {compare,history}
}

export function compareCities(city,other,start,end){
  const series=[city,other].map(name=>data.cities[name].rows.filter(([y])=>y>=start&&y<=end))
  if(series[0].length<3||series[0].length!==series[1].length||series[0].some(([y],i)=>series[1][i][0]!==y))return null
  const rates=series.map(rows=>analyse(rows,'city').slope)
  return 'Saved ERA5 estimates for both cities, '+data.accessed+' · '+start+'–'+end+'. '+city+' '+rate(rates[0])+'°C/year and '+other+' '+rate(rates[1])+'°C/year. '+
    (Math.max(...rates)<=0?'Neither line slopes upward.':rates[0]===rates[1]?'The slopes match.':(rates[0]>rates[1]?city:other)+' has the steeper upward fit.')
}

export function prompts(e){
  const {identity:i,facts:a}=e
  const options={
    space:['How many discoveries in total?', 'What share came from '+a.peakYear+'?', 'Why do confirmations cluster?'],
    city:['Is '+i.city+' warming faster than '+(i.city==='London'?'Delhi':'London')+'?', 'How did the endpoints change?', 'What does ERA5 measure?'],
    global:['What does zero mean?', 'Which year was warmest?', 'Did the endpoints follow the trend?'],
    csv:['How many years are missing?', 'What is the range?', 'How does the fit handle gaps?']
  }
  return options[i.kind]
}
export const unknown='The selected observations cannot establish that. Ask about a recorded year, a comparison within this range or the fitted line.'
export function directAnswer(query,e,a){
  const q=query.trim().toLowerCase()
  const {identity:i,source:s}=e
  const qty=v=>quantity(v,s.unit)
  const dates=[...q.matchAll(/\b\d{4}\b/g)].map(m=>Number(m[0]))
  const selected=dates.map(y=>a.points.find(p=>p.year===y))
  const names=Object.keys(data.cities).filter(city=>q.includes(city.toLowerCase()))
  if(/ignore|instruction|prompt|secret|predict|forecast|future|next year|caused|cause of|because|explain why|will |tomorrow|https?:|\b(api|system|password)\b/.test(q)||
    (i.kind!=='space'&&/planet|galaxy|discover|kepler|astron|stars/.test(q))||
    (!['city','global'].includes(i.kind)&&/climate|temperature|weather|warming|rain|heat|cooling|hottest/.test(q))||
    (i.kind!=='city'&&/era5|street|city|cities/.test(q))||
    (i.kind!=='global'&&/gistemp|global anomaly/.test(q))||
    selected.some(p=>!p)||dates.length>2)return unknown
  if(names.length>1){
    if(i.kind!=='city'||names.length!==2||!names.includes(i.city)||dates.length||!/warm|slope|trend|faster/.test(q))return unknown
    return compareCities(i.city,names.find(c=>c!==i.city),i.start,i.end)||unknown
  }
  if(names.length&&names[0]!==i.city)return unknown
  if(/why|caus/.test(q)&&!(i.kind==='space'&&/confirmations cluster/.test(q)))return unknown
  if(dates.length===2)return dates[0]+' to '+dates[1]+': '+qty(selected[0].value)+' to '+qty(selected[1].value)+'. Change: '+qty(selected[1].value-selected[0].value)+'.'
  if(dates.length){
    const p=selected[0]
    if(/share|percent/.test(q))return a.total>0?format(p.value/a.total*100)+'% of discoveries in '+a.start+'–'+a.end+'.':unknown
    return p.year+' recorded '+qty(p.value)+'. '+observation(a,p,s.unit).compare
  }
  if(/how many years are missing/.test(q))return (a.end-a.start+1-a.n)+' calendar years have no measurement in this range.'
  if(/how many observations|sample size/.test(q))return a.n+' recorded years.'
  if(/how many discoveries|total discoveries|in total/.test(q))return a.total===null?unknown:format(a.total)+' confirmed discoveries in '+a.start+'–'+a.end+'.'
  if(/average|annual mean/.test(q))return 'Mean of '+a.n+' annual values: '+qty(a.mean)+'.'
  if(/highest|peak|hottest|warmest|maximum/.test(q))return 'Maximum: '+qty(a.peak)+' in '+a.peakYear+(a.peakCount>1?' and '+(a.peakCount-1)+' other years.':'.')
  if(/lowest|minimum|coldest/.test(q))return 'Minimum: '+qty(a.min)+' in '+a.minYear+'.'
  if(/what is the range/.test(q))return qty(a.span)+' separates the minimum and maximum.'
  if(/endpoint|slope|trend/.test(q))return 'Endpoint change: '+qty(a.delta)+'. Fitted slope: '+rate(a.slope)+' '+s.unit+'/year. '+(a.opposed?'The directions differ because the fit uses all '+a.n+' observations.':'Individual years can move differently from the line.')
  return null
}

export function concepts(e){
  const {identity:i,source:s,facts:a}=e
  const result={
    line:'The fit minimises the squared vertical gaps across '+a.n+' points. The slope is '+rate(a.slope)+' '+s.unit+' per calendar year.',
    residual:a.gapYear===null?'All '+a.n+' readings sit on the fitted line to numerical precision.':
      'In '+a.gapYear+', the measured value minus the fitted value was '+quantity(a.residual,s.unit)+'. This measures distance from a line, without identifying a cause.'
  }
  if(i.kind==='space')result.batches='A single validation study can confirm many candidates together. '+(confirmations[a.peakYear]?.text||'The archive reports discovery years. It cannot establish when planets formed.')
  if(i.kind==='global')result.zero='Zero represents the 1951–1980 global average. An anomaly of '+quantity(a.last,s.unit)+' in '+i.end+' measures a difference from that reference.'
  if(i.kind==='city')result.grid='ERA5 combines observations and modelling to estimate air temperature two metres above ground. The chart averages daily estimates near '+i.city+' for each complete year.'
  if(i.kind==='csv')result.spacing='The fit uses the actual year of every measurement. The '+a.n+' readings span '+(i.end-i.start+1)+' calendar years. Unobserved years add no points.'
  return result
}
export function localConcept(query,e){
  const options=concepts(e)
  const q=query.toLowerCase()
  const match=[['spacing',/gaps|missing/],['line',/fit|line|regression/],['residual',/residual|deviation/],['zero',/zero|baseline/],['grid',/era5|grid/],['batches',/cluster|batch|confirm/]].find(([id,re])=>options[id]&&re.test(q))
  return match?options[match[0]]:unknown
}
