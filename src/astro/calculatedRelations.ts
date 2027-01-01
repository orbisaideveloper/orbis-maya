import type {BirthChart} from './calculate'
import {getNakshatra} from './periods'
// BPHS ch.6: D9 begins from own sign (movable), 9th (fixed), 5th (dual).
// Each successive 3°20′ part advances one sign. Equivalent to floor(3λ/10) mod 12.
export function navamshaSign(longitude:number) {
 if(!Number.isFinite(longitude)||longitude<0||longitude>=360)throw new Error('INVALID_LONGITUDE')
 const n=getNakshatra(longitude)
 return (n.index*4+n.pada-1)%12
}
// BPHS ch.26, whole-sign full aspects only; not degree-exact Drik Bala.
// Node aspects differ by tradition, and are not inferred here.
const specialOffsets:Readonly<Record<string,readonly number[]>>={Mars:[3,7],Jupiter:[4,8],Saturn:[2,9]}
export function fullSignAspects(chart:BirthChart){
 return chart.planets.filter(p=>p.id!=='Rahu'&&p.id!=='Ketu').map(p=>({
  id:p.id,from:p.house,to:[6,...(specialOffsets[p.id]??[])].map(offset=>(p.house-1+offset)%12+1).sort((a,b)=>a-b),
 }))
}
export function transitHouses(natal:BirthChart,transit:BirthChart) {
 const asc=Math.floor(natal.ascendant/30)
 return transit.planets.map(p=>({...p,house:(p.sign-asc+12)%12+1}))
}
export function saturnMoonPhase(natal:BirthChart,transit:BirthChart) {
 const moon=natal.planets.find(p=>p.id==='Moon'),saturn=transit.planets.find(p=>p.id==='Saturn')
 if(!moon||!saturn)return null
 const distance=(saturn.sign-moon.sign+12)%12
 if(distance===11)return 'before'
 if(distance===0)return 'same'
 if(distance===1)return 'after'
 return 'outside'
}
