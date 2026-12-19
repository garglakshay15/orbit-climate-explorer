import {analyse} from './math.js'
import data from './data.json' with {type:'json'}

export const format = value => {
  if (value !== 0 && Math.abs(value) < .001) return value.toExponential(2)
  return value.toLocaleString('en-US', {maximumFractionDigits:3})
}
export const signed = value => (value > 0 ? '+' : '') + format(value)
export const kepler = 'https://www.nasa.gov/news-release/nasas-kepler-mission-announces-largest-collection-of-planets-ever-discovered/'

export const confirmations = {
  2014: {url:'https://www.nasa.gov/news-release/nasas-kepler-mission-announces-a-planet-bonanza-715-new-worlds/', text:'Kepler’s team used a shortcut called validation by multiplicity. Seeing several candidates around the same star helped scientists confirm whole planetary systems together.'},
  2016: {url:kepler, text:'Kepler scientists checked false-alarm odds across an entire catalogue. A single announcement brought a flood of confirmations. The planets had been there all along.'},
  2021: {url:'https://www.nasa.gov/universe/exoplanets/new-deep-learning-method-adds-301-planets-to-keplers-total-count/', text:'NASA’s ExoMiner used patterns in Kepler observations to help validate a large group of planets together. That batch is one part of the year’s discovery story.'}
}

export function describe(rows, kind, selected, city, unit) {
  const stats = analyse(rows, kind)
  const center = rows.reduce((sum,[year]) => sum + year, 0) / stats.n
  const points = rows.map(([year,value]) => ({
    year, value, fit:stats.mean + stats.slope * (year - center)
  }))
  const [spike] = stats.spikes[0]
  const focus = points.find(p => p.year === selected) || points.find(p => p.year === spike)
  const facts = {...stats, focus, unit, spikeValue:points.find(p=>p.year===spike).value}
  if (kind === 'city') {
    facts.city = city
    const other = city==='London'?'Delhi':'London'
    const saved = data.cities[other].rows.filter(([y])=>y>=stats.start&&y<=stats.end)
    facts.comparison = {city:other,slope:analyse(saved,kind).slope}
  }
  return {facts, points}
}

export function focusText(a, point = a.focus) {
  const {year,value,fit} = point
  const gap = value - fit
  const difference = Math.abs(gap) < 1e-9 ? 'right on the fitted line' :
    format(Number(Math.abs(gap).toPrecision(4))) + a.unit + (gap > 0 ? ' above' : ' below') + ' the fitted line'
  const base = year + ' recorded ' + format(value) + a.unit + ', ' + difference + '.'
  if (a.kind === 'space' && confirmations[year])
    return base + ' ' + confirmations[year].text
  if (a.kind === 'space') return base + ' The archive counts discoveries by year. It cannot isolate the reason for this particular count.'
  if (a.kind === 'csv') return base + ' The file contains measurements only. Check the source for context.'
  return base + ' A deviation tells us how unusual the reading was. Identifying its cause takes more evidence.'
}

export function lesson(a) {
  const {kind,city,start,end,first,last,total,unit,top} = a
  const [peak,high] = top[0]
  const range = start + ' through ' + end
  const endpoints = format(first) + unit + ' in ' + start + ' and ' + format(last) + unit + ' in ' + end
  const [spike,gap] = a.spikes[0]
  const value = a.spikeValue
  const fitted = value - gap
  const shift = signed(a.delta) + unit
  const slope = signed(a.slope) + unit + '/year'
  const average = format(a.mean) + unit
  const space = kind === 'space'
  const subject = kind === 'city' ? city : kind === 'global' ? 'Earth' : kind === 'space' ? 'Exoplanets' : 'Your CSV'
  const hook = space
    ? 'From '+start+' through '+end+', astronomers confirmed '+format(total)+' worlds beyond our solar system. The archive recorded '+endpoints+'.'
    : kind === 'global'
      ? 'Earth’s annual anomaly was '+endpoints+'. That is a change of '+shift+' relative to the same 1951–1980 baseline.'
      : subject+' recorded '+endpoints+'. The two endpoints differ by '+shift+'.'
  const twist = subject+' · '+spike+' recorded '+format(value)+unit+' against a fitted value of '+format(fitted)+unit+'. '+
    (Math.abs(gap)<1e-9?'All '+a.n+' observations follow the fitted line.':'Its signed deviation of '+signed(gap)+unit+' was the largest in absolute terms.')+
    (space&&confirmations[spike]?' '+confirmations[spike].text:'')
  const takeaway = space
    ? 'Across '+a.n+' annual observations, discoveries averaged '+average+' per year. '+peak+' alone contributed '+format(total?100*high/total:0)+'% of the selected total. The fitted discovery trend is '+slope+'.'
    : kind === 'global'
      ? 'Earth averaged '+average+' relative to the 1951–1980 reference across '+a.n+' observed years. Its fitted anomaly trend was '+slope+'.'
      : kind === 'city'
        ? city+' averaged '+average+' across '+a.n+' annual readings. Its fitted temperature trend was '+slope+'. This describes a local annual series.'
        : 'Your '+a.n+' observations average '+average+'. The calendar-year trend is '+slope+', using every available point.'
  return {
    hook, twist, takeaway,
    titles:[
      space?format(total)+' confirmed worlds':subject+' · '+shift,
      spike+' · '+format(value)+unit,
      space?format(a.mean)+' discoveries/year':subject+' · '+slope
    ],
    trend:'Across ' + range + ', the fitted trend is ' + signed(a.slope) + unit + ' per year. The endpoint change is ' + shift + '.',
    peak:peak + ' had the highest value at ' + format(high) + unit + '.'
  }
}

