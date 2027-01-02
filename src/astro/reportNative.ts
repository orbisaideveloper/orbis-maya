import {registerPlugin} from '@capacitor/core'
const bridge=registerPlugin<{
 save(options:{name:string;mime:string;data:string}):Promise<{saved:boolean}>
 print(options:{html:string;name:string}):Promise<void>
}>('OrbisReportExport')
export function nativePrint(html:string,name:string){return bridge.print({html,name})}
export async function nativeSave(bytes:ArrayBuffer,name:string,mime:string){
 const data=new Uint8Array(bytes)
 // Avoid call-stack expansion for reports containing many rows.
 let binary=''
 for(const byte of data)binary+=String.fromCodePoint(byte)
 return (await bridge.save({name,mime,data:btoa(binary)})).saved
}
