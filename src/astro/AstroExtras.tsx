import {useEffect,useState} from 'react'
import {useLocale} from '../i18n'
import type {BirthChart} from './calculate'
import type {Profile} from '../profile/store'
import {planetName,reportCopy,signNames,type ReportLocale} from './chartReport'
import {extraCopy,nakshatraName} from './extraCopy'
import {currentDasha,dashaChildren,getNakshatra,vimshottariTimeline,type DashaPeriod} from './periods'
import {fullSignAspects,navamshaSign,saturnMoonPhase,transitHouses} from './calculatedRelations'
import {houseExplanation} from './interpretation'

function natalPeriods(chart:BirthChart,now:number){
 const moon=chart.planets.find(p=>p.id==='Moon')
 if(!moon)return null
 const timeline=vimshottariTimeline(chart.utc,moon.longitude)
 return {moon,timeline,current:currentDasha(timeline,now,Date.parse(chart.utc))}
}
export function DashaSummary({chart}:Readonly<{chart:BirthChart}>){
 const locale=useLocale(),c=extraCopy[locale],[now]=useState(Date.now)
 const result=natalPeriods(chart,now)
 if(!result)return null
 const nak=getNakshatra(result.moon.longitude),current=result.current
 return <section className="astro-dasha-summary" aria-label={c.current}>
 <p>{c.nakshatra}: <strong>{nakshatraName(nak.index,locale)}</strong> · {c.pada} {nak.pada}</p>
 <h3>{c.current}</h3>{current?<><strong>{planetName(current.maha.lord,locale)} · {c.maha}</strong><p>{planetName(current.antara.lord,locale)} · {c.antara} / {planetName(current.pratyantara.lord,locale)} · {c.pratyantara}</p></>:<p>{c.unavailable}</p>}
 <small>{c.underReview}</small></section>
}
function formatPeriod(p:DashaPeriod,locale:ReportLocale,timezone:string){
 const f=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:timezone})
 return f.format(p.startMs)+' – '+f.format(p.endMs)
}
function PeriodButtons({periods,selected,onSelect,locale,timezone}:Readonly<{periods:readonly DashaPeriod[];selected:number;onSelect:(index:number)=>void;locale:ReportLocale;timezone:string}>){
 return <div className="astro-period-list">{periods.map((p,i)=><button type="button" key={p.startMs} aria-pressed={selected===i} onClick={()=>onSelect(i)}><strong>{planetName(p.lord,locale)}</strong><small>{formatPeriod(p,locale,timezone)}</small></button>)}</div>
}
export function DashaDetails({chart,profile,locale}:Readonly<{chart:BirthChart;profile:Profile;locale:ReportLocale}>){
 const c=extraCopy[locale],[now]=useState(Date.now),data=natalPeriods(chart,now)
 const [mahaIndex,setMahaIndex]=useState<number|null>(null),[antaraIndex,setAntaraIndex]=useState<number|null>(null)
 if(!data)return <p>{c.unavailable}</p>
 const tz=profile.birthLocation?.timezone??'UTC'
 const mahaChoice=mahaIndex??Math.max(0,data.timeline.findIndex(p=>p.startMs===data.current?.maha.startMs))
 const maha=data.timeline[mahaChoice]
 const antaras=dashaChildren(maha),antaraChoice=antaraIndex??Math.max(0,antaras.findIndex(p=>p.startMs===data.current?.antara.startMs))
 const antara=antaras[antaraChoice]
 return <section className="astro-dasha-details"><DashaSummary chart={chart}/><p>{c.yearMethod} ({tz})</p>
 <p>{c.birthBalance}: {formatPeriod({ ...data.timeline[0], startMs:Date.parse(chart.utc) },locale,tz)}</p>
 <h4>{c.timeline}</h4><PeriodButtons periods={data.timeline} selected={mahaChoice} onSelect={i=>{setMahaIndex(i);setAntaraIndex(null)}} locale={locale} timezone={tz}/>
 <h4>{planetName(maha.lord,locale)} · {c.antara}</h4><PeriodButtons periods={antaras} selected={antaraChoice} onSelect={setAntaraIndex} locale={locale} timezone={tz}/>
 <h4>{planetName(antara.lord,locale)} · {c.pratyantara}</h4><ul className="astro-period-output">{dashaChildren(antara).map(p=><li key={p.startMs}><strong>{planetName(p.lord,locale)}</strong><span>{formatPeriod(p,locale,tz)}</span></li>)}</ul>
 <p>{c.underReview}</p></section>
}
export function NakshatraDetails({chart,locale}:Readonly<{chart:BirthChart;locale:ReportLocale}>){
 const c=extraCopy[locale],r=reportCopy[locale]
 return <div className="report-table"><table><thead><tr><th>{r.planet}</th><th>{c.nakshatra}</th><th>{c.pada}</th><th>{c.lord}</th></tr></thead><tbody>{chart.planets.map(p=>{const n=getNakshatra(p.longitude);return <tr key={p.id}><th scope="row">{planetName(p.id,locale)}</th><td>{nakshatraName(n.index,locale)}</td><td>{n.pada}</td><td>{planetName(n.lord,locale)}</td></tr>})}</tbody></table></div>
}
export function AspectDetails({chart,locale}:Readonly<{chart:BirthChart;locale:ReportLocale}>){
 const c=extraCopy[locale],r=reportCopy[locale]
 return <><h4>{c.signAspect}</h4><div className="report-table"><table><thead><tr><th>{r.planet}</th><th>{c.from}</th><th>{c.to}</th></tr></thead><tbody>{fullSignAspects(chart).map(p=><tr key={p.id}><th scope="row">{planetName(p.id,locale)}</th><td>{p.from}</td><td>{p.to.join(', ')}</td></tr>)}</tbody></table></div><p>{c.aspectLimit}</p><p>{c.underReview}</p></>
}
export function DivisionDetails({chart,locale}:Readonly<{chart:BirthChart;locale:ReportLocale}>){
 const c=extraCopy[locale],r=reportCopy[locale]
 return <><h4>{c.navamsa}</h4><p>{r.asc}: {signNames[locale][navamshaSign(chart.ascendant)]}</p><div className="report-table"><table><thead><tr><th>{r.planet}</th><th>{r.sign}</th><th>D9</th></tr></thead><tbody>{chart.planets.map(p=><tr key={p.id}><th scope="row">{planetName(p.id,locale)}</th><td>{signNames[locale][p.sign]}</td><td>{signNames[locale][navamshaSign(p.longitude)]}</td></tr>)}</tbody></table></div><p>{c.vargaLimit}</p><p>{c.underReview}</p></>
}
export function TransitDetails({chart,locale}:Readonly<{chart:BirthChart;locale:ReportLocale}>){
 const c=extraCopy[locale],r=reportCopy[locale]
 const [result,setResult]=useState<BirthChart|null>(null),[attempt,setAttempt]=useState(0),[failed,setFailed]=useState(false)
 useEffect(()=>{
  let active=true
  void import('./calculate').then(async({calculatePreciseChart})=>{
   const stamp=new Date().toISOString(),next=await calculatePreciseChart(stamp.slice(0,10),stamp.slice(11,16),{label:'UTC',latitude:0,longitude:0,timezone:'UTC'})
   if(active)setResult(next)
  }).catch(()=>{if(active)setFailed(true)})
  return()=>{active=false}
 },[attempt])
 if(failed)return <><p>{c.unavailable}</p><button type="button" onClick={()=>{setFailed(false);setAttempt(n=>n+1)}}>{c.retry}</button></>
 if(!result)return <output>{c.loading}</output>
 const phase=saturnMoonPhase(chart,result)
 return <><p>{c.transitTime}: {result.utc}</p><h4>{c.sade}: {phase?c.phases[phase]:c.unavailable}</h4><div className="report-table"><table><thead><tr><th>{r.planet}</th><th>{r.sign}</th><th>{r.house}</th><th>{r.degree}</th></tr></thead><tbody>{transitHouses(chart,result).map(p=><tr key={p.id}><th scope="row">{planetName(p.id,locale)}</th><td>{signNames[locale][p.sign]}</td><td>{p.house}</td><td>{p.degree.toFixed(2)}°</td></tr>)}</tbody></table></div><p>{c.transitLimit}</p><p>{c.underReview}</p></>
}
const lifeHouses=[[4,5,9],[10,6],[2,11,12],[7],[2,4],[1,3,8]]
export function LifeDetails({chart,locale}:Readonly<{chart:BirthChart;locale:ReportLocale}>){
 const c=extraCopy[locale]
 return <><p>{c.lifeLimit}</p>{lifeHouses.map((houses,i)=><details key={c.life[i]}><summary>{c.life[i]}</summary>{houses.map(h=><section key={h}>{houseExplanation(chart,h,locale).map(row=><p key={JSON.stringify(row)}>{row.join(' · ')}</p>)}</section>)}</details>)}</>
}
