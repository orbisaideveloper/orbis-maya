// Pinned DE440s SPK Type 2 evaluator. Kernel verified before parsing.
// Format: https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/spk.html
// Offsets from exact kernel DAF descriptors; no arbitrary DAF parsing.
import {decodeSegment,evaluateRecord,type State,type Vector3} from './spkMath'
import {add,apparentVector} from './apparent'
const kernelSha='c1c7feeab882263fc493a9d5a5b2ddd71b54826cdf65d8d17a76126b260a49f2'
const segments=[
 [1,0,8065,610868],[2,0,610869,830072],[3,0,830073,1110926],
 [4,0,1110927,1230805],[5,0,1230806,1319859],[6,0,1319860,1398638],
 [7,0,1398639,1467142],[8,0,1467143,1535646],[9,0,1535647,1604150],
 [10,0,1604151,1843904],[301,3,1843905,2967308],[399,3,2967309,4090712],
 [199,1,4090713,4090724],[299,2,4090725,4090736],
]
export async function openKernel(buffer:ArrayBuffer){
 if(buffer.byteLength!==32726016)throw new Error('DE440S_SIZE')
 // Own the authenticated bytes so caller mutation cannot change future results.
 const immutable=buffer.slice(0)
 const hash=await globalThis.crypto.subtle.digest('SHA-256',immutable)
 const digest=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
 if(digest!==kernelSha)throw new Error('DE440S_HASH')
 const view=new DataView(immutable)
 const read=(i:number)=>view.getFloat64((i-1)*8,true)
 const table=new Map(segments.map(([id,center,start,end])=>[id,decodeSegment(read,center,start,end)]))
 function relative(id:number,et:number):State{
  const s=table.get(id)
  if(!s||!Number.isFinite(et)||et<s.initial||et>s.initial+s.records*s.interval)throw new Error('DE440S_RANGE')
  return evaluateRecord(read,s,et)
 }
 function state(id:number,et:number):State{
  if(id===0)return {position:[0,0,0],velocity:[0,0,0]}
  const target=relative(id,et),center=state(table.get(id)!.center,et)
  return {position:add(target.position,center.position),velocity:add(target.velocity,center.velocity)}
 }
 function apparent(id:number,et:number):Vector3{return apparentVector(state,id,et)}
 return {relative,state,apparent}
}
