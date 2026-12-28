import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react'
import {GoogleAccountButton} from '../src/auth/GoogleAccountButton'
import {createAuthStore} from '../src/auth/store'
import type {SupabaseClient} from '@supabase/supabase-js'

const bridge=vi.hoisted(()=>({choose:vi.fn(),cancel:vi.fn(),removeItem:vi.fn(),native:true,authenticate:vi.fn(),getLastFailure:vi.fn()}))
vi.mock('../src/android',()=>({sessionStorageAdapter:bridge,get android(){return bridge.native}}))
vi.mock('@capacitor/core',()=>({registerPlugin:(name:string)=>name==='OrbisGoogleIdentity'?bridge:null}))
vi.mock('../src/auth/store',async importOriginal=>({
  ...await importOriginal<typeof import('../src/auth/store')>(),authStore:bridge,
}))
const nonce='a'.repeat(43)
const nonceDigest='66d34fba71f8f450f7e45598853e53bfc23bbd129027cbb131a2f4ffd7878cd0'
const clientId='123-abc.apps.googleusercontent.com'
const customer={orbisIdentityId:'11111111-1111-7111-8111-111111111111',displayId:'ORB-U-23456789'}
const receipt={version:'orbis.customer.v1',customer}
const user={id:'12345678-1234-4234-8234-123456789abc'}
const accessToken='header.'+btoa(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600}))+'.signature'
const session={accessToken,refreshToken:'fixture',expiresIn:3600}
function setup(link=false,problem=''){
  const auth={
    getSession:vi.fn(async()=>({data:{session:link?{user,access_token:'original'}:null}})),
    getUser:vi.fn(async(token:string)=>({data:{user:problem==='swap'&&token===accessToken?{id:'another'}:user}})),
    setSession:vi.fn(async tokens=>({data:{session:tokens,user}})),
  }
  const store=createAuthStore({auth} as unknown as SupabaseClient)
  bridge.authenticate.mockImplementation(store.authenticate)
  bridge.getLastFailure.mockImplementation(store.getLastFailure)
  const request=vi.fn(async(url:string,init:RequestInit)=>{
    expect(init.headers).toEqual(expect.objectContaining(link?{Authorization:'Bearer '+(url.endsWith('session')&&auth.getUser.mock.calls.length>1?accessToken:'original')}:{}))
    if(url.endsWith('challenge'))return Response.json({clientId,nonce,nonceDigest:problem==='nonce'?'0'.repeat(64):nonceDigest})
    if(url.endsWith('session'))return Response.json(receipt)
    expect(JSON.parse(String(init.body))).toEqual({nonce,idToken:'google-proof'})
    if(problem==='link-required')return Response.json({error:'CUSTOMER_GOOGLE_LINK_REQUIRED'},{status:401})
    if(problem==='account-switch')return Response.json({error:'CUSTOMER_GOOGLE_ACCOUNT_SWITCH_REQUIRED'},{status:409})
    return problem==='expired'?new Response(null,{status:401}):Response.json({...receipt,session})
  })
  vi.stubGlobal('fetch',request)
  render(<GoogleAccountButton linkId={link?user.id:undefined}/>)
  fireEvent.click(screen.getByRole('button'))
  return {auth,request,store}
}
beforeEach(()=>{
  vi.stubEnv('VITE_ORBIS_CUSTOMER_API_URL','https://astro-admin.invalid')
  vi.stubEnv('VITE_SUPABASE_URL','https://maya-auth.invalid')
  bridge.native=true
  bridge.choose.mockResolvedValue({idToken:'google-proof'})
})
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs();vi.clearAllMocks()})
it.each([true,false])('uses Credential Manager with the nonce digest, linking=%s',async link=>{
  const {auth}=setup(link)
  await waitFor(()=>expect(auth.setSession).toHaveBeenCalledOnce())
  expect(bridge.choose).toHaveBeenCalledWith({clientId,nonce:nonceDigest})
  expect(document.querySelector('script[src*="accounts.google"]')).toBeNull()
})
it.each(['nonce','expired','swap','cancel'])('rejects %s during linking without changing session',async problem=>{
  if(problem==='cancel')bridge.choose.mockRejectedValueOnce(new Error('cancelled'))
  const {auth,request}=setup(true,problem)
  await screen.findByRole('status')
  expect(auth.setSession).not.toHaveBeenCalled()
  expect(request).toHaveBeenCalledTimes(['nonce','cancel'].includes(problem)?2:3)
  if(problem==='nonce')expect(bridge.choose).not.toHaveBeenCalled()
})
it('uses web GIS only on explicit action and exchanges a single callback',async()=>{
  bridge.native=false
  const initialize=vi.fn()
  const renderButton=vi.fn(()=>initialize.mock.calls[0][0].callback({credential:'google-proof'}))
  vi.stubGlobal('google',{accounts:{id:{initialize,renderButton}}})
  const {auth}=setup()
  await waitFor(()=>expect(auth.setSession).toHaveBeenCalledOnce())
  expect(initialize).toHaveBeenCalledWith(expect.objectContaining({nonce:nonceDigest,client_id:clientId}))
  expect(bridge.choose).not.toHaveBeenCalled()
})

