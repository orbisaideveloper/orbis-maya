import {frame,gast,rotate,tdBSeconds} from './precision/frame'
import {ephemeris,prepareEphemeris} from './precision/load'
import {precisionTime} from './precision/time'
import {birthUtc,validLocation,type BirthLocation} from './birth'
type ChartBody=Readonly<{id:string;longitude:number;sign:number;degree:number;house:number;retrograde:boolean}>
export const chartEngine='NASA JPL DE440s + IAU 2006/2000A' as const
export const chartMethod='Lahiri J2000 anchor; IERS UTC/TT; whole-sign; Meeus mean nodes' as const
export type BirthChart=Readonly<{utc:string;ascendant:number;ayanamsa:number;planets:readonly ChartBody[];engine:typeof chartEngine;method:typeof chartMethod;validation:'finite independent reference validation';timePolicy:string}>
export const normalize=(angle:number)=>((angle%360)+360)%360
const rad=Math.PI/180
const bodies=[['Sun',10],['Moon',301],['Mercury',199],['Venus',299],['Mars',4],['Jupiter',5],['Saturn',6]] as const
// IAE 2019 Lahiri J2000 TT mean anchor, fixed direction in ICRS.
// The mean J2000 ecliptic frame is orthonormal, so its transpose is the inverse.
const anchor=(23+51/60+25.5324/3600)*rad
const referenceFrame=frame(0,true).ecliptic
const fixedDirection=rotate(referenceFrame[0].map((_,j)=>referenceFrame.map(row=>row[j])),[Math.cos(anchor),Math.sin(anchor),0])
function longitude(v:number[]){return normalize(Math.atan2(v[1],v[0])/rad)}
function ayanamsa(matrix:number[][]){return longitude(rotate(matrix,fixedDirection))}
export function ayanamsaAt(utc:string):number{return ayanamsa(frame(precisionTime(utc).tt).ecliptic)}
function tropicalAscendant(tt:number,ut:number,latitude:number,longitude:number,eps:number){
 if(!Number.isFinite(latitude)||Math.abs(latitude)>=66||!Number.isFinite(longitude)||Math.abs(longitude)>180)throw new Error('UNSUPPORTED_LATITUDE')
 const theta=gast(tt,ut)+longitude*rad,phi=latitude*rad
 return normalize(Math.atan2(-Math.cos(theta),Math.sin(theta)*Math.cos(eps)+Math.tan(phi)*Math.sin(eps))/rad+180)
}
export function ascendantAt(utc:string,latitude:number,longitude:number):number{
 const {tt,ut}=precisionTime(utc)
 return tropicalAscendant(tt,ut,latitude,longitude,frame(tt).eps)
}
function houseFor(sign:number,ascendantSign:number){return ((sign-ascendantSign+12)%12)+1}
function bodyLongitudes(tt:number){
 const matrix=frame(tt).ecliptic,ayan=ayanamsa(matrix),et=tdBSeconds(tt),kernel=ephemeris()
 return bodies.map(([id,target])=>({id,longitude:normalize(longitude(rotate(matrix,kernel.apparent(target,et)))-ayan)}))
}
function nodeLongitude(tt:number,dp:number,ayan:number){
 const t=tt/36525
 return normalize(125.0445479-1934.1362891*t+.0020754*t*t+t*t*t/467441-t*t*t*t/60616000+dp/rad-ayan)
}
export function calculateChart(date:string,time:string,location:BirthLocation):BirthChart{
 if(!validLocation(location))throw new Error('INVALID_LOCATION')
 const utc=birthUtc(date,time,location.timezone),year=new Date(utc).getUTCFullYear()
 if(year<1900||year>2100)throw new Error('UNSUPPORTED_DATE')
 if(Date.parse(utc)>Date.now())throw new Error('FUTURE_BIRTH_DATE')
 return chartAtUtc(utc,location)
}
function chartAtUtc(utc:string,location:BirthLocation):BirthChart{
 const instant=precisionTime(utc),f=frame(instant.tt),ayan=ayanamsa(f.ecliptic)
 const ascendant=normalize(tropicalAscendant(instant.tt,instant.ut,location.latitude,location.longitude,f.eps)-ayan),ascendantSign=Math.floor(ascendant/30)
 const current=bodyLongitudes(instant.tt),before=bodyLongitudes(instant.tt-1/24),after=bodyLongitudes(instant.tt+1/24)
 const planets:ChartBody[]=current.map(({id,longitude},i)=>{
  const sign=Math.floor(longitude/30),motion=normalize(after[i].longitude-before[i].longitude+180)-180
  return {id,longitude,sign,degree:longitude%30,house:houseFor(sign,ascendantSign),retrograde:motion<0}
 })
 const rahu=nodeLongitude(instant.tt,f.dp,ayan)
 for(const [id,longitude] of [['Rahu',rahu],['Ketu',normalize(rahu+180)]] as const){
  const sign=Math.floor(longitude/30)
  planets.push({id,longitude,sign,degree:longitude%30,house:houseFor(sign,ascendantSign),retrograde:true})
 }
 if(![ascendant,ayan,...planets.map(p=>p.longitude)].every(Number.isFinite))throw new Error('CALCULATION_FAILED')
 return {utc,ascendant,ayanamsa:ayan,planets,engine:chartEngine,method:chartMethod,validation:'finite independent reference validation',timePolicy:instant.policy}
}
// All real user entry points must wait for authenticated immutable ephemeris bytes.
export async function calculatePreciseChart(date:string,time:string,location:BirthLocation){
 await prepareEphemeris()
 return calculateChart(date,time,location)
}

// The evaluation instant is not a birth date. Future evaluation still fails
// closed if the pinned time-scale/Earth-orientation evidence is unavailable.
export async function calculateSkyAt(instant:number,location:BirthLocation):Promise<BirthChart>{
 if(!Number.isSafeInteger(instant)||!validLocation(location))throw new Error('INVALID_SKY_INPUT')
 const utc=new Date(instant).toISOString(),year=new Date(instant).getUTCFullYear()
 if(year<1900||year>2100)throw new Error('UNSUPPORTED_DATE')
 await prepareEphemeris()
 return chartAtUtc(utc,location)
}

// Same authenticated JPL kernel and Lahiri frame as the birth chart;
// avoid calculating every planet and its motion for each calendar boundary.
export function solarLunarAt(instant:number){
 const {tt}=precisionTime(new Date(instant).toISOString()),matrix=frame(tt).ecliptic,ayan=ayanamsa(matrix),kernel=ephemeris(),et=tdBSeconds(tt)
 const at=(id:number)=>normalize(longitude(rotate(matrix,kernel.apparent(id,et)))-ayan)
 return {sun:at(10),moon:at(301)}
}
export function solarAltitudeAt(instant:number,location:BirthLocation){
 const {tt,ut}=precisionTime(new Date(instant).toISOString())
 const [x,y,z]=rotate(frame(tt).eq,ephemeris().apparent(10,tdBSeconds(tt)))
 const theta=gast(tt,ut)+location.longitude*rad,phi=location.latitude*rad
 const altitude=(x*Math.cos(phi)*Math.cos(theta)+y*Math.cos(phi)*Math.sin(theta)+z*Math.sin(phi))/Math.hypot(x,y,z)
 return Math.asin(Math.max(-1,Math.min(1,altitude)))/rad
}
