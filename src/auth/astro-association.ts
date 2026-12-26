import {authClient} from './client'
import {loadOrbisIdentity} from './orbis-identity'
import {deletionEnabled} from '../privacy/deletion-api'
const version='orbis.maya.association.v1',scope='orbis-maya'
export const associationEnabled=deletionEnabled
export type AstroAssociation='associated'|'closed'
export async function associateAstro(options:Readonly<{origin:string|undefined;getToken:()=>Promise<string|null>;signal:AbortSignal;fetch?:typeof fetch}>):Promise<AstroAssociation>{
 if(!options.origin||!/^https:\/\/[a-z0-9.-]+(?::\d+)?\/?$/i.test(options.origin))throw new Error('ASTRO_ASSOCIATION_UNAVAILABLE')
 if(options.signal.aborted)throw new Error('ASTRO_ASSOCIATION_CANCELLED')
 const token=await options.getToken()
 if(!token||!/^[A-Za-z0-9._~-]+$/.test(token))throw new Error('ASTRO_ASSOCIATION_AUTH_REQUIRED')
 const response=await (options.fetch??fetch)(new URL(options.origin).origin+'/api/v1/customer/maya/association',{
  method:'POST',credentials:'omit',redirect:'error',cache:'no-store',signal:options.signal,
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({version,scope}),
 })
 const raw=await response.text()
 if(raw.length>8192)throw new Error('ASTRO_ASSOCIATION_INVALID')
 const value:unknown=JSON.parse(raw)
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('ASTRO_ASSOCIATION_INVALID')
 const receipt=value as Record<string,unknown>
 if(response.status===409&&Object.keys(receipt).length===1&&receipt.error==='MAYA_CLOSED')return 'closed'
 if(response.status!==200||Object.keys(receipt).length!==3||receipt.version!==version||receipt.scope!==scope||receipt.state!=='associated')throw new Error('ASTRO_ASSOCIATION_INVALID')
 return 'associated'
}
export async function ensureAstroAssociation(userId:string,signal:AbortSignal):Promise<AstroAssociation>{
 if(!associationEnabled()||!authClient)throw new Error('ASTRO_ASSOCIATION_UNAVAILABLE')
 const client=authClient
 const token=async()=>{const {data,error}=await client.auth.getSession();return !error&&data.session?.user.id===userId?data.session.access_token:null}
 // Existing verified Central session, no independent local identity.
 await loadOrbisIdentity(userId,signal)
 const result=await associateAstro({origin:import.meta.env.VITE_ORBIS_CUSTOMER_API_URL,getToken:token,signal})
 if(signal.aborted||!await token())throw new Error('ASTRO_ASSOCIATION_AUTH_REQUIRED')
 return result
}
