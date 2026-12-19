export function analyse(rows,kind) {
  if(rows.length<3 || rows.some(([year,value],i)=>!Number.isInteger(year) ||
    !Number.isFinite(value) || (i>0 && year<=rows[i-1][0]))) throw Error('Use at least three distinct years in ascending order.')
  const n=rows.length
  const [start,first]=rows[0], [end,last]=rows.at(-1)
  const years=rows.map(row=>row[0])
  const mid=years.reduce((sum,x)=>sum+x,0)/n
  const sorted=[...rows].sort((a,b)=>b[1]-a[1])
  const [peakYear,peak]=sorted[0], [minYear,min]=sorted.at(-1)
  const flat=peak===min
  const scale=Math.max(Math.abs(peak),Math.abs(min))||1
  const sum=rows.reduce((acc,[,y])=>acc+y,0)
  const mean=flat?first:Number.isFinite(sum)?sum/n:rows.reduce((acc,[,y])=>acc+y/n,0)
  const denominator=years.reduce((sum,x)=>sum+(x-mid)**2,0)
  const numerator=rows.reduce((acc,[x,y])=>acc+(x-mid)*(y-mean),0)
  const slope=flat?0:Number.isFinite(numerator)?numerator/denominator:
    rows.reduce((acc,[x,y])=>acc+(x-mid)/denominator*(y-mean),0)
  const tolerance=scale*Number.EPSILON*32
  const points=rows.map(([year,value])=>{
    const fit=mean+slope*(year-mid)
    const residual=Math.abs(value-fit)<=tolerance?0:value-fit
    return {year,value,fit,residual,absolute:Math.abs(residual)}
  })
  if (![mean,slope,last-first,peak-min].every(Number.isFinite)||
    points.some(p=>!Number.isFinite(p.fit)||!Number.isFinite(p.residual))) throw Error('Rescale the values to a smaller unit before analysis.')
  const extreme=[...points].sort((a,b)=>b.absolute-a.absolute)
  const gap=extreme[0].absolute===0?null:extreme[0]
  const total=kind==='space'?rows.reduce((sum,[,y])=>sum+y,0):null
  return {kind,n,start,end,first,last,delta:last-first,mid,mean,slope,flat,peakYear,peak,minYear,min,
    peakCount:rows.filter(([,y])=>y===peak).length,span:peak-min,years,points,gap,total,
    share:total>0?100*peak/total:null,opposed:(last>first&&slope<0)||(last<first&&slope>0),
    top:sorted.slice(0,3),spikes:extreme.filter(p=>p.absolute>0).slice(0,3).map(p=>[p.year,p.residual])}
}

export function parseRows(rows){
 if(rows.length<4||rows.length>10001||rows[0].length!==2||rows[0].map(v=>v.trim().toLowerCase()).join(',')!=='year,value')throw Error('Use Year,Value and 3 to 10,000 annual rows.')
 const years=new Set()
 const parsed=rows.slice(1).map((row,i)=>{
  const [x,y]=row.map(v=>v.trim())
  if(row.length!==2||!/^\d{4}$/.test(x)||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(y)||!Number.isFinite(+y)||years.has(+x))throw Error('Check row '+(i+2)+' for missing, invalid or repeated data.')
  years.add(+x)
  return [+x,+y]
 }).sort((a,b)=>a[0]-b[0])
 analyse(parsed,"csv")
 return parsed
}

export function quiz(a) {
  const correct=a.peakYear
  const options=[correct,...a.years.filter(y=>y!==correct).slice(0,2)]
  const direction=a.delta===0?'Equal':a.delta>0?'Higher':'Lower'
  const questions=[
    [a.flat?'Which observation comes first?':a.peakCount>1?'Which year first reached the maximum?':'Which year has the highest observation?',
      options,a.flat?'Every value is equal. The first year is '+a.start+'.':correct+' is the earliest year at the maximum.'],
    ['How does '+a.end+' compare with '+a.start+'?', [direction,...['Equal','Higher','Lower'].filter(d=>d!==direction)],
      'Compare the two endpoints. The fitted line uses all '+a.n+' readings.'],
    ['How many observations enter the fit?',[a.n,a.n+1,a.n-1],
      'There are '+a.n+' recorded values from '+a.start+' through '+a.end+'. Missing years add no readings.']
  ]
  return questions.map(([question,choices,why],i)=>{
    const shift=(a.start+i)%3
    return {question,options:choices.slice(shift).concat(choices.slice(0,shift)),answer:choices[0],why}
  })
}

export function closestStart(rows,requested) {
  return rows.slice(0,-2).reduce((best,[year])=>Math.abs(year-requested)<Math.abs(best-requested)?year:best,rows[0][0])
}
