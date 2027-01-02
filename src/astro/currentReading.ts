// Deterministic relation evidence, not prediction. BPHS 24 (house lordship),
// 26 (full aspects), 47/51 (period context), Brihat Samhita 104.4–6
// (Moon-sign transit tendencies). Classical schools differ; no arbitrary score.
import type {BirthChart} from './calculate'
import {fullSignAspects,saturnMoonPhase,transitHouses} from './calculatedRelations'
import {currentDasha,vimshottariTimeline} from './periods'
import {calculateSkyAt} from './calculate'
import {validLocation,type BirthLocation} from './birth'

const rulers=['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'] as const
const favorable:Readonly<Record<string,readonly number[]>>={
 Sun:[3,6,10,11],Moon:[1,3,6,7,10,11],Mars:[3,6,11],Mercury:[2,4,6,8,10,11],
 Jupiter:[2,5,7,9,11],Venus:[1,2,3,4,5,8,9,11,12],Saturn:[3,6,11],
}
// BPHS ch. 3: seven visible grahas only, sign-level dignity.
// Node dignities are disputed; no total-strength inference.
const exaltation:Readonly<Record<string,number>>={Sun:0,Moon:1,Mars:9,Mercury:5,Jupiter:3,Venus:11,Saturn:6}
export function natalDignity(chart:BirthChart,id:string){
 const planet=chart.planets.find(p=>p.id===id),exalted=exaltation[id]
 if(!planet||exalted===undefined)return 'unrated' as const
 if(planet.sign===exalted)return 'exalted' as const
 if(planet.sign===(exalted+6)%12)return 'debilitated' as const
 return rulers[planet.sign]===id?'own' as const:'other' as const
}
export function moonTransitTendency(id:string,moonHouse:number){
 const rules=favorable[id]
 if(!rules)return 'unrated' as const
 return rules.includes(moonHouse)?'supportive' as const:'caution' as const
}
type Relations=Readonly<{id:string;occupies:boolean;owns:boolean;aspects:boolean}>
function related(id:string,house:number,chart:BirthChart):Relations{
 return {id,occupies:chart.planets.some(p=>p.id===id&&p.house===house),
  owns:rulers[(Math.floor(chart.ascendant/30)+house-1)%12]===id,
  aspects:fullSignAspects(chart).some(p=>p.id===id&&p.to.includes(house))}
}
const linked=(r:Relations)=>r.occupies||r.owns||r.aspects
const currentRuleVersion='parashara-samhita-v1'
export function currentReading(natal:BirthChart,sky:BirthChart,instant:number){
 const moon=natal.planets.find(p=>p.id==='Moon')
 if(!moon)throw new Error('MISSING_NATAL_MOON')
 const periods=currentDasha(vimshottariTimeline(natal.utc,moon.longitude),instant,Date.parse(natal.utc))
 if(!periods)throw new Error('PERIOD_OUT_OF_RANGE')
 const transit={...sky,ascendant:natal.ascendant,planets:transitHouses(natal,sky)}
 const transits=transit.planets.map(p=>{
  const moonHouse=(p.sign-moon.sign+12)%12+1
  return {id:p.id,house:p.house,sign:p.sign,degree:p.degree,moonHouse,traditional:moonTransitTendency(p.id,moonHouse)}
 })
 const active=[periods.maha.lord,periods.antara.lord,periods.pratyantara.lord]
 const houses=Array.from({length:12},(_,i)=>{
  const house=i+1
  const periodLinks=active.map(id=>related(id,house,natal)).map((relation,level)=>({level,...relation})).filter(linked)
  const transitLinks=transits.map(p=>({planet:p,contacts:related(p.id,house,transit)})).filter(p=>p.contacts.occupies||p.contacts.aspects)
  return {house,periodLinks,transitLinks}
 })
 return {version:currentRuleVersion,sky,natalDignities:active.map(id=>({id,dignity:natalDignity(natal,id)})),at:new Date(instant).toISOString(),natal,periods,transits,houses,sadeSati:saturnMoonPhase(natal,sky),moonSign:moon.sign}
}
export type CurrentReading=ReturnType<typeof currentReading>
export async function readCurrent(natal:BirthChart,instant:number,location:BirthLocation){
 if(!validLocation(location))throw new Error('INVALID_LOCATION')
 return currentReading(natal,await calculateSkyAt(instant,location),instant)
}
