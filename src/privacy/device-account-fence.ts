/** Astro-specific local fence; never touches Central credentials or other products.
 * No deletion on mere submission. A fence prevents new account writes once a
 * server receipt confirms membership closure (pending or completed).
 * Existing content remains until explicit completed-receipt cleanup.
 */
import type {DeletionReceipt} from './deletion-api'
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function astroDeviceFenceKey(userId:string){
 if(!UUID.test(userId))throw new Error('ASTRO_ACCOUNT_SCOPE_INVALID')
 return 'orbis-maya-closed-v1:'+encodeURIComponent(userId)
}
export function isAstroDeviceFenced(userId:string,storage:Pick<Storage,'getItem'>=localStorage){
 if(!UUID.test(userId))return false
 try{return storage.getItem(astroDeviceFenceKey(userId))!==null}catch{return true}
}
export function fenceAstroDevice(userId:string,receipt:DeletionReceipt,storage:Pick<Storage,'setItem'|'getItem'>=localStorage){
 if((receipt.state!=='pending'&&receipt.state!=='completed')||receipt.clearLocalData!==(receipt.state==='completed')||!UUID.test(receipt.id))throw new Error('ASTRO_ACCOUNT_RECEIPT_INVALID')
 const key=astroDeviceFenceKey(userId)
 const old=storage.getItem(key)
 if(old!==null&&old!==receipt.id)throw new Error('ASTRO_ACCOUNT_RECEIPT_CONFLICT')
 storage.setItem(key,receipt.id)
 if(storage.getItem(key)!==receipt.id)throw new Error('ASTRO_ACCOUNT_FENCE_FAILED')
}
export function requireAstroDeviceWritable(userId:string,storage:Pick<Storage,'getItem'>=localStorage){
 if(isAstroDeviceFenced(userId,storage))throw new Error('ASTRO_ACCOUNT_CLOSED')
}
export function requireAstroScopeWritable(scope:string){
 if(scope.startsWith('user:'))requireAstroDeviceWritable(scope.slice(5))
}
