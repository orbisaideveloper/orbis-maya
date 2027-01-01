import { useCallback,useState } from 'react'
import { useLocale } from '../i18n'
import { ui } from './copy'
import Kundli from './Kundli'
import ChartReport from '../astro/ChartReport'
import { useProfile,type Profile } from '../profile/store'
import BirthLocationField from '../astro/BirthLocationField'
import PersonPicker from '../profile/PersonPicker'
import {useFamily,savePerson,addPerson} from '../profile/family'
import {readSavedChart,saveChart} from '../astro/savedChart'
import {reportCopy,signNames} from '../astro/chartReport'
import {DashaSummary} from '../astro/AstroExtras'
import type { BirthChart } from '../astro/calculate'
import { birthUtc,validLocation } from '../astro/birth'
const labels={bn:{name:'নাম',chart:'কুণ্ডলী',pending:'জন্মতথ্য দিয়ে কুণ্ডলী গণনা করুন।',save:'জন্মতথ্য সংরক্ষণ ও যাচাই করুন',ready:'জন্মতথ্য সংরক্ষিত। গণনার জন্য UTC:',failed:'সঠিক জন্মতারিখ, সময় ও নির্বাচিত স্থান দিন। ঘড়ি পরিবর্তনের দ্ব্যর্থক/অনুপস্থিত সময় হলে সঠিক সময় যাচাই করতে হবে।',login:'জন্মতথ্য সংরক্ষণ করতে লগইন করুন।'},en:{name:'Name',chart:'Birth chart',pending:'Enter birth details to calculate.',save:'Save and validate birth details',ready:'Birth details saved. UTC for calculation:',failed:'Enter a valid birth date, time and selected place. Ambiguous or nonexistent clock-change times require verification.',login:'Sign in to save birth details.'},hi:{name:'नाम',chart:'कुंडली',pending:'जन्म विवरण से गणना करें।',save:'जन्म विवरण सहेजें और जाँचें',ready:'जन्म विवरण सहेजा गया। गणना के लिए UTC:',failed:'सही जन्मतिथि, समय और चयनित स्थान दें। घड़ी परिवर्तन का अस्पष्ट समय सत्यापित करें।',login:'जन्म विवरण सहेजने के लिए लॉगिन करें।'}}
function NewProfileControl({scope,count}:Readonly<{scope:string|null;count:number}>){
 const locale=useLocale(),label={bn:'নতুন প্রোফাইল',hi:'नई प्रोफ़ाइल',en:'New profile'}[locale]
 const [error,setError]=useState(false)
 function create(){try{addPerson(scope!);setError(false)}catch{setError(true)}}
 return <div><button type="button" disabled={!scope||count>=31} onClick={scope?create:undefined} aria-label={label}>＋ {label}</button>{error&&<output className="status-message">{({bn:'প্রোফাইল তৈরি হয়নি। আবার চেষ্টা করুন।',hi:'प्रोफ़ाइल नहीं बनी। फिर प्रयास करें।',en:'Profile could not be created. Try again.'})[locale]}</output>}</div>
}
export default function AstroPanel(){const {scope}=useProfile();const family=useFamily(scope),person=family.people.find(p=>p.id===family.active)!;return <><div className="astro-person-picker"><PersonPicker scope={scope}/><NewProfileControl scope={scope} count={family.people.length}/></div><BirthForm key={`${scope}:${person.id}`} scope={scope} personId={person.id} relation={person.relation} initial={person.profile}/></>}

