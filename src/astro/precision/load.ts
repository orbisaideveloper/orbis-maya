import {openKernel} from './kernel'
type Kernel=Awaited<ReturnType<typeof openKernel>>
let loaded:Kernel|undefined
let pending:Promise<Kernel>|undefined
export async function initializeEphemeris(bytes:ArrayBuffer):Promise<Kernel>{
 const kernel=await openKernel(bytes)
 loaded=kernel
 return kernel
}
// Same-origin immutable public astronomical data only. No birth data in requests.
export async function prepareEphemeris():Promise<Kernel>{
 if(loaded)return loaded
 if(pending)return pending
 pending=(async()=>{
  const response=await fetch('/ephemeris/de440s.bsp',{credentials:'omit',redirect:'error'})
  if(!response.ok)throw new Error('EPHEMERIS_UNAVAILABLE')
  return initializeEphemeris(await response.arrayBuffer())
 })()
 try{return await pending}finally{pending=undefined}
}
export function ephemeris():Kernel{
 if(!loaded)throw new Error('EPHEMERIS_NOT_READY')
 return loaded
}