it('hides the chooser if Central is unconfigured',()=>{
  vi.stubEnv('VITE_ORBIS_CUSTOMER_API_URL','')
  render(<GoogleAccountButton/>)
  expect(screen.queryByRole('button')).toBeNull()
})
it('aborts a native picker, ignores a late result and lets the user retry',async()=>{
  let complete!:(value:{idToken:string})=>void
  bridge.cancel.mockRejectedValueOnce(new Error('activity closed'))
  bridge.choose.mockImplementationOnce(()=>new Promise(resolve=>{complete=resolve}))
  const {auth,request}=setup()
  await waitFor(()=>expect(bridge.choose).toHaveBeenCalledOnce())
  fireEvent.click(screen.getByRole('button'))
  await waitFor(()=>expect(bridge.cancel).toHaveBeenCalledWith({nonce:nonceDigest}))
  complete({idToken:'late'})
  expect(request).toHaveBeenCalledTimes(1)
  expect(auth.setSession).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button'))
  await waitFor(()=>expect(auth.setSession).toHaveBeenCalledOnce())
})
it('evicts only native auth keys on failed remote revoke',async()=>{
  const {auth,store}=setup()
  await waitFor(()=>expect(auth.setSession).toHaveBeenCalledOnce())
  Object.assign(auth,{signOut:vi.fn().mockRejectedValue(new Error('offline'))})
  expect(await store.logout()).toBe('failed')
  expect(bridge.removeItem.mock.calls.map(([key])=>key)).toEqual(['orbis-maya-auth-v1','orbis-maya-auth-v1-user','orbis-maya-auth-v1-code-verifier'])
})
it('recovers from GIS loading failures, cancellation and a missing proof',async()=>{
  bridge.native=false
  const {auth,request}=setup()
  const script=()=>document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]')
  const loaded=async()=>{await waitFor(()=>expect(script()).toBeTruthy());return script()!}
  fireEvent.error(await loaded())
  await screen.findByRole('status')
  const retry=()=>fireEvent.click(screen.getByRole('button'))
  retry()
  const empty=await loaded()
  fireEvent.load(empty)
  await screen.findByRole('status')
  empty.remove()
  retry()
  const pending=await loaded()
  retry()
  await waitFor(()=>expect(bridge.authenticate).toHaveBeenCalledTimes(3))
  const initialize=vi.fn()
  const renderButton=vi.fn(()=>initialize.mock.calls.at(-1)![0].callback({}))
  vi.stubGlobal('google',{accounts:{id:{initialize,renderButton}}})
  fireEvent.load(pending)
  await waitFor(()=>expect(screen.queryByRole('status')).toBeNull())
  retry()
  await screen.findByRole('status')
  expect(renderButton).toHaveBeenCalledOnce()
  expect(request).toHaveBeenCalledTimes(4)
  expect(auth.setSession).not.toHaveBeenCalled()
  pending.remove()
})

