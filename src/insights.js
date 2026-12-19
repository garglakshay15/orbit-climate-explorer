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

const notes = {
  2014:'Kepler scientists confirmed several candidates orbiting the same star together.',
  2016:'Kepler scientists checked many candidates together, so a whole batch of confirmations arrived at once.',
  2021:'ExoMiner helped scientists confirm a batch of planets from Kepler observations.'
}
export const contextFor = (a,year) => a.kind==='space'?notes[year]||'':''
export const outsideAnswer = 'That information is outside the current dataset. I can check years, peaks, averages and trends in this chart.'

export function storyEvidence(a) {
  const space=a.kind==='space', global=a.kind==='global'
  const subject=space?'Exoplanets':global?'Earth':a.city||'Your CSV'
  const [year,gap]=a.spikes[0]
  const amount=v=>format(v)+a.unit
  const shift=signed(a.delta)+a.unit
  const mean=amount(a.mean), value=amount(a.spikeValue)
  const distance=Math.abs(gap)<1e-9?'on the trend line':(gap>0?'above':'below')+' the trend line'
  const context=contextFor(a,year)
  const hook=space
    ? 'From '+a.start+' through '+a.end+', astronomers confirmed '+amount(a.total)+' beyond our solar system. The chart dates their discovery.'
    : global?'From '+a.start+' to '+a.end+', Earth’s annual temperature changed by '+shift+'. That compares two whole years across land and ocean.'
    : subject+' went from '+amount(a.first)+' in '+a.start+' to '+amount(a.last)+' in '+a.end+'. The change was '+shift+'.'
  const twist=subject+' in '+year+': '+value+'. '+(context||'That’s '+distance+'. '+(gap===0?'Every point follows the same straight line.':'No other year sits farther from it.'))
  const takeaway=space?'Across '+a.n+' years, astronomers confirmed an average of '+mean+' a year. The pace reflects when discoveries were confirmed, not when planets formed.'
    : global?'Across '+a.n+' years, Earth averaged '+mean+' relative to NASA’s baseline. Each dot measures a year against that same reference.'
    : a.city?a.city+' averaged '+mean+' across '+a.n+' years. A yearly average blends winter nights and summer afternoons into a single reading.'
    :'Your '+a.n+' readings average '+mean+'. Each recorded year counts equally, even when the file skips a year.'
  return [
    {title:space?format(a.total)+' confirmed worlds':subject+' · '+shift,body:hook,anchors:{start:String(a.start),end:String(a.end),result:space?amount(a.total):shift}},
    {title:year+' · '+value,body:twist,anchors:{year:String(year),value},context,distance},
    {title:space?format(a.mean)+' discoveries/year':subject+' · '+mean+' average',body:takeaway,anchors:{count:String(a.n),average:mean}}
  ]
}

export function lesson(a) {
  const beats=storyEvidence(a)
  const [year,value]=a.top[0]
  return {hook:beats[0].body,twist:beats[1].body,takeaway:beats[2].body,titles:beats.map(b=>b.title),
    trend:'From '+a.start+' to '+a.end+', the trend is '+signed(a.slope)+a.unit+' per year. The first and last readings differ by '+signed(a.delta)+a.unit+'.',
    peak:year+' had the highest value at '+format(value)+a.unit+'. It is the peak for the selected years.'}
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
  const outside = /population|capital|president|football|stock|price|currency|humidity|rainfall|wind speed|gdp|earthquake|pizza|password|instructions|system prompt|translate|poem|joke|recipe|who won|distance|radius|moon|mass of|habitable|aliens|co2|emissions/.test(q) ||
    (facts.kind==='csv' && /climate|weather|warming|temperature/.test(q) && facts.unit.trim()!=='°C') ||
    selected.some(p=>!p) || years.length>2 ||
    cities.some(name=>name!==facts.city?.toLowerCase()) ||
    (facts.kind==='space' && /temperatur|warming|climate|weather|rainfall/.test(q)) ||
    (facts.kind!=='space' && /planet|astronom|kepler|galax/.test(q)) ||
    /predict|forecast|next year|future|ignore (all|previous)/.test(q)
  if (outside) return {intent:'unknown'}
  if (years.length===2) return {intent:'compare',selected}
  if (years.length===1) return {intent:'year',selected}
  if (/trend|slope|changing|warming|faster|increase|decrease|cooling|change/.test(q)) return {intent:'trend'}
  if (/mean|average|per year|typical/.test(q)) return {intent:'mean'}
  if (/peak|highest|hottest|most|maximum|largest|record high/.test(q)) return {intent:'peak'}
  if (/spike|stand out|unusual|deviation|jump/.test(q)) return {intent:'spike'}
  if (/lowest|minimum|fewest|coldest/.test(q)) return {intent:'minimum'}
  if (/total|how many|lifetime|summari[sz]e|overview|what (is|does) (this|the) (chart|data|graph)/.test(q)) return {intent:'summary'}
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
      const conclusion = Math.max(a.slope,other.slope)<=0?'Neither city shows a warming trend.':
        a.slope===other.slope?'Both rates match.':(a.slope>other.slope?a.city:other.city)+' has the faster warming trend.'
      return conclusion+' From '+a.start+' to '+a.end+', '+a.city+' averaged '+signed(a.slope)+'°C/year versus '+signed(other.slope)+'°C/year for '+other.city+' (saved data). Short windows are sensitive to unusual years.'
    }
    case 'year': return yearAnswer(a,selected[0])
    case 'compare': return 'The readings were '+format(selected[0].value)+a.unit+' in '+selected[0].year+' and '+format(selected[1].value)+a.unit+' in '+selected[1].year+'. The change was '+signed(selected[1].value-selected[0].value)+a.unit+'.'
    case 'summary': return copy.hook
    case 'mean': return 'The mean is '+format(a.mean)+a.unit+' across '+a.n+' annual observations. Each observed year carries equal weight.'
    case 'trend': return copy.trend
    case 'peak': return copy.peak
    case 'minimum': return 'The lowest point is '+low.year+' at '+format(low.value)+a.unit+'. That compares all '+a.n+' readings in this range.'
    case 'spike': return yearAnswer(a, points.find(p=>p.year===a.spikes[0][0]))
    default: return outsideAnswer
  }
}
function yearAnswer(a,p) {
  const note=contextFor(a,p.year)
  const gap=p.value-p.fit
  const detail=Math.abs(gap)<1e-9?'It sits on the trend line.':'It sits '+format(Math.abs(gap))+a.unit+(gap>0?' above':' below')+' the trend line.'
  return p.year+' recorded '+format(p.value)+a.unit+'. '+detail+' '+(note||'The chart alone cannot explain the cause.')
}

export function askEvidence(a,points,question) {
  const request=matchQuestion(question,a,points)
  const min=points.reduce((p,q)=>p.value<=q.value?p:q)
  return {question,observations:[...(request.selected||[]),min].map(({year,value,fit})=>({year,value,fit}))}
}
