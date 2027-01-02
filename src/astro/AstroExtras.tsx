import {Fragment,useEffect,useState,type ReactNode} from 'react'
import {useLocale} from '../i18n'
import type {BirthChart} from './calculate'
import type {Profile} from '../profile/store'
import {planetName,reportCopy,signNames,type ReportLocale} from './chartReport'
import {extraCopy,nakshatraName} from './extraCopy'
import {currentDasha,dashaChildren,getNakshatra,vimshottariTimeline,type DashaPeriod} from './periods'
import {fullSignAspects,navamshaSign,saturnMoonPhase,transitHouses} from './calculatedRelations'
import {CurrentResult} from './CurrentDetails'
import {useEvaluationTime} from './useCurrentReading'
import {currentReading} from './currentReading'
import {houseExplanation,interpretationCopy,periodReading} from './interpretation'
import ReadingRows from './ReadingRows'

function natalPeriods(chart:BirthChart,now:number){
 const moon=chart.planets.find(p=>p.id==='Moon')
 if(!moon)return null
 const timeline=vimshottariTimeline(chart.utc,moon.longitude)
 return {moon,timeline,current:currentDasha(timeline,now,Date.parse(chart.utc))}
}
export function DashaSummary({chart}:Readonly<{chart:BirthChart}>){
 const locale=useLocale(),c=extraCopy[locale],now=useEvaluationTime()
 const result=natalPeriods(chart,now)
 if(!result)return null
 const nak=getNakshatra(result.moon.longitude),current=result.current
 return <section className="astro-dasha-summary" aria-label={c.current}>
 <p>{c.nakshatra}: <strong>{nakshatraName(nak.index,locale)}</strong> · {c.pada} {nak.pada}</p>
 <h3>{c.current}</h3>{current?<><strong>{planetName(current.maha.lord,locale)} · {c.maha}</strong><p>{planetName(current.antara.lord,locale)} · {c.antara} / {planetName(current.pratyantara.lord,locale)} · {c.pratyantara}</p></>:<p>{c.unavailable}</p>}
 </section>
}
function formatPeriod(p:DashaPeriod,locale:ReportLocale,timezone:string){
 const f=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:timezone})
 return f.format(p.startMs)+' – '+f.format(p.endMs)
}
function PeriodButtons({periods,selected,onSelect,locale,timezone,detail}:Readonly<{periods:readonly DashaPeriod[];selected:number;onSelect:(index:number)=>void;locale:ReportLocale;timezone:string;detail:ReactNode}>){
 return <div className="astro-period-list">{periods.map((p,i)=><Fragment key={p.startMs}><button data-report-value type="button" aria-pressed={selected===i} onClick={()=>onSelect(i)}><strong>{planetName(p.lord,locale)}</strong><small>{formatPeriod(p,locale,timezone)}</small></button>{selected===i&&detail}</Fragment>)}</div>
}
function SelectedPeriod({chart,period,locale,level,timezone,parents}:Readonly<{chart:BirthChart;period:DashaPeriod;locale:ReportLocale;level:string;timezone:string;parents:readonly DashaPeriod['lord'][]}>){
 return <section className="astro-period-reading" aria-label={level}>
 <h5>{planetName(period.lord,locale)} · {level}</h5>
 <p>{formatPeriod(period,locale,timezone)}</p>
 <ReadingRows rows={periodReading(chart,period.lord,locale,parents)}/>
 </section>
}
function selectedIndex(periods:readonly DashaPeriod[],explicit:number|null,current:DashaPeriod|undefined){
 return explicit??Math.max(0,periods.findIndex(p=>p.startMs===current?.startMs))
}
function DashaTree({chart,profile,locale}:Readonly<{chart:BirthChart;profile:Profile;locale:ReportLocale}>){
 const c=extraCopy[locale],reading=interpretationCopy[locale],now=useEvaluationTime(),data=natalPeriods(chart,now)
 const [mahaIndex,setMahaIndex]=useState<number|null>(null),[antaraIndex,setAntaraIndex]=useState<number|null>(null),[pratyantaraIndex,setPratyantaraIndex]=useState<number|null>(null)
 if(!data)return <p>{c.unavailable}</p>
 const tz=profile.birthLocation?.timezone??'UTC'
 const mahaChoice=selectedIndex(data.timeline,mahaIndex,data.current?.maha)
 const maha=data.timeline[mahaChoice],antaras=dashaChildren(maha)
 const antaraChoice=selectedIndex(antaras,antaraIndex,data.current?.antara)
 const antara=antaras[antaraChoice],pratyantaras=dashaChildren(antara)
 const pratyantaraChoice=selectedIndex(pratyantaras,pratyantaraIndex,data.current?.pratyantara)
 return <section className="astro-dasha-details"><DashaSummary chart={chart}/><p>{reading.periodMeaning}</p>
 <p>{c.birthBalance}: {formatPeriod({ ...data.timeline[0], startMs:Date.parse(chart.utc) },locale,tz)}</p>
 <h4>{c.timeline}</h4><PeriodButtons periods={data.timeline} selected={mahaChoice} onSelect={i=>{setMahaIndex(i);setAntaraIndex(null);setPratyantaraIndex(null)}} locale={locale} timezone={tz} detail={<SelectedPeriod chart={chart} period={maha} locale={locale} level={c.maha} timezone={tz} parents={[]}/>}/>
 <h4>{planetName(maha.lord,locale)} · {c.antara}</h4><PeriodButtons periods={antaras} selected={antaraChoice} onSelect={i=>{setAntaraIndex(i);setPratyantaraIndex(null)}} locale={locale} timezone={tz} detail={<SelectedPeriod chart={chart} period={antara} locale={locale} level={c.antara} timezone={tz} parents={[maha.lord]}/>}/>
 <h4>{planetName(antara.lord,locale)} · {c.pratyantara}</h4><PeriodButtons periods={pratyantaras} selected={pratyantaraChoice} onSelect={setPratyantaraIndex} locale={locale} timezone={tz} detail={<SelectedPeriod chart={chart} period={pratyantaras[pratyantaraChoice]} locale={locale} level={c.pratyantara} timezone={tz} parents={[maha.lord,antara.lord]}/>}/>
 </section>
}
export function DashaDetails(props:Readonly<{chart:BirthChart;profile:Profile;locale:ReportLocale}>){
 const {chart}=props
 return <DashaTree key={JSON.stringify([chart.utc,chart.ascendant,chart.planets])} {...props}/>
}
export function NakshatraDetails({chart,locale}:Readonly<{chart:BirthChart;locale:ReportLocale}>){
 const c=extraCopy[locale],r=reportCopy[locale]
 return <div className="report-table"><table><thead><tr><th>{r.planet}</th><th>{c.nakshatra}</th><th>{c.pada}</th><th>{c.lord}</th></tr></thead><tbody>{chart.planets.map(p=>{const n=getNakshatra(p.longitude);return <tr key={p.id}><th scope="row">{planetName(p.id,locale)}</th><td>{nakshatraName(n.index,locale)}</td><td>{n.pada}</td><td>{planetName(n.lord,locale)}</td></tr>})}</tbody></table></div>
}
export function AspectDetails({chart,locale}:Readonly<{chart:BirthChart;locale:ReportLocale}>){
 const c=extraCopy[locale],r=reportCopy[locale]
 return <><h4>{c.signAspect}</h4><div className="report-table"><table><thead><tr><th>{r.planet}</th><th>{c.from}</th><th>{c.to}</th></tr></thead><tbody>{fullSignAspects(chart).map(p=><tr key={p.id}><th scope="row">{planetName(p.id,locale)}</th><td>{p.from}</td><td>{p.to.join(', ')}</td></tr>)}</tbody></table></div><p>{c.aspectLimit}</p></>
}
export function DivisionDetails({chart,locale}:Readonly<{chart:BirthChart;locale:ReportLocale}>){
 const c=extraCopy[locale],r=reportCopy[locale]
 return <><h4>{c.navamsa}</h4><p>{r.asc}: {signNames[locale][navamshaSign(chart.ascendant)]}</p><div className="report-table"><table><thead><tr><th>{r.planet}</th><th>{r.sign}</th><th>D9</th></tr></thead><tbody>{chart.planets.map(p=><tr key={p.id}><th scope="row">{planetName(p.id,locale)}</th><td>{signNames[locale][p.sign]}</td><td>{signNames[locale][navamshaSign(p.longitude)]}</td></tr>)}</tbody></table></div><p>{c.vargaLimit}</p></>
}
const utcLocation={label:'UTC',latitude:0,longitude:0,timezone:'UTC'}
export function TransitDetails({chart,locale,profile}:Readonly<{chart:BirthChart;locale:ReportLocale;profile?:Profile}>){
 const c=extraCopy[locale],r=reportCopy[locale],instant=useEvaluationTime(),location=profile?.birthLocation??utcLocation
 const [state,setState]=useState<{instant:number;location:typeof location;result:BirthChart|null}|null>(null),[attempt,setAttempt]=useState(0)
 const ready=state?.instant===instant&&state.location===location, result=ready?state.result:null,failed=ready&&!result
 useEffect(()=>{
  let active=true
  void import('./calculate').then(async({calculateSkyAt})=>{
   const next=await calculateSkyAt(instant,location)
   if(active)setState({instant,location,result:next})
  }).catch(()=>{if(active)setState({instant,location,result:null})})
  return()=>{active=false}
 },[attempt,instant,location])
 if(failed)return <><p data-report-pending>{c.unavailable}</p><button type="button" onClick={()=>{setState(null);setAttempt(n=>n+1)}}>{c.retry}</button></>
 if(!result)return <output data-report-pending>{c.loading}</output>
 const phase=saturnMoonPhase(chart,result),moon=chart.planets.find(p=>p.id==='Moon'),saturn=result.planets.find(p=>p.id==='Saturn')
 return <><p>{c.transitTime}: {result.utc}</p><h4>{c.sade}: {phase?c.phases[phase]:c.unavailable}</h4>{moon&&saturn&&<p>{planetName('Moon',locale)} ({signNames[locale][moon.sign]}) · {planetName('Saturn',locale)} ({signNames[locale][saturn.sign]})</p>}<div className="report-table"><table><thead><tr><th>{r.planet}</th><th>{r.sign}</th><th>{r.house}</th><th>{r.degree}</th></tr></thead><tbody>{transitHouses(chart,result).map(p=><tr key={p.id}><th scope="row">{planetName(p.id,locale)}</th><td>{signNames[locale][p.sign]}</td><td>{p.house}</td><td>{p.degree.toFixed(2)}°</td></tr>)}</tbody></table></div><p>{c.transitLimit}</p>
 {profile?.birthLocation&&moon&&<TransitCurrent chart={chart} sky={result} timezone={location.timezone}/>}</>
}
function TransitCurrent({chart,sky,timezone}:Readonly<{chart:BirthChart;sky:BirthChart;timezone:string}>){
 const locale=useLocale()
 let reading:ReturnType<typeof currentReading>
 try{reading=currentReading(chart,sky,Date.parse(sky.utc))}
 catch{return <p>{extraCopy[locale].unavailable}</p>}
 return <CurrentResult reading={reading} timezone={timezone}/>
}
const lifeHouses=[[5,9],[10,6],[2,11,12],[7],[4],[1,3,8]]
export function LifeDetails({chart,locale}:Readonly<{chart:BirthChart;locale:ReportLocale}>){
 const c=extraCopy[locale]
 return <><p>{c.lifeLimit}</p>{lifeHouses.map((houses,i)=><details key={c.life[i]}><summary>{c.life[i]}</summary>{houses.map(h=><section key={h}><ReadingRows rows={houseExplanation(chart,h,locale)}/></section>)}</details>)}</>
}
