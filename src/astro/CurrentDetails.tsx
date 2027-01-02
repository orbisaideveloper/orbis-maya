import {useLocale} from '../i18n'
import type {BirthChart} from './calculate'
import type {BirthLocation} from './birth'
import type {CurrentReading} from './currentReading'
import {planetName,signNames,type ReportLocale} from './chartReport'
import {extraCopy} from './extraCopy'
import {houseExplanation,interpretationCopy} from './interpretation'
import copy from './currentCopy.json'
import {useCurrentReading,useEvaluationTime} from './useCurrentReading'

function relations(value:{occupies:boolean;owns:boolean;aspects:boolean},locale:ReportLocale){
 const c=copy[locale]
 return [value.occupies?c.occupies:'',value.owns?c.owns:'',value.aspects?c.aspects:''].filter(Boolean).join(' · ')
}
function HouseCurrent({reading,house,locale}:Readonly<{reading:CurrentReading;house:number;locale:ReportLocale}>){
 const c=copy[locale],e=extraCopy[locale],entry=reading.houses[house-1],levels=[e.maha,e.antara,e.pratyantara]
 const themes=interpretationCopy[locale].planetThemes
 const favorable=entry.transitLinks.some(t=>t.planet.traditional==='supportive'),caution=entry.transitLinks.some(t=>t.planet.traditional==='caution')
 return <section>
 {entry.periodLinks.length>0&&<><h4>{c.active}</h4><p>{c.periodMeaning}</p>{entry.periodLinks.map(p=><p key={p.level}>{levels[p.level]} · {planetName(p.id,locale)} · {relations(p,locale)} · {c[reading.natalDignities[p.level].dignity]}<br/>{themes[p.id as keyof typeof themes]}</p>)}<small>{c.strengthLimit}</small></>}
 {entry.transitLinks.length>0&&<><h4>{c.transit}</h4><p>{c.transitMeaning}</p>{entry.transitLinks.map(t=><p key={t.planet.id}>{planetName(t.planet.id,locale)} · {signNames[locale][t.planet.sign]} · {relations({...t.contacts,owns:false},locale)} · {c[t.planet.traditional]}<br/>{themes[t.planet.id as keyof typeof themes]}</p>)}</>}
 {favorable&&caution&&<p>{c.mixed}</p>}
 {!entry.periodLinks.length&&!entry.transitLinks.length&&<p>{c.empty}</p>}
 <h4>{c.guidance}</h4><p>{interpretationCopy[locale].houseFocus[house-1]}</p>
 <details><summary>{c.why}</summary>{houseExplanation(reading.natal,house,locale).map(row=><p key={JSON.stringify(row)}>{row.join(' · ')}</p>)}</details>
 </section>
}
export function CurrentResult({reading,timezone,house}:Readonly<{reading:CurrentReading;timezone:string;house?:number}>){
 const locale=useLocale(),c=copy[locale],e=extraCopy[locale],periods=reading.periods
 const date=new Intl.DateTimeFormat(locale,{dateStyle:'long',timeStyle:'short',timeZone:timezone})
 return <section className="astro-current-result">
 <p>{c.date}: {date.format(Date.parse(reading.at))} ({timezone})</p>
 <h3>{e.current}</h3>
 <p>{planetName(periods.maha.lord,locale)} · {e.maha} / {planetName(periods.antara.lord,locale)} · {e.antara} / {planetName(periods.pratyantara.lord,locale)} · {e.pratyantara}</p>
 {house?<HouseCurrent reading={reading} house={house} locale={locale}/>:reading.houses.map(h=><details key={h.house}><summary>{h.house}. {c.topics[h.house-1]}</summary><HouseCurrent reading={reading} house={h.house} locale={locale}/></details>)}
 <small className="astro-reading-footer">{c.limit} {interpretationCopy[locale].footer}</small>
 </section>
}
export function CurrentHouse({chart,location,house}:Readonly<{chart:BirthChart;location:BirthLocation|undefined;house:number}>){
 const locale=useLocale(),instant=useEvaluationTime(),reading=useCurrentReading(chart,location,instant)
 const status=reading===undefined&&location?extraCopy[locale].loading:extraCopy[locale].unavailable
 return <section><h3>{copy[locale].today}</h3>{reading?<CurrentResult reading={reading} timezone={location!.timezone} house={house}/>:<p>{status}</p>}</section>
}
