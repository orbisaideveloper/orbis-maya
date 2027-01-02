import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react'
import {GoogleAccountButton} from '../src/auth/GoogleAccountButton'
import {GoogleLinkAccount} from '../src/auth/GoogleLinkAccount'
import {readGoogleLinked} from '../src/auth/central'
import {setLocale} from '../src/i18n'
import {createAuthStore} from '../src/auth/store'
import type {SupabaseClient} from '@supabase/supabase-js'

const bridge=vi.hoisted(()=>({choose:vi.fn(),cancel:vi.fn(),removeItem:vi.fn(),native:true,authenticate:vi.fn(),getLastFailure:vi.fn()}))
vi.mock('../src/android',()=>({sessionStorageAdapter:bridge,savedSessionLocked:()=>false,get android(){return bridge.native}}))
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
    if(url.endsWith('challenge')&&problem==='edge-blocked')return new Response('<html>private edge detail</html>',{status:429,headers:{'Content-Type':'text/html'}})
    if(url.endsWith('challenge'))return Response.json({clientId,nonce,nonceDigest:problem==='nonce'?'0'.repeat(64):nonceDigest})
    if(url.endsWith('session'))return Response.json(receipt)
    expect(JSON.parse(String(init.body))).toEqual({nonce,idToken:'google-proof'})
    if(problem==='link-required')return Response.json({error:'CUSTOMER_GOOGLE_LINK_REQUIRED'},{status:401})
    if(problem==='account-switch')return Response.json({error:'CUSTOMER_GOOGLE_ACCOUNT_SWITCH_REQUIRED'},{status:409})
    if(problem.startsWith('server:'))return Response.json({error:problem.slice(7)},{status:401})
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

it.each([
 ['CUSTOMER_GOOGLE_TOKEN_INVALID','AUTH-GOOGLE-TOKEN-INVALID'],
 ['CUSTOMER_AUTH_FAILED','AUTH-GOOGLE-AUTH-REJECTED'],
 ['CUSTOMER_SERVICE_UNAVAILABLE','AUTH-GOOGLE-SERVICE'],
 ['CUSTOMER_GOOGLE_UNAVAILABLE','AUTH-GOOGLE-SERVICE'],
 ['CUSTOMER_AUTH_NOT_CONFIGURED','AUTH-GOOGLE-SERVICE'],
 ['CUSTOMER_RATE_LIMITED','AUTH-GOOGLE-RATE-LIMIT'],
 ['CUSTOMER_ORIGIN_DENIED','AUTH-GOOGLE-ORIGIN'],
 ['CUSTOMER_INPUT_INVALID','AUTH-GOOGLE-INPUT'],
 ['CUSTOMER_LOGIN_REQUIRED','AUTH-EXCHANGE-SESSION'],
 ['CUSTOMER_IDENTITY_UNAVAILABLE','AUTH-GOOGLE-IDENTITY'],
 ['CUSTOMER_SESSION_UNAVAILABLE','AUTH-GOOGLE-SESSION'],
 ['private-token-value','AUTH-EXCHANGE'],
 ['__proto__','AUTH-EXCHANGE'],
])('maps only safe exchange diagnostics: %s',async (server,code)=>{
  const {auth}=setup(true,'server:'+server)
  const output=await screen.findByRole('status')
  expect(output).toHaveTextContent(code)
  expect(output).not.toHaveTextContent(server)
  expect(auth.setSession).not.toHaveBeenCalled()
})

it('distinguishes a changed local session from a Google server rejection',async()=>{
  let finish!:(value:{idToken:string})=>void
  bridge.choose.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve}))
  const {auth,request}=setup(true)
  await waitFor(()=>expect(bridge.choose).toHaveBeenCalledOnce())
  auth.getSession.mockResolvedValue({data:{session:null}})
  finish({idToken:'google-proof'})
  expect(await screen.findByRole('status')).toHaveTextContent('AUTH-EXCHANGE-SESSION')
  expect(request).toHaveBeenCalledTimes(2)
  expect(auth.setSession).not.toHaveBeenCalled()
})

