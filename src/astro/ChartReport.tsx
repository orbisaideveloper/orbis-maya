import {houseExplanation,interpretationCopy,methodologyRows} from './interpretation'
import { useCallback,useLayoutEffect,useMemo,useRef,useState } from 'react'
import type { BirthChart } from './calculate'
import type { Profile } from '../profile/store'
import { useLocale } from '../i18n'
import { chartRows,chartText,planetName,reportCopy,signNames,type ReportLocale } from './chartReport'
import { downloadWorkbook,printReport,reportHtml,workbookBytes } from './exportChart'
import ReadingRows from './ReadingRows'
import Icon from '../design/Icon'
import {android,shareAndroid} from '../android'
import ReportPopup from './ReportPopup'
import {extraCopy} from './extraCopy'
import {snapshotRows} from './reportSnapshot'
import {nativePrint,nativeSave} from './reportNative'
import {CurrentHouse} from './CurrentDetails'
import {BirthPanchanga} from './DailyScreens'
import {AspectDetails,DashaDetails,DivisionDetails,LifeDetails,NakshatraDetails,TransitDetails} from './AstroExtras'
type ExtraMode='dasha'|'aspects'|'divisions'|'transits'|'life'
type Mode='full'|'planets'|'houses'|'method'|ExtraMode
const menuModes=['houses','planets','dasha','aspects','divisions','transits','life','full'] as const
const houseNumbers=Array.from({length:12},(_,index)=>index+1)
function PlanetTable({planets,locale}:Readonly<{planets:BirthChart['planets'];locale:ReportLocale}>){
 const c=reportCopy[locale]
 return <div className="report-table"><table><thead><tr><th>{c.planet}</th><th>{c.sign}</th><th>{c.degree}</th><th>{c.house}</th><th>{c.motion}</th></tr></thead><tbody>{planets.map(p=><tr key={p.id}><th scope="row">{planetName(p.id,locale)}</th><td>{signNames[locale][p.sign]}</td><td>{p.degree.toFixed(2)}°</td><td>{p.house}</td><td>{p.retrograde?c.retro:c.direct}</td></tr>)}</tbody></table></div>
}
function HouseTable({chart,locale}:Readonly<{chart:BirthChart;locale:ReportLocale}>){
 const c=reportCopy[locale]
 return <div className="report-table"><table><thead><tr><th>{c.house}</th><th>{c.sign}</th><th>{c.planet}</th></tr></thead><tbody>{houseNumbers.map(house=><tr key={house}><th scope="row">{house}</th><td>{signNames[locale][(Math.floor(chart.ascendant/30)+house-1)%12]}</td><td>{chart.planets.filter(p=>p.house===house).map(p=>planetName(p.id,locale)).join(', ')||c.empty}</td></tr>)}</tbody></table></div>
}
function ExtraDisplay({mode,chart,profile,locale}:Readonly<{mode:ExtraMode;chart:BirthChart;profile:Profile;locale:ReportLocale}>){
 switch(mode){
 case 'dasha':return <DashaDetails chart={chart} profile={profile} locale={locale}/>
 case 'aspects':return <AspectDetails chart={chart} locale={locale}/>
 case 'divisions':return <DivisionDetails chart={chart} locale={locale}/>
 case 'transits':return <TransitDetails chart={chart} locale={locale} profile={profile}/>
 case 'life':return <LifeDetails chart={chart} locale={locale}/>
 }
}
function ReportIdentity({chart,profile,locale}:Readonly<{chart:BirthChart;profile:Profile;locale:ReportLocale}>){
 const c=reportCopy[locale]
 return <><p>{profile.name} · {profile.birthDate} · {profile.birthTime}</p><p>{profile.birthPlace}</p><p>{c.asc}: {signNames[locale][Math.floor(chart.ascendant/30)]} {(chart.ascendant%30).toFixed(2)}°</p></>
}
function reportPlanets(chart:BirthChart,house:number|null){return house===null?chart.planets:chart.planets.filter(p=>p.house===house)}
function reportVisibility(house:number|null,mode:Mode|null){
 return {showIdentity:house===null&&(mode==='full'||mode==='method'),showPlanets:house!==null||mode==='full'||mode==='planets',showHouses:house===null&&(mode==='full'||mode==='houses'),showExplanation:house!==null||mode==='houses',showNakshatra:house===null&&mode==='planets'}
}
function HouseReadings({chart,house,locale}:Readonly<{chart:BirthChart;house:number|null;locale:ReportLocale}>){
 const c=interpretationCopy[locale]
 return <section aria-label={c.title}><h3>{c.title}</h3><p>{c.local}</p>
 {house===null?houseNumbers.map(h=>{
  const [title,...rows]=houseExplanation(chart,h,locale)
  return <details key={h}><summary>{title[0]}</summary><ReadingRows rows={rows}/></details>
 }):<ReadingRows rows={houseExplanation(chart,house,locale)}/>}
 </section>
}
function ReportDetails({chart,profile,house,mode,locale}:Readonly<{chart:BirthChart;profile:Profile;house:number|null;mode:Mode|null;locale:ReportLocale}>){
 const c=reportCopy[locale],planets=reportPlanets(chart,house)
 const {showIdentity,showPlanets,showHouses,showExplanation,showNakshatra}=reportVisibility(house,mode)

 return <>
 {house!==null&&<p>{c.sign}: {signNames[locale][(Math.floor(chart.ascendant/30)+house-1)%12]} · {planets.length?planets.map(p=>planetName(p.id,locale)).join(', '):c.empty}</p>}
 {showIdentity&&<><ReportIdentity chart={chart} profile={profile} locale={locale}/><BirthPanchanga key={chart.utc+JSON.stringify(profile.birthLocation)} chart={chart} timezone={profile.birthLocation?.timezone??'UTC'} location={profile.birthLocation}/></>}
 {showPlanets&&<PlanetTable planets={planets} locale={locale}/>}
 {showNakshatra&&<NakshatraDetails chart={chart} locale={locale}/>}
 {showHouses&&<HouseTable chart={chart} locale={locale}/>}
 {showIdentity&&<p>UTC: {chart.utc} · Ayanamsa: {chart.ayanamsa.toFixed(4)}°</p>}
 {mode==='method'&&<ReadingRows rows={methodologyRows(chart,locale)}/>}
 {showExplanation&&<HouseReadings chart={chart} house={house} locale={locale}/>}
 {house!==null&&<CurrentHouse chart={chart} location={profile.birthLocation} house={house}/>}
 </>
}