export function starters(a) {
  return [
    'Why does ' + a.focus.year + ' stand out?',
    a.kind === 'space' ? 'How many worlds per year?' : 'What does the average mean?',
    a.kind === 'city' ? 'Is ' + a.city + ' warming faster than ' + a.comparison.city + '?' : 'What does the trend tell us?'
  ]
}

export function matchQuestion(input, facts, points) {
  const q = input.toLowerCase()
  const years = [...q.matchAll(/\b\d{4}\b/g)].map(m=>Number(m[0]))
  const selected = years.map(year => points.find(p=>p.year===year))
  const cities = ['delhi','mumbai','bengaluru','london'].filter(name=>q.includes(name))
  if (facts.kind==='city' && !years.length && cities.length===2 &&
      cities.includes(facts.city.toLowerCase()) && cities.includes(facts.comparison.city.toLowerCase()) &&
      /warm|cool|trend|faster|slope/.test(q)) return {intent:'cities'}
  const outside = selected.some(p=>!p) || years.length>2 ||
    cities.some(name=>name!==facts.city?.toLowerCase()) ||
    (facts.kind==='space' && /temperatur|warming|climate|weather|rainfall/.test(q)) ||
    (facts.kind!=='space' && /planet|astronom|kepler|galax/.test(q)) ||
    /predict|forecast|next year|future|ignore (all|previous)/.test(q)
  if (outside) return {intent:'unknown'}
  if (years.length===2) return {intent:'compare',selected}
  if (years.length===1) return {intent:'year',selected}
  if (/trend|slope|changing|warming|faster|increase|decrease|cooling|change/.test(q)) return {intent:'trend'}
  if (/mean|average|per year/.test(q)) return {intent:'mean'}
  if (/peak|highest|hottest|most|maximum/.test(q)) return {intent:'peak'}
  if (/spike|stand out|unusual|deviation|jump/.test(q)) return {intent:'spike'}
  if (/lowest|minimum|fewest|coldest/.test(q)) return {intent:'minimum'}
  if (/total|how many|lifetime/.test(q)) return {intent:'summary'}
  return {intent:'classify'}
}

export function answer(a, points, request, modelIntent) {
  const {intent,selected} = request
  const copy = lesson(a)
  const low = points.reduce((p,q)=>p.value<=q.value?p:q)
  const route = intent==='classify' ? modelIntent : intent
  switch(route) {
    case 'cities': {
      const other = a.comparison
      const conclusion = Math.max(a.slope,other.slope)<=0?'Neither fitted trend shows warming.':
        a.slope===other.slope?'Both rates match.':(a.slope>other.slope?a.city:other.city)+' has the larger upward slope.'
      return conclusion+' From '+a.start+' to '+a.end+', '+a.city+' averaged '+signed(a.slope)+'°C/year versus '+signed(other.slope)+'°C/year for '+other.city+' (saved ERA5 series). Short windows are sensitive to unusual years.'
    }
    case 'year': return focusText(a,selected[0])
    case 'compare': return 'From '+selected[0].year+' to '+selected[1].year+' the change was '+signed(selected[1].value-selected[0].value)+a.unit+'.'
    case 'summary': return copy.hook
    case 'mean': return 'The mean is '+format(a.mean)+a.unit+' across '+a.n+' annual observations. Each observed year carries equal weight.'
    case 'trend': return copy.trend
    case 'peak': return copy.peak
    case 'minimum': return 'The lowest point is '+low.year+' at '+format(low.value)+a.unit+'.'
    case 'spike': return focusText(a, points.find(p=>p.year===a.spikes[0][0]))
    default: return 'I can check this series from '+a.start+' to '+a.end+'. Ask about a year, compare two years, or ask for the mean, peak or trend.'
  }
}