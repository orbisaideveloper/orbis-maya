import type { SupabaseClient } from '@supabase/supabase-js'
import { googleExchangeIssue, type GoogleExchangeIssue } from './google-exchange-diagnostics'

type Challenge = { clientId:string; nonce:string; nonceDigest:string }
type Input = {mode:'login'|'signup';identifier:string;password:string;name?:string}
  | {mode:'google';linkId?:string;choose:(challenge:Challenge,signal:AbortSignal)=>Promise<string>}

export class CentralGoogleLinkRequired extends Error {
  constructor(){super('CENTRAL_GOOGLE_LINK_REQUIRED')}
}

export type AuthIssueCode = GoogleExchangeIssue | 'AUTH-LOCAL'|'AUTH-CHALLENGE'|'AUTH-PICKER'|'AUTH-EXCHANGE'|'AUTH-VERIFY'|'AUTH-STORE'|'AUTH-TIMEOUT'|'AUTH-SERVICE-BUSY'|'AUTH-SERVICE-UNAVAILABLE'|'AUTH-CONNECTION'|'AUTH-GOOGLE-CANCELLED'|'AUTH-GOOGLE-CONFIG'|'AUTH-GOOGLE-NO-ACCOUNT'
export class CentralAuthIssue extends Error {
  readonly code:AuthIssueCode
  constructor(code:AuthIssueCode){super(code);this.code=code}
}

export function isServiceIssue(code:AuthIssueCode){
  return ['AUTH-SERVICE-BUSY','AUTH-SERVICE-UNAVAILABLE','AUTH-CONNECTION','AUTH-TIMEOUT'].includes(code)
}

export const CENTRAL_REQUEST_TIMEOUT = 75_000

async function atStage<T>(code:AuthIssueCode,operation:()=>Promise<T>):Promise<T> {
  try { return await operation() }
  catch(error) {
    if (error instanceof CentralGoogleLinkRequired || error instanceof CentralAuthIssue) throw error
    if (error instanceof DOMException && error.name==='TimeoutError') throw new CentralAuthIssue('AUTH-TIMEOUT')
    throw new CentralAuthIssue(code)
  }
}

function requireValid(condition:unknown): asserts condition {
  if (!condition) throw new Error('CENTRAL_UNAVAILABLE')
}

export function centralConfigured() {
  const origin = import.meta.env.VITE_ORBIS_CUSTOMER_API_URL
  const issuer = import.meta.env.VITE_SUPABASE_URL
  return (origin === 'https://orbis-admin-staging.onrender.com' && issuer === 'https://aqcwhqdzniruvoqwfsij.supabase.co')
    || (origin === 'https://astro-admin.invalid' && issuer === 'https://maya-auth.invalid')
}

async function call(path:string, signal:AbortSignal, body?:unknown, token?:string) {
  requireValid(centralConfigured())
  const response = await fetch(import.meta.env.VITE_ORBIS_CUSTOMER_API_URL + '/api/v1/customer/' + path, {
    signal:AbortSignal.any([signal,AbortSignal.timeout(CENTRAL_REQUEST_TIMEOUT)]), credentials:'omit',redirect:'error',
    cache:'no-store',referrerPolicy:'no-referrer',method:body ? 'POST':'GET',
    headers:{...(body ? {'Content-Type':'application/json'} : {}),...(token ? {Authorization:'Bearer '+token}:{})},
    body:JSON.stringify(body),
  }).catch((error:unknown)=>{
    if(error instanceof TypeError)throw new CentralAuthIssue('AUTH-CONNECTION')
    throw error
  })
  const raw = await response.text()
  requireValid(raw.length<=65536)
  if(response.status===200)return JSON.parse(raw)
  if(path==='google')googleFailure(raw)
  if(response.status===429)throw new CentralAuthIssue('AUTH-SERVICE-BUSY')
  if(response.status>=500||response.headers.get('content-type')?.includes('text/html'))throw new CentralAuthIssue('AUTH-SERVICE-UNAVAILABLE')
  throw new Error('CENTRAL_UNAVAILABLE')
}

function googleFailure(raw:string){
  let code:unknown
  try {code=JSON.parse(raw).error} catch {return}
  if(code==='CUSTOMER_GOOGLE_LINK_REQUIRED'||code==='CUSTOMER_GOOGLE_ACCOUNT_SWITCH_REQUIRED')throw new CentralGoogleLinkRequired()
  const diagnostic=googleExchangeIssue(code)
  if(diagnostic)throw new CentralAuthIssue(diagnostic)
}

function identity(value:Record<string,unknown>) {
  const customer = value?.customer as {orbisIdentityId:string;displayId:string}
  requireValid(value?.version==='orbis.customer.v1' && typeof customer?.orbisIdentityId==='string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(customer.orbisIdentityId) &&
    typeof customer.displayId==='string' && /^ORB-U-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(customer.displayId))
  return customer.orbisIdentityId + '/' + customer.displayId
}

