import { receiptEnabled, parseResponseReference, type ResponseReference } from './gateway'
import { authClient } from '../auth/client'

export const reportReasons = ['unsafe','abuse','privacy','misleading','other'] as const
export type ReportReason=typeof reportReasons[number]
export type ReportState=Readonly<{id:string;state:'queued'|'reviewed'}>
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
function reportEndpoint(raw:string|undefined,status:boolean) {
 if (!raw) throw new Error('REPORT_UNAVAILABLE')
 const url=new URL(raw)
 if (url.protocol!=='https:' || url.pathname!=='/api/maya/request'||url.username||url.password||url.search||url.hash) throw new Error('REPORT_UNAVAILABLE')
 url.pathname=status?'/api/maya/report/status':'/api/maya/report'
 return url.href
}
export function parseReport(value:unknown):ReportState {
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('REPORT_INVALID')
 const o=value as Record<string, unknown>,r=o.report
 if(Object.keys(o).length!==3||o.version!=='maya.report.v1'||o.success!==true||!r||typeof r!=='object'||Array.isArray(r))throw new Error('REPORT_INVALID')
 const report=r as Record<string,unknown>
 if(Object.keys(report).length!==2||typeof report.id!=='string'||!uuid.test(report.id)||(report.state!=='queued'&&report.state!=='reviewed'))throw new Error('REPORT_INVALID')
 return {id:report.id,state:report.state}
}
export async function sendReport(options:Readonly<{url:string|undefined;reference:ResponseReference;reason?:ReportReason;consentedExcerpt?:string;getToken:()=>Promise<string|null>;fetch?:typeof fetch;signal?:AbortSignal}>):Promise<ReportState>{
 const reference=parseResponseReference(options.reference)
 const excerpt=options.consentedExcerpt
 if(excerpt!==undefined&&(!options.reason||!excerpt.trim()||excerpt.length>500||/[\p{Cc}\p{Cf}]/u.test(excerpt)))throw new Error('REPORT_INVALID')
 if(!reference||options.reason&&!reportReasons.includes(options.reason))throw new Error('REPORT_INVALID')
 const endpoint=reportEndpoint(options.url,options.reason===undefined)
 const token=await options.getToken()
 if(!token||! /^[A-Za-z0-9._~-]+$/.test(token))throw new Error('REPORT_AUTH_REQUIRED')
 const response=await (options.fetch??fetch)(endpoint,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:options.signal,
 headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
 body:JSON.stringify({version:'maya.report.v1',...reference,...(options.reason?{reason:options.reason}:{}),...(excerpt!==undefined?{excerpt:excerpt.trim(),consent:true}:{})})})
 if(!response.ok)throw new Error('REPORT_UNAVAILABLE')
 const raw=await response.text()
 if(raw.length>8192)throw new Error('REPORT_INVALID')
 return parseReport(JSON.parse(raw))
}
export async function reportForUser(userId:string,reference:ResponseReference,reason?:ReportReason,signal?:AbortSignal,consentedExcerpt?:string) {
 if(!receiptEnabled()||!authClient)throw new Error('REPORT_UNAVAILABLE')
 const client=authClient
 const token=async()=>{const {data,error}=await client.auth.getSession();return !error&&data.session?.user.id===userId?data.session.access_token:null}
 const result=await sendReport({url:import.meta.env.VITE_MAYA_GATEWAY_URL,reference,reason,getToken:token,signal,consentedExcerpt})
 if(!await token())throw new Error('REPORT_AUTH_REQUIRED')
 return result
}
