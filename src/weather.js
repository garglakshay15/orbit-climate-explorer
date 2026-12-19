export function annual(j){
 const d=j.daily, dates=d.time, vals=d.temperature_2m_mean
 if(j.daily_units.temperature_2m_mean!=='°C'||dates.length!==5844||vals.length!==5844)throw Error('Missing data')
 const sums=Array.from({length:16},()=>[0,0])
 dates.forEach((date,i)=>{
   const day=new Date(Date.UTC(2010,0,i+1))
   if(day.toISOString().slice(0,10)!==date||!Number.isFinite(vals[i])) throw Error('Invalid day')
   const pair=sums[day.getUTCFullYear()-2010]
   pair[0]+=Math.round(vals[i]*10); pair[1]++
 })
 return sums.map(([sum,n],i)=>[2010+i,sum/(10*n)])
}
