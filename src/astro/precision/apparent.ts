import type {Vector3,State} from './spkMath'
const c=299792.458
export const add=(a:Vector3,b:Vector3)=>a.map((v,i)=>v+b[i])
const sub=(a:Vector3,b:Vector3)=>a.map((v,i)=>v-b[i])
const scale=(a:Vector3,s:number)=>a.map(v=>v*s)
const dot=(a:Vector3,b:Vector3)=>a.reduce((v,x,i)=>v+x*b[i],0)
const norm=(a:Vector3)=>Math.hypot(...a)
type StateAt=(id:number,et:number)=>State
export function solveLightTime(state:StateAt,id:number,et:number,earth:Vector3){
 let ray=sub(state(id,et).position,earth),prior=0,light=norm(ray)/c
 for(let i=0;i<12;i++){
  if(Math.abs(light-prior)<1e-8)return {ray,light}
  prior=light;ray=sub(state(id,et-light).position,earth);light=norm(ray)/c
 }
 throw new Error('LIGHT_TIME')
}
// Adapted from Skyfield 1.55 relativity.py (MIT, see SKYFIELD-LICENSE).
// The reference model suppresses singular alignment within its defined cutoff.
export function deflect(ray:Vector3,pe:Vector3,massRatio:number){
 const pq=add(ray,pe),p=scale(ray,1/norm(ray)),e=scale(pe,1/norm(pe)),q=scale(pq,1/(norm(pq)||1))
 const ep=dot(e,p)
 if(Math.abs(ep)>0.99999999999)return ray
 const factor=2*1.32712440017987e11/(c*c*norm(pe)*massRatio*(1+dot(q,e)))
 const correction=scale(sub(scale(e,dot(p,q)),scale(q,ep)),factor*norm(ray))
 if(correction.some(x=>!Number.isFinite(x)))throw new Error('DEFLECTION_SINGULAR')
 return add(ray,correction)
}
function deflectedRay(state:StateAt,ray:Vector3,earth:Vector3,et:number,light:number){
 for(const [id,massRatio] of [[10,1],[5,1047.3486],[6,3497.898]]){
  const toDeflector=sub(state(id,et).position,earth)
  const delay=Math.max(0,Math.min(light,dot(scale(ray,1/norm(ray)),toDeflector)/c))
  const pe=sub(earth,state(id,et-delay).position)
  ray=deflect(ray,pe,massRatio)
 }
 return ray
}
function aberration(ray:Vector3,velocity:Vector3){
 const length=norm(ray),u=scale(ray,1/length),beta=scale(velocity,1/c)
 const b2=dot(beta,beta),inverseGamma=Math.sqrt(1-b2),udotb=dot(u,beta)
 const transformed=scale(add(scale(u,inverseGamma),scale(beta,1+udotb/(1+inverseGamma))),1/(1+udotb))
 return scale(transformed,length)
}
export function apparentVector(state:StateAt,id:number,et:number){
 const earth=state(399,et),{ray,light}=solveLightTime(state,id,et,earth.position)
 return aberration(deflectedRay(state,ray,earth.position,et,light),earth.velocity)
}
