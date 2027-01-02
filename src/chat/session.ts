import {isAstroDeviceFenced,requireAstroDeviceWritable} from '../privacy/device-account-fence'
import type {Attachment} from './attachments'
import {useSyncExternalStore} from 'react'
import {authClient} from '../auth/client'
import {createMayaGateway,MayaGatewayError,receiptEnabled,type ResponseReference} from '../ai/gateway'
import {ensureChart,birthSignature} from '../astro/savedChart'
import {readFamily} from '../profile/family'
import {chartFacts,mayaCurrentContext,type ChartFacts,type MayaCurrentContext} from '../astro/mayaContext'
import {readCurrent} from '../astro/currentReading'
import type {Locale} from '../i18n'
import {responseLanguage} from '../dream/record'
export type Message=Readonly<{id:string;role:'user'|'assistant';text:string;reference?:ResponseReference}>
type State=Readonly<{messages:readonly Message[];draft:string;busy:boolean;failure:MayaGatewayError['code']|null;storageFailed:boolean;signature:string;personId:string}>
const sessions=new Map<string,State>(),listeners=new Map<string,Set<()=>void>>(),requests=new Map<string,AbortController>()
const closedState:State={messages:[],draft:'',busy:false,failure:null,storageFailed:false,signature:'',personId:'self'}
const key=(user:string,person:string)=>`orbis-maya-chat-v1:${encodeURIComponent(user)}:${encodeURIComponent(person)}`
function read(user:string,person:string):State{
 if(isAstroDeviceFenced(user))return closedState
 const k=key(user,person),current=sessions.get(k);if(current)return current
 try{if(person==='conversation'&&!localStorage.getItem(k)){const own=read(user,'self');if(own.messages.length||own.draft){const migrated={...own,busy:false};sessions.set(k,migrated);return migrated}}}catch{/* Device save failures are shown when publishing. */}
 let messages:Message[]=[],draft='',signature='',personId='self'
 try{const v=JSON.parse(localStorage.getItem(k)??'null') as State|null
  if(v&&Array.isArray(v.messages))messages=v.messages.filter(m=>m&&typeof m.id==='string'&&typeof m.text==='string'&&(m.role==='user'||m.role==='assistant'))
  if(typeof v?.draft==='string')draft=v.draft.slice(0,4000)
  if(typeof v?.signature==='string')signature=v.signature
  if(typeof v?.personId==='string')personId=v.personId
 }catch{/* A corrupt local record must not become model context. */}
 const state={messages,draft,busy:false,failure:null,storageFailed:false,signature,personId};sessions.set(k,state);return state
}
function update(user:string,person:string,patch:Partial<State>){
 if(isAstroDeviceFenced(user))return closedState
 const k=key(user,person)
 let state={...read(user,person),...patch}
 try{
  requireAstroDeviceWritable(user)
  localStorage.setItem(k,JSON.stringify({...state,busy:false,failure:null}))
  state={...state,storageFailed:false}
 }catch{state={...state,storageFailed:true}}
 sessions.set(k,state)
 listeners.get(k)?.forEach(f=>f())
 return state
}
export function setChatDraft(user:string,person:string,draft:string){update(user,person,{draft})}
export function clearChat(user:string,person:string){
 const k=key(user,person);requests.get(k)?.abort()
 requests.delete(k)
 return !update(user,person,{messages:[],draft:'',signature:'',personId:'self',failure:null,busy:false}).storageFailed
}
export function clearAllChats(user:string){
 const prefix=`orbis-maya-chat-v1:${encodeURIComponent(user)}:`
 try{
  const keys=new Set([...sessions.keys(),...Array.from({length:localStorage.length},(_,index)=>localStorage.key(index)).filter((k):k is string=>k!==null)])
  for(const k of keys)if(k.startsWith(prefix)){
   requests.get(k)?.abort();requests.delete(k);localStorage.removeItem(k)
   sessions.set(k,{messages:[],draft:'',signature:'',personId:'self',failure:null,busy:false,storageFailed:false})
   listeners.get(k)?.forEach(f=>f())
  }
  return clearChat(user,'conversation')
 }catch{return false}
}
export function useChat(user:string,person:string){const k=key(user,person);return useSyncExternalStore(listener=>{const set=listeners.get(k)??new Set();set.add(listener);listeners.set(k,set);return()=>{set.delete(listener);if(!set.size)listeners.delete(k)}},()=>read(user,person))}
export const chatConfigured=()=>createMayaGateway({url:import.meta.env.VITE_MAYA_GATEWAY_URL,getToken:()=>Promise.resolve(null)}).configured
function modelHistory(full:readonly Message[],facts:unknown){
 const history=full.slice(-5)
 while(history.length>1&&history[0].role!=='user')history.shift()
 const mapped=()=>history.map(m=>({role:m.role,content:m.role==='assistant'?m.text.slice(0,4000):m.text}))
 while(history.length>1&&new TextEncoder().encode(JSON.stringify({messages:mapped(),chart:facts})).byteLength>28000)history.splice(0,2)
 return mapped()
}
function requestReply(user:string,language:Locale,messages:ReturnType<typeof modelHistory>,facts:ChartFacts|undefined,currentContext:MayaCurrentContext|undefined,attachments:readonly Attachment[],signal:AbortSignal){
 const gateway=createMayaGateway({receipt:receiptEnabled(),url:import.meta.env.VITE_MAYA_GATEWAY_URL,getToken:async()=>{
  if(!authClient){return null}
  const {data,error}=await authClient.auth.getSession()
  return !error&&data.session?.user.id===user?data.session.access_token:null
 }})
 if(facts)return gateway.request({version:'maya.v1',capability:'astro.interpretation',language,input:{messages,chart:facts,...(currentContext?{currentContext}:{})}},signal)
 return gateway.request({version:'maya.v1',capability:'general.chat',language,input:{messages,...(attachments.length?{attachments:[...attachments]}:{})}},signal)
}
function publishFailure(user:string,person:string,cause:unknown,stage:string,signal:AbortSignal){
 if(signal.aborted)return
 console.warn('MAYA_CHAT_FAILURE_STAGE:',stage)
 update(user,person,{failure:cause instanceof MayaGatewayError?cause.code:'network'})
}
async function preparedContext(user:string,targetPerson:string,profile:ReturnType<typeof readFamily>['people'][number]['profile'],attachments:readonly Attachment[],evaluation?:number){
 const chart=attachments.length?undefined:await ensureChart(`user:${user}`,targetPerson,profile)
 const facts=chart?chartFacts(chart):undefined
 let currentContext:MayaCurrentContext|undefined
 // A default current calculation can become unavailable when time data expires.
 // Explicitly selected time must fail clearly, not silently use the wrong instant.
 if(chart&&profile.birthLocation){
  try{currentContext=mayaCurrentContext(await readCurrent(chart,evaluation??Date.now(),profile.birthLocation))}
  catch{if(evaluation!==undefined)throw new MayaGatewayError('invalid-input')}
 }
 return {facts,currentContext}
}
type SendContext=Readonly<{user:string;person:string;locale:Locale;targetPerson:string;attachments:readonly Attachment[];evaluation?:number;initial:State;k:string;controller:AbortController}>
function isActive(ctx:SendContext){return !ctx.controller.signal.aborted&&requests.get(ctx.k)===ctx.controller}
async function executeSend(ctx:SendContext,phase:{stage:string}){
 const {user,person,locale,targetPerson,attachments,evaluation,initial,controller}=ctx
 const profile=readFamily(`user:${user}`).people.find(p=>p.id===targetPerson)?.profile
 if(!profile)throw new MayaGatewayError('invalid-input')
 const baseSignature=birthSignature(profile),signature=evaluation===undefined?baseSignature:JSON.stringify([baseSignature,evaluation])
 const next:Message={id:crypto.randomUUID(),role:'user',text:initial.draft.trim()}
 const last=initial.messages.at(-1),full=last?.role==='user'&&last.text===next.text?[...initial.messages]:[...initial.messages,next]
 update(user,person,{messages:full,personId:targetPerson})
 phase.stage='chart-preparation'
 const {facts,currentContext}=await preparedContext(user,targetPerson,profile,attachments,evaluation)
 if(!isActive(ctx))return
 const sameContext=initial.signature===signature&&initial.personId===targetPerson
 const messages=modelHistory(sameContext?full:[next],{facts,currentContext})
 phase.stage='gateway'
 const result=await requestReply(user,responseLanguage(next.text,locale),messages,facts,currentContext,attachments,controller.signal)
 if(controller.signal.aborted)return
 update(user,person,{messages:[...full,{id:crypto.randomUUID(),role:'assistant',text:result.reply,...(result.reference?{reference:result.reference}:{})}],draft:'',signature})
 return true
}
export async function sendChat(user:string,person:string,locale:Locale,targetPerson=person,attachments:readonly Attachment[]=[],evaluation?:number){
 if(isAstroDeviceFenced(user))return
 const k=key(user,person),initial=read(user,person);if(requests.has(k)||!initial.draft.trim())return
 const controller=new AbortController();requests.set(k,controller);update(user,person,{busy:true,failure:null})
 const auth=authClient?.auth.onAuthStateChange((_event,session)=>{if(session?.user.id!==user)controller.abort()})
 const phase={stage:'profile'}
 try{return await executeSend({user,person,locale,targetPerson,attachments,evaluation,initial,k,controller},phase)}
 catch(cause){publishFailure(user,person,cause,phase.stage,controller.signal)}
 finally{auth?.data.subscription.unsubscribe();if(requests.get(k)===controller){
   requests.delete(k)
   update(user,person,{busy:false})
 }}
}

export function addClarification(user:string,thread:string,reply:string){const s=read(user,thread);update(user,thread,{messages:[...s.messages,{id:crypto.randomUUID(),role:'user',text:s.draft},{id:crypto.randomUUID(),role:'assistant',text:reply}],draft:''})}

export function quiesceAstroChats(user:string){
 const prefix=`orbis-maya-chat-v1:${encodeURIComponent(user)}:`
 for(const [k,controller] of requests)if(k.startsWith(prefix)){controller.abort();requests.delete(k)}
 // Snapshot intentionally: subscriber notification can add a session during iteration.
 const sessionKeys=new Set(sessions.keys())
 for(const k of sessionKeys)if(k.startsWith(prefix)){
   sessions.delete(k)
   listeners.get(k)?.forEach(listener=>listener())
 }
}
