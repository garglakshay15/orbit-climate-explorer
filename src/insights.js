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
  2014:'Kepler used multiple candidates around the same star to validate planets together, explaining part of the jump.',
  2016:'A Kepler announcement confirmed a large batch of candidates together. Discoveries can surge when scientists finish verifying earlier observations.',
  2021:'ExoMiner helped validate a batch of candidates from Kepler observations, contributing to that year’s count.'
}
export const contextFor = (a,year) => a.kind==='space'?notes[year]||'':''
export const outsideAnswer = 'That information is outside the current dataset. I can check years, peaks, averages and trends in this chart.'

const amount=(a,v)=>format(v)+a.unit
const change=(a,v)=>signed(v)+a.unit
const direction=v=>v>0?'higher':v<0?'lower':'the same'
const gapText=(a,gap)=>Math.abs(gap)<1e-9?'right on the trend line':amount(a,Math.abs(gap))+(gap>0?' above':' below')+' the trend line'

export function storyEvidence(a) {
  const space=a.kind==='space',global=a.kind==='global',city=a.kind==='city'
  const subject=space?'Exoplanets':global?'Earth':a.city||'Your CSV'
  const [year,gap]=a.spikes[0]
  const value=amount(a,a.spikeValue),mean=amount(a,a.mean),shift=change(a,a.delta)
  const distance=Math.abs(gap)<1e-9?'on the trend line':(gap>0?'above':'below')+' the trend line'
  const context=contextFor(a,year)
  // Observed counts, annual means and changes are distinct quantities.
  const pace=space?format(a.total?100*a.top[0][1]/a.total:0)+'%':null
  const opening=[
    space?'Across '+a.n+' recorded years ('+a.start+'–'+a.end+'), astronomers confirmed '+amount(a,a.total)+'.':
      (global?'Earth’s annual temperature anomaly':city?a.city+'’s yearly average':'Your measurement')+' changed by '+shift+' between '+a.start+' and '+a.end+'.',
    (space?'Astronomers confirmed ':global?'Earth recorded an anomaly of ':city?a.city+' recorded ':'The file recorded ')+value+' in '+year+'. '+(Math.abs(gap)<1e-9?'It sits on the trend line.':'That is '+amount(a,Math.abs(gap))+(gap>0?' above':' below')+' the trend line.'),
    space?'Discoveries averaged '+mean+' per year.'+(a.total>0?' The busiest year accounted for '+pace+' of all confirmations.':''):
      global?'Earth’s annual anomaly averaged '+mean+' relative to NASA’s 1951–1980 baseline.':
      subject+' averaged '+mean+' across '+a.n+' recorded years; the overall trend was '+change(a,a.slope)+' per year.'
  ]
  const hook=space?'Those are worlds outside our solar system added to the scientific map during that window, even though they already existed.':
    global?'That compares the global average for entire years, so even a fraction of a degree represents a large-scale change.':
    city?'That compares annual averages rather than individual hot or cold days, and the intervening years can vary.':
    'That compares the first and last measurements; the readings between them may tell a different story.'
  const twist=context|| (Math.abs(gap)<1e-9?'There is no unusually large departure to explain in this window.':
    'That is the largest departure in this window. The measurements alone cannot identify the cause.')
  const takeaway=space?(a.total>0?'That concentration shows why discoveries do not arrive at a regular pace: scientists may confirm many candidates together.':
    'Zero confirmations in this window does not mean there were no planets to discover.'):
    global?'Think of that baseline as a common reference point for comparing years, not Earth’s actual surface temperature.':
    city?'That trend describes changing annual conditions, not how hot a particular afternoon will feel.':
    'The trend describes the direction across the recorded readings; it does not predict the next measurement.'
  const titles=[space?format(a.total)+' confirmed worlds':subject+' · '+shift,year+' · '+value,space?format(a.mean)+' discoveries/year':subject+' · '+mean+' average']
  const explanations=[hook,twist,takeaway]
  return opening.map((fact,i)=>({title:titles[i],fact,explanation:explanations[i],body:fact+' '+explanations[i],context:i===1?context:undefined,distance}))
}

export function lesson(a) {
  const beats=storyEvidence(a)
  const [year,value]=a.top[0]
  const subject=a.kind==='space'?'Discovery counts':a.kind==='global'?'The global anomaly':a.kind==='city'?a.city+'’s annual temperature':'Your measurements'
  const rate=amount(a,Math.abs(a.slope))
  return {hook:beats[0].body,twist:beats[1].body,takeaway:beats[2].body,titles:beats.map(b=>b.title),
    trend:subject+' '+(a.slope>0?'trended upward by '+rate+' per year':a.slope<0?'trended downward by '+rate+' per year':'showed a flat overall trend')+' from '+a.start+' to '+a.end+'. This describes the direction across all the readings, even when individual years move differently.',
    peak:'The highest '+(a.kind==='space'?'discovery count':'reading')+' was '+amount(a,value)+' in '+year+'. '+(contextFor(a,year)||'That was the maximum in this time window; it is not a prediction of future readings.')}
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
      return conclusion+' Between '+a.start+' and '+a.end+', the annual trend was '+signed(a.slope)+'°C/year for '+a.city+' and '+signed(other.slope)+'°C/year for '+other.city+' using its saved data. A few unusual years can influence these short-window trends.'
    }
    case 'year': return yearAnswer(a,selected[0])
    case 'compare': {
      const [first,last]=selected
      const delta=last.value-first.value
      return 'In '+first.year+', '+(a.kind==='space'?'astronomers confirmed ':'the reading was ')+amount(a,first.value)+', compared with '+amount(a,last.value)+' in '+last.year+'. The second reading '+(delta===0?'matches the earlier one':'is '+amount(a,Math.abs(delta))+' '+direction(delta))+'; the intervening years may tell a different story.'
    }
    case 'summary': return copy.hook
    case 'mean': return copy.takeaway
    case 'trend': return copy.trend
    case 'peak': return copy.peak
    case 'minimum': return 'The lowest reading was '+amount(a,low.value)+' in '+low.year+'. That is the minimum among the '+a.n+' years measured, rather than necessarily the lowest reading ever recorded.'
    case 'spike': return yearAnswer(a, points.find(p=>p.year===a.spikes[0][0]))
    default: return outsideAnswer
  }
}
function yearAnswer(a,p) {
  const note=contextFor(a,p.year)
  const gap=p.value-p.fit
  const detail='That is '+gapText(a,gap)+'.'
  return (a.kind==='space'?'Astronomers confirmed ':a.kind==='global'?'Earth recorded an anomaly of ':a.city?a.city+' recorded ':'The file shows ')+amount(a,p.value)+' in '+p.year+'. '+detail+' '+(note?note.replace(/\. .*/,'').replace(/\.$/,'')+'.':'The chart shows the difference, but cannot tell us why it happened.')
}

export function askEvidence(a,points,question) {
  const request=matchQuestion(question,a,points)
  const min=points.reduce((p,q)=>p.value<=q.value?p:q)
  return {question,observations:[...(request.selected||[]),min].map(({year,value,fit})=>({year,value,fit}))}
}
