import {useSyncExternalStore} from 'react'
import {isAstroDeviceFenced} from './device-account-fence'
const subscribe=(listener:()=>void)=>{
 window.addEventListener('storage',listener);window.addEventListener('maya-account-closure',listener)
 return ()=>{window.removeEventListener('storage',listener);window.removeEventListener('maya-account-closure',listener)}
}
export function useAstroDeviceFenced(userId:string|undefined){
 return useSyncExternalStore(subscribe,()=>userId?isAstroDeviceFenced(userId):false)
}