export default function ChartReport({chart,profile,house=null,onHouseClose}:Readonly<{chart:BirthChart;profile:Profile;house?:number|null;onHouseClose?:()=>void}>){
 const locale=useLocale(),c=reportCopy[locale],[mode,setMode]=useState<Mode|null>(null),[status,setStatus]=useState(''),[votes,setVotes]=useState<Record<string,'like'|'dislike'|undefined>>({})
 const back={bn:'ফিরুন',hi:'वापस',en:'Back'}[locale]
 const extra=extraCopy[locale],headingFor=(item:Mode)=>item==='method'?extra.method:extra.sections[menuModes.indexOf(item)]
 const newMode=house===null&&mode!==null&&['dasha','aspects','divisions','transits','life'].includes(mode)
 const active=house!==null||mode!==null,key=house!==null?`house-${house}`:mode||'full',rows=useMemo(()=>chartRows(chart,profile,locale),[chart,profile,locale])
 const contentRef=useRef<HTMLDivElement>(null),previewRef=useRef<HTMLTextAreaElement>(null)
 const title=house!==null?`${c.house} ${house}`:headingFor(mode||'full')
 const dismiss=useCallback(()=>{setMode(null);onHouseClose?.()},[onHouseClose])
 function open(next:Mode){setStatus('');setMode(next)}
 const fileName='Astro-Kundli-'+key
 const saved={bn:'রিপোর্ট সেভ হয়েছে।',hi:'रिपोर्ट सहेजी गई।',en:'Report saved.'}[locale],started={bn:'ডাউনলোড শুরু হয়েছে।',hi:'डाउनलोड शुरू हुआ।',en:'Download started.'}[locale]
 const selectedRows=useCallback(()=>{
  const content=contentRef.current!
  if(content.querySelector('[data-report-pending]'))throw new Error('REPORT_NOT_READY')
  if(mode==='full'&&house===null){const calendar=content.querySelector<HTMLElement>('[data-birth-panchanga-ready]');return calendar?[...rows,[],...snapshotRows(calendar)]:rows}
  return [[c.name,profile.name],[c.date,profile.birthDate],[c.time,profile.birthTime],[c.place,profile.birthPlace],...snapshotRows(content)]
 },[mode,house,rows,profile,c])
 useLayoutEffect(()=>{
  if(!active)return
  const sync=()=>{try{previewRef.current!.value=chartText(selectedRows())}catch{previewRef.current!.value=''}}
  sync()
  const observer=new MutationObserver(sync)
  observer.observe(contentRef.current!,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-report-pending','data-birth-panchanga-ready']})
  return ()=>observer.disconnect()
 },[active,selectedRows])
 async function copy(){try{const text=chartText(selectedRows());await navigator.clipboard.writeText(text);setStatus(c.copied)}catch{setStatus(c.failed)}}
 async function excel(){try{const data=selectedRows();if(android){setStatus(await nativeSave(workbookBytes(data),fileName+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')?saved:'')}else{downloadWorkbook(data,fileName);setStatus(started)}}catch{setStatus(c.exportFailed)}}
 async function pdf(){
  try{
   const data=selectedRows()
   if(android){await nativePrint(reportHtml(data,locale,title),fileName)}
   else{printReport(data,locale,title)}
   setStatus(c.pdfHint)
  }catch{setStatus(c.exportFailed)}
 }
 const actions={bn:{save:'রিপোর্ট সেভ',print:'প্রিন্ট',share:'রিপোর্ট শেয়ার',pdf:'PDF সেভ',full:'পূর্ণ রিপোর্ট কপি'},en:{save:'Save report',print:'Print',share:'Share report',pdf:'Save PDF',full:'Copy full report'},hi:{save:'रिपोर्ट सहेजें',print:'प्रिंट',share:'रिपोर्ट शेयर',pdf:'PDF सहेजें',full:'पूर्ण रिपोर्ट कॉपी'}}[locale]
 async function save(){try{const content=chartText(selectedRows());if(android){setStatus(await nativeSave(new TextEncoder().encode(content).buffer,fileName+'.txt','text/plain')?saved:'')}else{const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download=fileName+'.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setStatus(started)}}catch{setStatus(c.exportFailed)}}
 async function share(){
  try {
   const content=chartText(selectedRows())
   if (android) {
    await shareAndroid(content)
   } else if (navigator.share) {
    await navigator.share({title:'Astro Kundli',text:content})
   } else {
    await copy()
    return
   }
   setStatus('')
  } catch {
   setStatus(c.exportFailed)
  }
 }
 const like={bn:'পছন্দ',hi:'पसंद',en:'Like'}[locale],dislike={bn:'অপছন্দ',hi:'नापसंद',en:'Dislike'}[locale]
 return <section className="chart-report chart-report-launcher" aria-label={c.title}><h3>{extra.detail}</h3><div className="report-heading-list">{menuModes.map((item,i)=><button key={item} type="button" aria-label={headingFor(item)} onClick={()=>open(item)}><small className="astro-menu-number">{String(i+1).padStart(2,'0')}</small><span><strong>{headingFor(item)}</strong><small>{extra.descriptions[i]}</small></span><span aria-hidden="true">›</span></button>)}</div><button className="astro-method-link" type="button" onClick={()=>open('method')}>{extra.method}</button>{status&&!active&&<output className="status-message">{status}</output>}
 {active&&<ReportPopup title={title} back={back} onDismiss={dismiss}><main className="report-chat-content"><article><div ref={contentRef}><h3>{title}</h3>
 {newMode?<><p>{profile.name} · {profile.birthDate} · {profile.birthPlace}</p>
 <ExtraDisplay mode={mode as ExtraMode} chart={chart} profile={profile} locale={locale}/></>:<ReportDetails chart={chart} profile={profile} house={house} mode={mode} locale={locale}/>}
 <small className="astro-reading-footer">{interpretationCopy[locale].footer}</small></div>
 {!newMode&&<div className="report-actions report-message-actions"><button type="button" aria-label={c.copy} title={c.copy} onClick={()=>{void copy()}}><Icon name="copy"/></button><button type="button" aria-label={like} title={like} aria-pressed={votes[key]==='like'} onClick={()=>setVotes({...votes,[key]:votes[key]==='like'?undefined:'like'})}><Icon name="like"/></button><button type="button" aria-label={dislike} title={dislike} aria-pressed={votes[key]==='dislike'} onClick={()=>setVotes({...votes,[key]:votes[key]==='dislike'?undefined:'dislike'})}><Icon name="dislike"/></button><button type="button" aria-label={c.pdf} title={c.pdf} onClick={()=>{void pdf()}}><Icon name="download"/></button></div>}
 </article><details><summary>{c.text}</summary><textarea ref={previewRef} readOnly aria-label={c.text} onFocus={event=>event.currentTarget.select()}/></details>{status&&<output className="status-message">{status}</output>}</main>
 <footer className="report-popup-footer"><div className="report-actions">
 <button type="button" aria-label={actions.full} title={actions.full} onClick={()=>{void copy()}}><Icon name="copy"/></button>
 <button type="button" aria-label={actions.pdf} title={actions.pdf} onClick={()=>{void pdf()}}><Icon name="download"/></button>
 <button type="button" aria-label={actions.save} title={actions.save} onClick={()=>{void save()}}><Icon name="save"/></button>
 <button type="button" aria-label={actions.print} title={actions.print} onClick={()=>{void pdf()}}><Icon name="print"/></button>
 <button type="button" aria-label={actions.share} title={actions.share} onClick={()=>{void share()}}><Icon name="share"/></button>
 <button type="button" aria-label={c.excel} title={c.excel} onClick={()=>{void excel()}}><Icon name="spreadsheet"/></button>
 </div></footer></ReportPopup>}

 </section>
}