const security=(googleAccounts:unknown)=>({version:'orbis.customer.security.v1',passwordSet:true,googleAccounts})
function securityFixture(response:unknown){
  const getSession=vi.fn().mockResolvedValue({data:{session:{user,access_token:'original'}}})
  const request=vi.fn().mockResolvedValue(Response.json(response))
  vi.stubGlobal('fetch',request)
  return {client:{auth:{getSession}} as unknown as SupabaseClient,getSession,request}
}
it.each([[[],false],[[{email:'person@example.test'}],true],[[{email:null}],true]] as const)('reads canonical link status without storing provider data: %j',async (accounts,linked)=>{
  const {client,request}=securityFixture(security(accounts))
  expect(await readGoogleLinked(client,user.id,new AbortController().signal)).toBe(linked)
  expect(request).toHaveBeenCalledOnce()
  expect(request).toHaveBeenCalledWith('https://astro-admin.invalid/api/v1/customer/security',expect.objectContaining({method:'GET',headers:{Authorization:'Bearer original'},credentials:'omit',cache:'no-store',redirect:'error'}))
})
it.each([null,{}, {...security([]),passwordSet:'yes'},security(null),security(Array(21).fill({email:null})),security([null]),security(['bad']),security([{}]),security([{email:3}]),security([{email:'x'.repeat(255)}]),security([{email:'bad-email'}])])('fails closed on malformed security status %j',async response=>{
  const {client}=securityFixture(response)
  await expect(readGoogleLinked(client,user.id,new AbortController().signal)).rejects.toThrow()
})
it('does not read status for a different or unavailable identity',async()=>{
  const {client,request,getSession}=securityFixture(security([]))
  const signal=new AbortController().signal
  await expect(readGoogleLinked(null,user.id,signal)).rejects.toThrow()
  await expect(readGoogleLinked(client,'another',signal)).rejects.toThrow()
  getSession.mockResolvedValueOnce({error:new Error('session'),data:{session:null}})
  await expect(readGoogleLinked(client,user.id,signal)).rejects.toThrow()
  expect(request).not.toHaveBeenCalled()
})
it('discards status returned after the user changed or the request was aborted',async()=>{
  const {client,getSession,request}=securityFixture(security([]))
  getSession.mockResolvedValueOnce({data:{session:{user,access_token:'original'}}}).mockResolvedValueOnce({data:{session:null}})
  await expect(readGoogleLinked(client,user.id,new AbortController().signal)).rejects.toThrow()
  expect(request).toHaveBeenCalledOnce()
  request.mockResolvedValueOnce(Response.json(security([])))
  const controller=new AbortController();controller.abort()
  await expect(readGoogleLinked(client,user.id,controller.signal)).rejects.toThrow()
})
it.each(['en','bn','hi'] as const)('shows canonical already-linked status with no redundant link action, %s',async locale=>{
  setLocale(locale)
  const load=vi.fn().mockResolvedValue(true)
  const result=render(<GoogleLinkAccount userId={user.id} load={load}/>)
  expect(await screen.findByText({en:'Google linked',bn:'Google যুক্ত হয়েছে',hi:'Google जुड़ गया'}[locale])).toBeInTheDocument()
  expect(screen.queryByRole('button')).toBeNull()
  result.unmount()
  setLocale('bn')
})
it('refreshes authoritative status again after explicit link, without claiming success prematurely',async()=>{
  setLocale('en')
  bridge.authenticate.mockResolvedValue('done')
  let verify!:(linked:boolean)=>void
  const load=vi.fn().mockResolvedValueOnce(false).mockImplementationOnce(()=>new Promise(resolve=>{verify=resolve}))
  render(<GoogleLinkAccount userId={user.id} load={load}/>)
  fireEvent.click(await screen.findByRole('button',{name:'Link Google to this account'}))
  await screen.findByText('Checking Google link…')
  expect(screen.queryByText('Google linked')).toBeNull()
  await waitFor(()=>expect(load).toHaveBeenCalledTimes(2))
  await act(async()=>verify(true))
  expect(await screen.findByText('Google linked')).toBeInTheDocument()
  expect(load).toHaveBeenCalledTimes(2)
  setLocale('bn')
})
it('offers only status retry when Central status is unavailable',async()=>{
  setLocale('en')
  const load=vi.fn().mockRejectedValueOnce(new Error('private error')).mockResolvedValueOnce(false)
  render(<GoogleLinkAccount userId={user.id} load={load}/>)
  expect(await screen.findByText('Google link status unavailable')).toBeInTheDocument()
  expect(screen.queryByText('private error')).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Check Google link again'}))
  expect(await screen.findByRole('button',{name:'Link Google to this account'})).toBeInTheDocument()
  setLocale('bn')
})
it('ignores a late old-user status and hides the control if not configured',async()=>{
  setLocale('en')
  let finish!:(linked:boolean)=>void
  const load=vi.fn().mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve})).mockResolvedValueOnce(false)
  const {rerender}=render(<GoogleLinkAccount userId={user.id} load={load}/>)
  rerender(<GoogleLinkAccount userId="different-user" load={load}/>)
  await screen.findByRole('button',{name:'Link Google to this account'})
  finish(true)
  await waitFor(()=>expect(screen.queryByText('Google linked')).toBeNull())
  vi.stubEnv('VITE_ORBIS_CUSTOMER_API_URL','')
  rerender(<GoogleLinkAccount userId="different-user" load={load}/>)
  expect(screen.queryByRole('button')).toBeNull()
  setLocale('bn')
})

it('bounds an unavailable link status and ignores a late success',async()=>{
  vi.useFakeTimers()
  setLocale('en')
  let resolve!:(value:boolean)=>void
  const load=vi.fn().mockImplementation(()=>new Promise(done=>{resolve=done}))
  try{
    render(<GoogleLinkAccount userId={user.id} load={load}/>)
    await act(async()=>vi.advanceTimersByTimeAsync(75_000))
    expect(screen.getByText('Google link status unavailable')).toBeInTheDocument()
    await act(async()=>resolve(true))
    expect(screen.queryByText('Google linked')).toBeNull()
  }finally{vi.useRealTimers();setLocale('bn')}
})
it('uses the real status loader and reports locally unavailable auth without guessing',async()=>{
  setLocale('en')
  render(<GoogleLinkAccount userId={user.id}/>)
  expect(await screen.findByText('Google link status unavailable')).toBeInTheDocument()
  setLocale('bn')
})
it('ignores a rejected status from an unmounted account',async()=>{
  let reject!:(error:Error)=>void
  const load=vi.fn().mockImplementation(()=>new Promise((_,fail)=>{reject=fail}))
  const {unmount}=render(<GoogleLinkAccount userId={user.id} load={load}/>)
  unmount()
  await act(async()=>reject(new Error('old request')))
  expect(screen.queryByRole('status')).toBeNull()
})

it('reports Central challenge rate limiting rather than invoking Google picker again',async()=>{
 const {auth,request}=setup(false,'edge-blocked')
 const output=await screen.findByRole('status')
 expect(output).toHaveTextContent('AUTH-SERVICE-BUSY')
 expect(output).not.toHaveTextContent('private edge detail')
 expect(bridge.choose).not.toHaveBeenCalled()
 expect(request).toHaveBeenCalledOnce()
 expect(auth.setSession).not.toHaveBeenCalled()
})