it.each(['link-required','account-switch'])('directs an existing Central account to safe explicit linking: %s',async problem=>{
 const {auth,store}=setup(false,problem)
 expect(await screen.findByRole('status')).toHaveTextContent('ORBIS ID')
 expect(auth.setSession).not.toHaveBeenCalled()
 expect(store.getSnapshot().user).toBeNull()
})

it('uses one canonical Khata Central identity across password, Google link, logout and Google login',async()=>{
  const original='header.'+btoa(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,method:'password'}))+'.signature'
  const linked=accessToken, khataBinding={...customer}
  let current:null|{user:typeof user;access_token:string}=null
  const auth={
    getSession:vi.fn(async()=>({data:{session:current}})),
    getUser:vi.fn(async()=>({data:{user}})),
    setSession:vi.fn(async tokens=>{current={user,access_token:tokens.access_token};return {data:{session:tokens,user}}}),
    signOut:vi.fn(async()=>{current=null;return {error:null}}),
  }
  const store=createAuthStore({auth} as unknown as SupabaseClient)
  const receipts:typeof customer[]=[]
  const request=vi.fn(async(url:string,init:RequestInit)=>{
    if(url.endsWith('/google/challenge'))return Response.json({clientId,nonce,nonceDigest})
    if(url.endsWith('/session')){receipts.push(khataBinding);return Response.json({version:'orbis.customer.v1',customer:khataBinding})}
    if(url.endsWith('/login'))return Response.json({version:'orbis.customer.v1',customer:khataBinding,session:{...session,accessToken:original}})
    expect(url.endsWith('/google')).toBe(true)
    expect(JSON.parse(String(init.body))).toEqual({nonce,idToken:'google-proof'})
    return Response.json({version:'orbis.customer.v1',customer:khataBinding,session:{...session,accessToken:linked}})
  })
  vi.stubGlobal('fetch',request)
  expect(await store.submit('login','existing@example.test','test-password','')).toBe('done')
  expect(store.getSnapshot().user?.id).toBe(user.id)
  expect(await store.authenticate({mode:'google',linkId:user.id,choose:async()=> 'google-proof'})).toBe('done')
  expect(store.getSnapshot().user?.id).toBe(user.id)
  expect(await store.logout()).toBe('done')
  expect(await store.authenticate({mode:'google',choose:async()=> 'google-proof'})).toBe('done')
  expect(store.getSnapshot().user?.id).toBe(user.id)
  expect(receipts.length).toBeGreaterThanOrEqual(4)
  expect(receipts.every(value=>value.orbisIdentityId===khataBinding.orbisIdentityId&&value.displayId===khataBinding.displayId)).toBe(true)
  expect(request.mock.calls.some(([url])=>url.endsWith('/signup'))).toBe(false)
})

it.each([
 ['AUTH-GOOGLE-CONFIG','AUTH-GOOGLE-CONFIG'],
 ['AUTH-GOOGLE-NO-ACCOUNT','AUTH-GOOGLE-NO-ACCOUNT'],
 ['AUTH-GOOGLE-CANCELLED','AUTH-GOOGLE-CANCELLED'],
 ['provider private detail','AUTH-PICKER'],
])('shows only a safe native picker diagnostic for %s',async (message,code)=>{
  bridge.choose.mockRejectedValueOnce(new Error(message))
  const {auth,request}=setup()
  const output=await screen.findByRole('status')
  expect(output).toHaveTextContent(code)
  expect(output).not.toHaveTextContent('provider private detail')
  expect(request).toHaveBeenCalledTimes(1)
  expect(auth.setSession).not.toHaveBeenCalled()
})

it('does not expose a string rejection from the native provider',async()=>{
  bridge.choose.mockRejectedValueOnce('private-provider-string')
  const {auth}=setup()
  const output=await screen.findByRole('status')
  expect(output).toHaveTextContent('AUTH-PICKER')
  expect(output).not.toHaveTextContent('private-provider-string')
  expect(auth.setSession).not.toHaveBeenCalled()
})