function ChartOverview({chart,locale,title,pending,calculated,onHouseSelect}:Readonly<{chart:BirthChart|null;locale:ReturnType<typeof useLocale>;title:string;pending:string;calculated:string;onHouseSelect:(house:number)=>void}>){
 const c=reportCopy[locale],moon=chart?.planets.find(p=>p.id==='Moon')
 return <div className="astro-chart-card"><div className="kundli-heading"><h2>{title}</h2><p>{chart?calculated:pending}</p></div>
 <div className={chart?'astro-chart-grid':''}><Kundli chart={chart} onHouseSelect={chart?onHouseSelect:undefined}/>{chart&&<dl className="astro-chart-facts"><dt>{c.asc}</dt><dd>{signNames[locale][Math.floor(chart.ascendant/30)]} {(chart.ascendant%30).toFixed(2)}°</dd>{moon&&<><dt>{c.moon}</dt><dd>{signNames[locale][moon.sign]}</dd></>}</dl>}</div></div>
}
function BirthForm({scope,personId,relation,initial}:Readonly<{scope:string|null;personId:string;relation:string;initial:Profile}>){
 const locale=useLocale(),copy=ui(locale),label=labels[locale]
 const [value,setValue]=useState(initial),[status,setStatus]=useState(''),[chart,setChart]=useState<BirthChart|null>(()=>readSavedChart(scope,personId,initial)),[busy,setBusy]=useState(false),[reportHouse,setReportHouse]=useState<number|null>(null)
 const calculatedLabel={bn:'JPL ডেটায় গ্রহ ও লগ্ন গণনা হয়েছে',hi:'JPL डेटा से ग्रह और लग्न की गणना हुई',en:'Calculated with verified JPL data'}[locale]
 const editLabel={bn:'জন্মতথ্য সংশোধন করুন',hi:'जन्म विवरण बदलें',en:'Edit birth details'}[locale]
 const methodLabel={bn:'গণনার পদ্ধতি ও বিস্তারিত',hi:'गणना की पद्धति और विवरण',en:'Calculation method and details'}[locale]
 const methodNote={bn:'JPL DE440s ও IAU 2006/2000A; জন্মসময় ও স্থান নির্ভুল হওয়া জরুরি। ঐতিহাসিক সময়ের অনিশ্চয়তা থাকতে পারে।',hi:'JPL DE440s और IAU 2006/2000A; सही जन्म समय और स्थान आवश्यक हैं। ऐतिहासिक समय अनिश्चित हो सकता है।',en:'JPL DE440s and IAU 2006/2000A; accurate birth time and place matter. Historical time may be uncertain.'}[locale]
 const failedLabel={bn:'গণনা করা যায়নি। জন্মসময়, স্থান ও গণনার ডেটা যাচাই করুন; সমর্থিত বছর ১৯০০–২১০০ ও অক্ষাংশ ±৬৬°-এর ভিতরে।',hi:'गणना नहीं हुई। जन्म समय, स्थान और गणना डेटा जाँचें; वर्ष 1900–2100 और अक्षांश ±66° के भीतर।',en:'Calculation failed. Verify birth details and calculation data; supported years 1900–2100 and latitude within ±66°.'}[locale]
 const [editing,setEditing]=useState(false)
 const resultChart=editing?null:chart
 const calculateLabel={bn:'সংরক্ষণ ও কুণ্ডলী গণনা করুন',hi:'सहेजें और कुंडली गणना करें',en:'Save and calculate chart'}[locale]
 const closeHouse=useCallback(()=>setReportHouse(null),[])
 async function importBirth(next:Profile){if(!scope||!next.birthLocation){throw new Error('INVALID')}
 const {calculatePreciseChart}=await import('../astro/calculate');const result=await calculatePreciseChart(next.birthDate,next.birthTime,next.birthLocation);savePerson(scope,personId,next,relation);saveChart(scope,personId,next,result);setValue(next);setChart(result);setReportHouse(null);setEditing(false)}
 function update(key:'name'|'birthDate'|'birthTime',next:string){setValue({...value,[key]:next});setStatus('');setChart(null)}
 async function save(){setBusy(true);setChart(null);setReportHouse(null);try{
  if(!scope||!validLocation(value.birthLocation)||!value.birthDate||!value.birthTime)throw new Error('INVALID')
  const utc=birthUtc(value.birthDate,value.birthTime,value.birthLocation.timezone)
  const {calculatePreciseChart}=await import('../astro/calculate');const result=await calculatePreciseChart(value.birthDate,value.birthTime,value.birthLocation);savePerson(scope,personId,value,relation);saveChart(scope,personId,value,result);setChart(result);setEditing(false);setStatus(`${label.ready} ${utc}`)
 }catch{setStatus(failedLabel)}finally{setBusy(false)}}
 return <section className="glass inner-panel astro-panel" aria-label={copy.astro}>
  {resultChart&&<div className="astro-result-profile"><strong>{value.name||label.name}</strong><p>{value.birthDate} · {value.birthTime} · {value.birthPlace}</p><button type="button" onClick={()=>setEditing(true)}>{editLabel}</button></div>}
  {!resultChart&&  <form onSubmit={event=>{event.preventDefault();void save()}}><fieldset disabled={busy} className="birth-fields">
   <label>{label.name}<input maxLength={100} value={value.name} onChange={event=>update('name',event.target.value)}/></label>
   <label>{copy.birthDate}<input type="date" value={value.birthDate} onChange={event=>update('birthDate',event.target.value)}/></label>
   <label>{copy.birthTime}<input type="time" value={value.birthTime} onChange={event=>update('birthTime',event.target.value)}/></label>
   <BirthLocationField place={value.birthPlace} location={value.birthLocation} onChange={(birthPlace,birthLocation)=>{setValue({...value,birthPlace,birthLocation});setStatus('');setChart(null)}}/>
  </fieldset><button type="submit" className="primary-action" disabled={!scope||busy}>{busy?'…':calculateLabel}</button>
  <output className="status-message">{status||(!scope?label.login:'')}</output></form>}
  {resultChart&&status&&<output className="status-message astro-saved-announcement">{status}</output>}
  {(!editing||!chart)&&<ChartOverview chart={chart} locale={locale} title={label.chart} pending={label.pending} calculated={calculatedLabel} onHouseSelect={setReportHouse}/>}
  {resultChart&&<><DashaSummary chart={resultChart}/><ChartReport chart={resultChart} profile={value} house={reportHouse} onHouseClose={closeHouse} onImport={importBirth}/>
  <details className="chart-method"><summary>{methodLabel}</summary><p>{resultChart.engine} · {resultChart.method}</p><p>UTC: {resultChart.utc} · Ayanamsa: {resultChart.ayanamsa.toFixed(4)}° · Ascendant: {resultChart.ascendant.toFixed(4)}°</p><p>{methodNote}</p></details></>}

 </section>
}