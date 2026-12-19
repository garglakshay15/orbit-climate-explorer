export function analyse(rows,kind){
 if(rows.length<3||rows.some(([year,value],i)=>!Number.isInteger(year)||!Number.isFinite(value)||(i&&year<=rows[i-1][0])))throw Error('Need three distinct years in order.')
 const n=rows.length, first=rows[0], last=rows[n-1]
 const total=rows.reduce((s,r)=>s+r[1],0),mean=total/n
 const mid=rows.reduce((s,r)=>s+r[0],0)/n
 const slope=rows.reduce((s,[x,y])=>s+(x-mid)*(y-mean),0)/rows.reduce((s,[x])=>s+(x-mid)**2,0)
 const top=[...rows].sort((a,b)=>b[1]-a[1]).slice(0,3)
 const spikes=rows.map(([x,y])=>[x,Math.abs(y-mean-slope*(x-mid))<1e-10?0:y-mean-slope*(x-mid)]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,3)
 return {kind,n,start:first[0],end:last[0],first:first[1],last:last[1],mean,slope,delta:last[1]-first[1],top,spikes,...(kind==='space'?{total}:{})}
}
export function parseRows(rows){
 if(rows.length<4||rows.length>10001||rows[0].length!==2||rows[0].map(v=>v.trim().toLowerCase()).join(',')!=='year,value')throw Error('Use Year,Value and 3 to 10,000 annual rows.')
 const years=new Set()
 return rows.slice(1).map((row,i)=>{
  const [x,y]=row.map(v=>v.trim())
  if(row.length!==2||!/^\d{4}$/.test(x)||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(y)||!Number.isFinite(+y)||Math.abs(+y)>1e12||years.has(+x))throw Error('Check row '+(i+2)+' for missing, invalid or repeated data.')
  years.add(+x)
  return [+x,+y]
 }).sort((a,b)=>a[0]-b[0])
}
export function quiz(a){
 const q=[
 ['Which year has the highest plotted value?',[a.top[0][0],a.start,a.end,...a.top.map(r=>r[0])].filter(y=>y===a.top[0][0]||!a.top.some(r=>r[1]===a.top[0][1]&&r[0]===y)), 'Compare the tallest points on the chart.'],
 ['What does the fitted line measure?',['Average trend per year','The maximum value','A guaranteed forecast'],'The slope uses every observation in the selected range.'],
 ['How many annual observations are included?',[a.n,a.n+1,a.n-1],'Count the plotted years, including both ends.']
 ]
 if(a.top[0][1]===a.top[1][1])q[0]=['Which was the earliest year selected?',[a.start,a.start+1,a.start+2],'Read the left edge of the chart.']
 return q.map(([question,choices,why],i)=>{
 const options=[...new Set(choices)].slice(0,3)
 const answer=options[0]
 const shift=(a.start+i)%3
 return {question,options:options.slice(shift).concat(options.slice(0,shift)),answer,why}
 })
}
