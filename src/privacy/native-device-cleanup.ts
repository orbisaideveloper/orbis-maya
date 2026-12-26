import {android} from '../android'
import {authClient} from '../auth/client'
import {quiesceAstroChats} from '../chat/session'
import {cleanAstroDevice} from './device-account-cleanup'
import {deletionForUser} from './deletion-api'
import {isAstroDeviceFenced} from './device-account-fence'

export const nativeCleanupAvailable=()=>android
/** Native singleTask WebView only. Browser multi-tab cleanup is intentionally
 * not claimed until a cross-context quiescence proof exists. */
export function removeAstroDatabase(name:string,factory:IDBFactory=indexedDB) {
 return new Promise<void>((resolve,reject)=>{
  const request=factory.deleteDatabase(name)
  const timer=setTimeout(()=>reject(new Error('ASTRO_DEVICE_DATABASE_TIMEOUT')),15000)
  const failure=()=>{clearTimeout(timer);reject(new Error('ASTRO_DEVICE_DATABASE_BLOCKED'))}
  request.onblocked=failure
  request.onerror=failure
  request.onsuccess=()=>{clearTimeout(timer);resolve()}
 })
}
export async function cleanupNativeAstro(userId:string,receiptId:string,signal:AbortSignal){
 if(!android||!authClient||signal.aborted)throw new Error('ASTRO_DEVICE_CLEANUP_UNAVAILABLE')
 const client=authClient
 const currentUser=async()=>{
  if(signal.aborted)return null
  const {data,error}=await client.auth.getSession()
  return signal.aborted||error?null:data.session?.user.id??null
 }
 return cleanAstroDevice(userId,receiptId,{
  currentUser,
  verifiedStatus:()=>deletionForUser(userId,undefined,signal),
  quiesce:async(user)=>{
   if(!isAstroDeviceFenced(user)||signal.aborted)return false
   quiesceAstroChats(user)
   return true
  },
  storage:localStorage,
  removeDatabase:removeAstroDatabase,
 })
}
