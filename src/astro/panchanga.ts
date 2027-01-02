// Surya Siddhanta II.64–69; Government of India Rashtriya Panchang,
// https://packolkata.imd.gov.in/panchang/en/explanation.
// Geocentric apparent sidereal Sun/Moon, sunrise-to-sunrise calendar day.
import {normalize,solarLunarAt,solarAltitudeAt} from './calculate'
import {birthUtc,validLocation,type BirthLocation} from './birth'
import {prepareEphemeris} from './precision/load'
import {getNakshatra} from './periods'

type Luminaries=Readonly<{sun:number;moon:number}>
type AngularEvent='tithi'|'nakshatra'|'yoga'|'karana'
const minute=60_000,day=86_400_000
const arcs={tithi:12,nakshatra:40/3,yoga:40/3,karana:6} as const
const angularEvents=['tithi','nakshatra','yoga','karana'] as const
function angles(sky:Luminaries):Record<AngularEvent,number>{
 const elongation=normalize(sky.moon-sky.sun)
 return {tithi:elongation,nakshatra:sky.moon,yoga:normalize(sky.sun+sky.moon),karana:elongation}
}
function segment(angle:number,count:number){
 // Rational boundaries are compared directly to avoid a floating floor error.
 const upper=Array.from({length:count},(_,i)=>(i+1)*360/count)
 const index=upper.findIndex(end=>angle<end)
 return {index,remaining:upper[index]-angle}
}
function karanaIndex(half:number){
 if(half===0)return 10
 return half<=56?(half-1)%7:half-50
}
export function panchangaAt(sky:Luminaries){
 const a=angles(sky),tithi=segment(a.tithi,30).index,half=segment(a.karana,60).index
 // 0 Kimstughna; 1..56 = Bava through Vishti, repeated; 57..59 fixed.
 const karana=karanaIndex(half)
 return {tithi,nakshatra:getNakshatra(sky.moon).index,yoga:segment(a.yoga,27).index,karana,half,moonSign:Math.floor(sky.moon/30),sunSign:Math.floor(sky.sun/30)}
}
type Sample=(ms:number)=>Luminaries
export function angularChange(kind:AngularEvent,start:number,sample:Sample){
 const a=angles(sample(start))[kind],width=arcs[kind],count=Math.round(360/width)
 const remaining=segment(a,count).remaining
 function passed(at:number){return normalize(angles(sample(at))[kind]-a)>=remaining}
 let low=start,high=start+2*day
 if(!passed(high))throw new Error('PANCHANGA_BOUNDARY_UNAVAILABLE')
 while(high-low>1000){const mid=Math.floor((low+high)/2);if(passed(mid))high=mid;else low=mid}
 return high
}
function isoDay(ms:number,timezone:string){
 const parts=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:timezone}).formatToParts(ms)
 const field=(key:string)=>parts.find(part=>part.type===key)!.value
 return [field('year'),field('month'),field('day')].join('-')
}
export function localDayAt(ms:number,timezone:string){return isoDay(ms,timezone)}
function nextDate(date:string){return new Date(Date.parse(date+'T00:00:00Z')+day).toISOString().slice(0,10)}
type Altitude=(ms:number)=>number
// Standard geometric apparent solar-centre approximation at sea level:
// conventional -0.833° includes average refraction and solar radius.
const horizon=-0.833
function solarCrossing(low:number,high:number,altitude:Altitude,rising:boolean){
 while(high-low>1000){const mid=Math.floor((low+high)/2);if((altitude(mid)>=horizon)===rising)high=mid;else low=mid}
 return high
}
export function solarEvents(begin:number,end:number,altitude:Altitude){
 let rise:number|null=null,set:number|null=null,left=begin,leftAlt=altitude(left)-horizon
 for(let right=Math.min(end,left+15*minute);left<end;right=Math.min(end,left+15*minute)){
  const rightAlt=altitude(right)-horizon,rising=leftAlt<0&&rightAlt>=0,setting=leftAlt>=0&&rightAlt<0
  if(rising||setting){
   const crossing=solarCrossing(left,right,altitude,rising)
   if(rising)rise=crossing;else set=crossing
  }
  left=right;leftAlt=rightAlt
 }
 return {rise,set}
}
function angularTimeline(kind:AngularEvent,start:number,end:number,sample:Sample){
 const entries:{at:number;limbs:ReturnType<typeof panchangaAt>}[]=[]
 let cursor=start
 while(cursor<end){
  const at=angularChange(kind,cursor,sample)
  if(at>=end)break
  entries.push({at,limbs:panchangaAt(sample(at))})
  cursor=at+1000
 }
 return entries
}
export async function birthPanchangaWeekday(ms:number,location:BirthLocation){
 if(!validLocation(location))throw new Error('INVALID_LOCATION')
 const date=localDayAt(ms,location.timezone)
 const start=Date.parse(birthUtc(date,'00:00',location.timezone)),end=Date.parse(birthUtc(nextDate(date),'00:00',location.timezone))
 await prepareEphemeris()
 const {rise}=solarEvents(start,end,at=>solarAltitudeAt(at,location))
 if(rise===null)throw new Error('SUNRISE_OR_SUNSET_UNAVAILABLE')
 return ms<rise?start-1:ms
}
// Common sunrise-based almanac convention; see temple almanac guide
// https://minimela.org/wp-content/uploads/panchangam/panchang_intro.pdf
export function daylightPeriods(rise:number,set:number,weekday:number){
 if(!Number.isInteger(weekday)||weekday<0||weekday>6||!Number.isFinite(rise)||!Number.isFinite(set)||set<=rise)throw new Error('INVALID_DAYLIGHT')
 const span=set-rise,part=[8,2,7,5,6,4,3][weekday]
 return {rahu:{start:rise+span*(part-1)/8,end:rise+span*part/8},
  abhijit:{start:rise+span*7/15,end:rise+span*8/15}}
}
export async function dailyPanchanga(date:string,location:BirthLocation){
 if(!validLocation(location))throw new Error('INVALID_LOCATION')
 const start=Date.parse(birthUtc(date,'00:00',location.timezone)),end=Date.parse(birthUtc(nextDate(date),'00:00',location.timezone))
 await prepareEphemeris()
 const sun=solarEvents(start,end,at=>solarAltitudeAt(at,location))
 // Polar day/night or a zone with no local sunset is explicitly unavailable.
 if(sun.rise===null||sun.set===null)throw new Error('SUNRISE_OR_SUNSET_UNAVAILABLE')
 const at=sun.rise,limbs=panchangaAt(solarLunarAt(at))
 const endNext=Date.parse(birthUtc(nextDate(nextDate(date)),'00:00',location.timezone))
 const next=solarEvents(end,endNext,stamp=>solarAltitudeAt(stamp,location)).rise
 if(next===null)throw new Error('SUNRISE_OR_SUNSET_UNAVAILABLE')
 const timeline=Object.fromEntries(angularEvents.map(kind=>[kind,angularTimeline(kind,at,next,solarLunarAt)])) as Record<AngularEvent,ReturnType<typeof angularTimeline>>
 const changes=Object.fromEntries(angularEvents.map(kind=>[kind,angularChange(kind,at,solarLunarAt)])) as Record<AngularEvent,number>
 return {date,timezone:location.timezone,at,...sun,limbs,changes,timeline,daylight:daylightPeriods(sun.rise,sun.set,new Date(date+'T00:00:00Z').getUTCDay())}
}
