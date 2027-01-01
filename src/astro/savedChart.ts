import {requireAstroScopeWritable} from '../privacy/device-account-fence'
import type {Profile} from '../profile/store'
import {chartEngine,chartMethod,type BirthChart} from './calculate'
import {birthUtc,validLocation} from './birth'
export const birthSignature=(p:Profile)=>JSON.stringify(['jpl-de440s-iau2006-v2',p.birthDate,p.birthTime,p.birthLocation])
const key=(scope:string,person:string)=>`orbis-maya-chart-v1:${encodeURIComponent(scope)}:${encodeURIComponent(person)}`
const bodyIds=new Set(['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Rahu','Ketu'])
const angle=(n:number)=>Number.isFinite(n)&&n>=0&&n<360
function validStoredChart(c:BirthChart,profile:Profile){
 if(!validLocation(profile.birthLocation)||c.utc!==birthUtc(profile.birthDate,profile.birthTime,profile.birthLocation.timezone))return false
 if(c.engine!==chartEngine||c.method!==chartMethod||!angle(c.ascendant)||!angle(c.ayanamsa))return false
 if(c.planets.length!==bodyIds.size||new Set(c.planets.map(p=>p.id)).size!==bodyIds.size)return false
 return c.planets.every(p=>bodyIds.has(p.id)&&angle(p.longitude)&&typeof p.retrograde==='boolean'&&p.sign===Math.floor(p.longitude/30)&&Math.abs(p.degree-p.longitude%30)<1e-7&&p.house===(p.sign-Math.floor(c.ascendant/30)+12)%12+1)
}
export function readSavedChart(scope:string|null,person:string,profile:Profile):BirthChart|null{
 if(!scope)return null
 try{const saved=JSON.parse(localStorage.getItem(key(scope,person))??'null') as {signature:string;chart:BirthChart}|null,c=saved?.chart
  if(saved?.signature!==birthSignature(profile)||!c||!validStoredChart(c,profile))return null
  return c
 }catch{return null}
}
export function saveChart(scope:string,person:string,profile:Profile,chart:BirthChart){requireAstroScopeWritable(scope);localStorage.setItem(key(scope,person),JSON.stringify({signature:birthSignature(profile),savedAt:new Date().toISOString(),chart}));window.dispatchEvent(new Event('maya-chart'))}
export async function ensureChart(scope:string,person:string,profile:Profile){
 const saved=readSavedChart(scope,person,profile);if(saved)return saved
 if(!profile.birthLocation||!profile.birthDate||!profile.birthTime)return undefined
 const {calculatePreciseChart}=await import('./calculate');const chart=await calculatePreciseChart(profile.birthDate,profile.birthTime,profile.birthLocation);saveChart(scope,person,profile,chart);return chart
}
