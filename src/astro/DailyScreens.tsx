import {useEffect,useMemo,useState} from 'react'
import {useLocale} from '../i18n'
import {useProfile} from '../profile/store'
import {useFamily} from '../profile/family'
import PersonPicker from '../profile/PersonPicker'
import {readSavedChart} from './savedChart'
import {CurrentResult} from './CurrentDetails'
import {useCurrentReading,useEvaluationTime} from './useCurrentReading'
import {birthUtc,validLocation,type BirthLocation} from './birth'
import {birthPanchangaWeekday,dailyPanchanga,localDayAt,panchangaAt} from './panchanga'
import {extraCopy,nakshatraName} from './extraCopy'
import {planetName,signNames,type ReportLocale} from './chartReport'
import {calculateSkyAt,type BirthChart} from './calculate'
import {moonTransitTendency} from './currentReading'
import BirthLocationField from './BirthLocationField'
import copy from './currentCopy.json'

const blankLocation={place:'',location:undefined as BirthLocation|undefined}
type Calendar=Awaited<ReturnType<typeof dailyPanchanga>>
type Limbs=ReturnType<typeof panchangaAt>
function tithiLabel(limbs:Limbs,locale:ReportLocale){
 const c=copy[locale],index=limbs.tithi===29?15:limbs.tithi%15
 return (limbs.tithi<15?c.shukla:c.krishna)+' · '+c.tithis[index]
}
function limbRows(limbs:Limbs,locale:ReportLocale){
 const c=copy[locale]
 return [
  {kind:'tithi' as const,label:c.tithi,value:tithiLabel(limbs,locale)},
  {kind:'nakshatra' as const,label:c.nakshatra,value:nakshatraName(limbs.nakshatra,locale)},
  {kind:'yoga' as const,label:c.yoga,value:c.yogas[limbs.yoga]},
  {kind:'karana' as const,label:c.karana,value:c.karanas[limbs.karana]},
 ]
}
function PanchangaTable({limbs,at,timezone,changes,weekdayAt=at}:Readonly<{limbs:Limbs;at:number;timezone:string;changes?:Calendar['changes'];weekdayAt?:number}>){
 const locale=useLocale(),c=copy[locale],format=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:timezone})
 return <div className="report-table"><table><thead><tr><th>{c.panchang}</th><th>{format.format(at)}</th>{changes&&<th>{c.until}</th>}</tr></thead><tbody>
 <tr><th scope="row">{c.weekday}</th><td>{new Intl.DateTimeFormat(locale,{weekday:'long',timeZone:timezone}).format(weekdayAt)}</td>{changes&&<td>—</td>}</tr>
 {limbRows(limbs,locale).map(row=><tr key={row.kind}><th scope="row">{row.label}</th><td>{row.value}</td>{changes&&<td>{format.format(changes[row.kind])}</td>}</tr>)}
 </tbody></table></div>
}
export function BirthPanchanga({chart,timezone,location}:Readonly<{chart:BirthChart;timezone:string;location?:BirthLocation}>){
 const locale=useLocale(),sun=chart.planets.find(p=>p.id==='Sun'),moon=chart.planets.find(p=>p.id==='Moon'),at=Date.parse(chart.utc)
 const [opened,setOpened]=useState(false),[weekday,setWeekday]=useState<number|null|undefined>(undefined)
 useEffect(()=>{
  if(!opened||!location)return
  let active=true
  void birthPanchangaWeekday(at,location).then(value=>{if(active)setWeekday(value)}).catch(()=>{if(active)setWeekday(null)})
  return ()=>{active=false}
 },[opened,at,location])
 const status=location&&sun&&moon&&weekday===undefined?extraCopy[locale].loading:extraCopy[locale].unavailable
 return <details data-birth-panchanga-ready={sun&&moon&&typeof weekday==='number'?true:undefined} onToggle={e=>setOpened(e.currentTarget.open)}><summary>{copy[locale].birthPanchang}</summary>{sun&&moon&&typeof weekday==='number'?<PanchangaTable limbs={panchangaAt({sun:sun.longitude,moon:moon.longitude})} at={at} timezone={timezone} weekdayAt={weekday}/>:<p>{status}</p>}</details>
}
function CalendarView({calendar,location}:Readonly<{calendar:Calendar;location:BirthLocation}>){
 const locale=useLocale(),c=copy[locale],format=new Intl.DateTimeFormat(locale,{timeStyle:'short',timeZone:calendar.timezone})
 return <article className="astro-chart-card">
 <h2 className="panchanga-heading">{c.calendarResult}</h2><h3>{location.label}</h3><p className="panchanga-meta">{new Intl.DateTimeFormat(locale,{dateStyle:"long",timeZone:calendar.timezone}).format(calendar.at)} · {calendar.timezone}</p>
 <div className="panchanga-solar"><div>{c.sunrise}<strong>{format.format(calendar.rise!)}</strong></div><div>{c.sunset}<strong>{format.format(calendar.set!)}</strong></div></div>
 <PanchangaTable limbs={calendar.limbs} at={calendar.at} timezone={calendar.timezone} changes={calendar.changes}/>
 {Object.entries(calendar.timeline).map(([kind,events])=>events.length>0&&<details key={kind}><summary>{c[kind as keyof Calendar['timeline']]} · {c.until}</summary>{events.map(event=><p key={event.at}>{new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:calendar.timezone}).format(event.at)} → {limbRows(event.limbs,locale).find(row=>row.kind===kind)?.value}</p>)}</details>)}
 <p>{c.sunrise} · {signNames[locale][calendar.limbs.sunSign]} ({planetName('Sun',locale)}) · {signNames[locale][calendar.limbs.moonSign]} ({planetName('Moon',locale)})</p>
 <small>{({bn:'স্থানীয় সূর্যোদয়ে দিনের পঞ্চাঙ্গ; পরিবর্তনের সময় সারণিতে। সূর্যোদয় ও সূর্যাস্ত সমুদ্রতল ও গড় বায়ুমণ্ডল ধরে অনুমান।',en:'Panchanga at local sunrise; table shows transition times. Rise/set estimates use sea level and average refraction.',hi:'स्थानीय सूर्योदय का पंचांग; परिवर्तन समय तालिका में। सूर्योदय और सूर्यास्त समुद्र तल और औसत अपवर्तन पर आधारित अनुमान हैं।'})[locale]}</small>
 <h4>{({bn:'প্রচলিত দিনের সময়',en:'Traditional daytime intervals',hi:'पारंपरिक दैनिक समय'})[locale]}</h4>
 <p>{({bn:'রাহুকাল',en:'Rahu Kalam',hi:'राहुकाल'})[locale]}: {format.format(calendar.daylight.rahu.start)} – {format.format(calendar.daylight.rahu.end)}</p>
 <p>{({bn:'অভিজিৎ মুহূর্ত (মধ্যাহ্নের প্রথাগত অংশ)',en:'Abhijit Muhurta (traditional midday interval)',hi:'अभिजित मुहूर्त (पारंपरिक मध्याह्न अवधि)'})[locale]}: {format.format(calendar.daylight.abhijit.start)} – {format.format(calendar.daylight.abhijit.end)}</p>
 <small>{({bn:'সম্পূর্ণ শুভ মুহূর্ত নির্ধারণ নয়; আঞ্চলিক বিধি আলাদা হতে পারে।',en:'Not a complete auspicious-time determination; regional conventions can differ.',hi:'पूर्ण शुभ मुहूर्त निर्धारण नहीं; क्षेत्रीय नियम अलग हो सकते हैं।'})[locale]}</small>
 <GeneralRashi at={calendar.at} location={location}/>
 </article>
}
function GeneralRashi({at,location}:Readonly<{at:number;location:BirthLocation}>){
 const locale=useLocale(),c=copy[locale],[state,setState]=useState<{at:number;chart:BirthChart|null}|null>(null),[sign,setSign]=useState(0)
 useEffect(()=>{let active=true;void calculateSkyAt(at,location).then(next=>{if(active)setState({at,chart:next})}).catch(()=>{if(active)setState({at,chart:null})});return ()=>{active=false}},[at,location])
 const sky=state?.at===at?state.chart:null
 const title={bn:'সাধারণ রাশিফল (জন্মছক নয়)',en:'General Moon-sign guidance (not personal)',hi:'सामान्य चंद्र राशि मार्गदर्शन (व्यक्तिगत नहीं)'}[locale]
 return <section><h3>{title}</h3><label>{title}<select value={sign} onChange={e=>setSign(Number(e.target.value))}>{signNames[locale].map((name,i)=><option key={name} value={i}>{name}</option>)}</select></label>{sky?sky.planets.map(p=><p key={p.id}>{planetName(p.id,locale)} · {c[moonTransitTendency(p.id,(p.sign-sign+12)%12+1)]}</p>):<p>{extraCopy[locale].unavailable}</p>}</section>
}
function CalendarResult({calendar,location}:Readonly<{calendar:Calendar|null|undefined;location:BirthLocation}>){
 const locale=useLocale()
 if(calendar)return <CalendarView calendar={calendar} location={location}/>
 return <output className="status-message">{calendar===undefined?extraCopy[locale].loading:extraCopy[locale].unavailable}</output>
}
export function DailyPanchangaScreen(){
 const locale=useLocale(),c=copy[locale],instant=useEvaluationTime()
 const [selection,setSelection]=useState(blankLocation),[date,setDate]=useState(''),[submitted,setSubmitted]=useState(false)
 const [state,setState]=useState<{key:string;calendar:Calendar|null}|null>(null)
 const location=validLocation(selection.location)?selection.location:undefined
 const timezone=location?.timezone??Intl.DateTimeFormat().resolvedOptions().timeZone,day=date||localDayAt(instant,timezone)
 const key=JSON.stringify([day,location])
 useEffect(()=>{
  if(!location||!submitted)return
  let active=true
  void dailyPanchanga(day,location).then(calendar=>{if(active)setState({key,calendar})}).catch(()=>{if(active)setState({key,calendar:null})})
  return ()=>{active=false}
 },[day,location,key,submitted])
 const calendar=state?.key===key?state.calendar:undefined
 if(submitted&&location)return <section className="astro-daily-screen"><button type="button" onClick={()=>setSubmitted(false)}>{c.editSelection}</button><CalendarResult calendar={calendar} location={location}/></section>
 return <section className="astro-daily-screen"><div className="astro-chart-card panchanga-intro"><h2>{c.calendarIntro}</h2><p>{c.calendarHint}</p>
 <div className="panchanga-date-row"><label>{c.calendarDate}<input type="date" value={day} onChange={e=>setDate(e.target.value)}/></label><button type="button" onClick={()=>setDate('')}>{c.calendarNow}</button></div>
 <p className="panchanga-meta">{new Intl.DateTimeFormat(locale,{dateStyle:"long",timeZone:"UTC"}).format(Date.parse(day+"T12:00:00Z"))}</p>
 <BirthLocationField place={selection.place} location={selection.location} placeLabel={c.calendarPlace} onChange={(place,next)=>setSelection({place,location:next})}/>
 {location?<><p className="panchanga-meta">{c.currentTime}: {new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:timezone}).format(instant)} ({timezone})</p><button type="button" onClick={()=>setSubmitted(true)}>{c.showCalendar}</button></>:<p>{c.noLocation}</p>}
 </div>
 </section>
}
function localDateTime(at:number,timezone:string){
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(at)
 return localDayAt(at,timezone)+'T'+clock
}
function chosenInstant(selected:string,location:BirthLocation|undefined,instant:number){
 if(!selected||!location)return {at:instant,invalid:false}
 try{return {at:Date.parse(birthUtc(selected.slice(0,10),selected.slice(11,16),location.timezone)),invalid:false}}
 catch{return {at:instant,invalid:true}}
}
function PersonalResult({natal,location,invalid,reading}:Readonly<{natal:BirthChart|null;location:BirthLocation|undefined;invalid:boolean;reading:ReturnType<typeof useCurrentReading>}>){
 const locale=useLocale(),c=copy[locale]
 if(!natal||!location)return <p><a href="#/astro">{c.missing}</a></p>
 if(invalid)return <p role="alert">{extraCopy[locale].unavailable}</p>
 if(reading)return <article className="astro-chart-card"><CurrentResult reading={reading} timezone={location.timezone}/></article>
 return <output className="status-message">{reading===undefined?extraCopy[locale].loading:extraCopy[locale].unavailable}</output>
}
export default function PersonalToday(){
 const locale=useLocale(),c=copy[locale],{scope}=useProfile(),family=useFamily(scope),person=family.people.find(p=>p.id===family.active)!
 const profile=person.profile,natal=useMemo(()=>readSavedChart(scope,person.id,profile),[scope,person.id,profile])
 const instant=useEvaluationTime(),[selected,setSelected]=useState('')
 const location=profile.birthLocation
 const {at,invalid}=chosenInstant(selected,location,instant)
 const reading=useCurrentReading(invalid?null:natal,location,at)
 return <section className="astro-daily-screen"><div className="astro-chart-card"><PersonPicker scope={scope}/><div className="natal-current-context"><strong>{c.birthDetails}</strong><span>{person.profile.name}</span><span>{c.birthDateTime}: {profile.birthDate||"—"} · {profile.birthTime||"—"}</span><span>{c.birthPlaceLabel}: {profile.birthPlace||"—"} {location?.timezone}</span></div><label>{c.date}<input type="datetime-local" value={selected||localDateTime(instant,location?.timezone??Intl.DateTimeFormat().resolvedOptions().timeZone)} onChange={e=>setSelected(e.target.value)}/></label><button type="button" onClick={()=>setSelected('')}>{c.now}</button></div>
 <PersonalResult natal={natal} location={location} invalid={invalid} reading={reading}/>
 </section>
}