async function verifiedChallenge(signal:AbortSignal,token?:string) {
  const challenge:Challenge = await call('google/challenge',signal,{},token)
  const {nonce,nonceDigest,clientId} = challenge
  requireValid(typeof nonce==='string' && /^[A-Za-z0-9_-]{43}$/.test(nonce) &&
    typeof clientId==='string' && /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(clientId))
  const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce))
  requireValid(nonceDigest===Array.from(new Uint8Array(hash), b=>b.toString(16).padStart(2,'0')).join(''))
  signal.throwIfAborted()
  return challenge
}

async function proof(input:Extract<Input,{mode:'google'}>, signal:AbortSignal, token?:string) {
  const challenge = await atStage('AUTH-CHALLENGE',()=>verifiedChallenge(signal,token))
  return atStage('AUTH-PICKER',async()=>{
    const idToken = await input.choose(challenge,signal)
    requireValid(typeof idToken==='string' && idToken.length>0 && idToken.length<=8192)
    return {nonce:challenge.nonce,idToken}
  })
}

async function subject(client:SupabaseClient,token:string) {
  const {data,error} = await client.auth.getUser(token)
  requireValid(!error && data.user?.id)
  return data.user.id
}

function verifiedCredentials(session:{accessToken:unknown;refreshToken:unknown;expiresIn:number},link:string|undefined,prior:string|undefined,receipt:string){
  const {accessToken,refreshToken,expiresIn}=session
  requireValid((!link || prior===receipt) && Number.isInteger(expiresIn) && expiresIn>0 && expiresIn<=86400 &&
    typeof accessToken==='string' && accessToken.length<=8192 && typeof refreshToken==='string' && refreshToken.trim() && refreshToken.length<=8192)
  return {accessToken,refreshToken}
}

function verifyTokenLifetime(accessToken:string,id:string){
  // Never let setSession take its expired-token refresh branch before verification.
  const claims=JSON.parse(atob(accessToken.split('.')[1].replaceAll('-','+').replaceAll('_','/')))
  requireValid(claims.sub===id && Number.isSafeInteger(claims.exp) && claims.exp>Date.now()/1000+60)
}

function passwordBody(input:Extract<Input,{mode:'login'|'signup'}>){
  return {identifier:input.identifier,password:input.password,...(input.mode==='signup'?{name:input.name}:{})}
}

export async function exchange(client:SupabaseClient,input:Input,signal:AbortSignal) {
  const link = input.mode==='google' ? input.linkId : undefined
  const current = async () => {
    const {data,error} = await client.auth.getSession()
    requireValid(!error && (link ? data.session?.user.id===link : !data.session))
    return data.session?.access_token
  }
  const previous = await atStage('AUTH-LOCAL',current)
  const prior = await atStage('AUTH-VERIFY',async()=>{
    if(link) requireValid(previous && await subject(client,previous)===link)
    return previous && identity(await call('session',signal,undefined,previous))
  })
  const body = input.mode==='google' ? await proof(input,signal,previous) : passwordBody(input)
  await atStage('AUTH-EXCHANGE-SESSION',async()=>{
    requireValid(await current()===previous)
    signal.throwIfAborted()
  })
  const result = await atStage('AUTH-EXCHANGE',()=>call(input.mode,signal,body,previous))
  return atStage('AUTH-VERIFY',async()=>{
    const receipt = identity(result)
    const {accessToken,refreshToken}=verifiedCredentials(result.session,link,prior,receipt)
    const id = await subject(client,accessToken)
    requireValid((!link || id===link) && receipt===identity(await call('session',signal,undefined,accessToken)))
    requireValid(await current()===previous)
    verifyTokenLifetime(accessToken,id)
    signal.throwIfAborted()
    return {id,access_token:accessToken,refresh_token:refreshToken}
  })
}

export async function readGoogleLinked(client:SupabaseClient|null,userId:string,signal:AbortSignal):Promise<boolean>{
  requireValid(client)
  const previous=await client.auth.getSession()
  requireValid(!previous.error && previous.data.session?.user.id===userId)
  const status=await call('security',signal,undefined,previous.data.session.access_token)
  requireValid(status?.version==='orbis.customer.security.v1' && typeof status.passwordSet==='boolean')
  requireValid(Array.isArray(status.googleAccounts) && status.googleAccounts.length<=20)
  requireValid(status.googleAccounts.every(validGoogleAccount))
  const current=await client.auth.getSession()
  requireValid(!current.error && current.data.session?.user.id===userId)
  signal.throwIfAborted()
  return status.googleAccounts.length>0
}

function validGoogleAccount(value:unknown){
  if(!value || typeof value!=='object' || !('email' in value))return false
  return value.email===null || (typeof value.email==='string' && value.email.length<=254 && /^[^\s@]+@[^\s@]+$/u.test(value.email))
}
