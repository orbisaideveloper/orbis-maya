import {authClient} from '../auth/client'
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const version='orbis.maya.deletion.v1',scope='orbis-maya'
export type DeletionReceipt=Readonly<{id:string;state:'pending'|'completed';clearLocalData:boolean}>
export const deletionEnabled=()=>import.meta.env.VITE_MAYA_DELETION==='enabled'
export function parseDeletion(value:unknown):DeletionReceipt|null {
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('DELETION_INVALID')
 const o=value as Record<string,unknown>
 if(Object.keys(o).length!==3||o.version!==version||o.scope!==scope||!('request' in o))throw new Error('DELETION_INVALID')
 if(o.request===null)return null
 if(typeof o.request!=='object'||Array.isArray(o.request))throw new Error('DELETION_INVALID')
 const r=o.request as Record<string,unknown>
 if(Object.keys(r).length!==3||typeof r.id!=='string'||!UUID.test(r.id)||(r.state!=='pending'&&r.state!=='completed')||r.clearLocalData!==(r.state==='completed'))throw new Error('DELETION_INVALID')
 return {id:r.id,state:r.state,clearLocalData:r.clearLocalData}
}
function isReauthResponse(status:number,raw:string){
 if(status!==401)return false
 try{return JSON.parse(raw).error==='MAYA_REAUTH_REQUIRED'}catch{return false}
}
function verifiedReceipt(raw:string,response:Response,posting:boolean){
 if(raw.length>8192)throw new Error('DELETION_INVALID')
 if(!response.ok){
  if(isReauthResponse(response.status,raw))throw new Error('MAYA_REAUTH_REQUIRED')
  throw new Error('DELETION_UNAVAILABLE')
 }
 const receipt=parseDeletion(JSON.parse(raw))
 if(posting&&(!receipt||response.status!==(receipt.state==='pending'?202:200)))throw new Error('DELETION_INVALID')
 return receipt
}
export async function deletionRequest(options:Readonly<{origin:string|undefined;requestId?:string;getToken:()=>Promise<string|null>;signal?:AbortSignal;fetch?:typeof fetch}>){
 if(!options.origin||!/^https:\/\/[a-z0-9.-]+(?::\d+)?\/?$/i.test(options.origin))throw new Error('DELETION_UNAVAILABLE')
 const origin=new URL(options.origin).origin
 if(options.requestId!==undefined&&!UUID.test(options.requestId))throw new Error('DELETION_INVALID')
 const token=await options.getToken()
 if(!token||!/^[A-Za-z0-9._~-]+$/.test(token))throw new Error('DELETION_AUTH_REQUIRED')
 const posting=options.requestId!==undefined
 const response=await (options.fetch??fetch)(origin+'/api/v1/customer/maya/privacy/deletion-requests',{method:posting?'POST':'GET',credentials:'omit',redirect:'error',cache:'no-store',signal:options.signal,
 headers:{Authorization:'Bearer '+token,...(posting?{'Content-Type':'application/json'}:{})},
 ...(posting?{body:JSON.stringify({version,scope,confirm:true,requestId:options.requestId})}:{})})
 return verifiedReceipt(await response.text(),response,posting)
}
export async function deletionForUser(userId:string,requestId?:string,signal?:AbortSignal){
 if(!deletionEnabled()||!authClient)throw new Error('DELETION_UNAVAILABLE')
 const client=authClient
 const token=async()=>{const {data,error}=await client.auth.getSession();return !error&&data.session?.user.id===userId?data.session.access_token:null}
 const result=await deletionRequest({origin:import.meta.env.VITE_ORBIS_CUSTOMER_API_URL,getToken:token,requestId,signal})
 if(!await token())throw new Error('DELETION_AUTH_REQUIRED')
 return result
}
