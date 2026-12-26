import {planAstroDeviceAccount} from './device-account-plan'
import type {DeletionReceipt} from './deletion-api'

/** Only called after verified server completion, in a quiesced Astro runtime.
 * No global storage clear, no auth deletion, no other account mutation.
 * The quiesce operation must prevent new writes from all Astro contexts;
 * failure to verify that prerequisite must prevent this routine from running.
 */
type Dependencies=Readonly<{
 currentUser:()=>Promise<string|null>
 verifiedStatus:()=>Promise<DeletionReceipt|null>
 quiesce:(userId:string)=>Promise<boolean>
 storage:Pick<Storage,'length'|'key'|'getItem'|'removeItem'>
 removeDatabase:(name:string)=>Promise<void>
}>
export async function cleanAstroDevice(userId:string,expectedReceipt:string,deps:Dependencies) {
 const matches=async()=>await deps.currentUser()===userId
 if(!await matches())throw new Error('ASTRO_DEVICE_SUBJECT_CHANGED')
 const receipt=await deps.verifiedStatus()
 if(receipt?.state!=='completed'||receipt.clearLocalData!==true||receipt.id!==expectedReceipt)throw new Error('ASTRO_DEVICE_NOT_AUTHORIZED')
 if(!await matches()||!await deps.quiesce(userId)||!await matches())throw new Error('ASTRO_DEVICE_NOT_QUIESCED')
 const keys=()=>Array.from({length:deps.storage.length},(_,i)=>deps.storage.key(i)).filter((k):k is string=>k!==null)
 const plan=planAstroDeviceAccount(userId,keys())
 for(const name of plan.indexedDbNames){
  if(!await matches())throw new Error('ASTRO_DEVICE_SUBJECT_CHANGED')
  await deps.removeDatabase(name)
 }
 for(const key of plan.localStorageKeys){
  if(!await matches())throw new Error('ASTRO_DEVICE_SUBJECT_CHANGED')
  deps.storage.removeItem(key)
  if(deps.storage.getItem(key)!==null)throw new Error('ASTRO_DEVICE_REMOVE_FAILED')
 }
 if(!await matches()||planAstroDeviceAccount(userId,keys()).localStorageKeys.length)throw new Error('ASTRO_DEVICE_REMOVE_FAILED')
 return {receiptId:receipt.id,cleared:true as const}
}
