import {renderHook} from '@testing-library/react'
import {centralConfigured} from '../src/auth/central'
import {useAuth} from '../src/auth/store'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAuthStore } from '../src/auth/store'

function setup() {
  let callback: (event: string, session: object | null) => void = () => undefined
  const user = { id: 'user-one', email: 'one@example.com' }
  const api = {
    getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
    onAuthStateChange: vi.fn((cb) => { callback = cb; return { data: { subscription: { unsubscribe } } } }),
    getSession: vi.fn().mockResolvedValue({data:{session:null}}),
    setSession: vi.fn(async tokens=>({data:{session:tokens,user}})),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  }
  const unsubscribe = vi.fn()
  const store = createAuthStore({ auth: api } as unknown as SupabaseClient)
  return { store, api, user, unsubscribe, event: (session: object | null) => callback('SIGNED_IN', session) }
}
const flush = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve() }
afterEach(() => {vi.useRealTimers();vi.unstubAllGlobals();vi.unstubAllEnvs()})

const customer={orbisIdentityId:'11111111-1111-7111-8111-111111111111',displayId:'ORB-U-23456789'}
const receipt={version:'orbis.customer.v1',customer}
function central(){
  vi.stubEnv('VITE_ORBIS_CUSTOMER_API_URL','https://astro-admin.invalid')
  vi.stubEnv('VITE_SUPABASE_URL','https://maya-auth.invalid')
  const accessToken='header.'+btoa(JSON.stringify({sub:'user-one',exp:Math.floor(Date.now()/1000)+3600}))+'.signature'
  const session={accessToken,refreshToken:'fixture',expiresIn:3600}
  const request=vi.fn(async (url:string,options:RequestInit)=>Response.json(url.endsWith('/session') && options.method==='GET'?receipt:{...receipt,session}))
  vi.stubGlobal('fetch',request)
  return {request,session}
}

describe('Authenticated device session', () => {
  it('fails closed without configuration and never invokes account APIs', async () => {
    const store = createAuthStore(null)
    const stop = store.subscribe(vi.fn())
    await store.verify()
    expect(store.getSnapshot().phase).toBe('unconfigured')
    expect(await store.submit('login', '', '', '')).toBe('failed')
    expect(await store.logout()).toBe('failed')
    stop()
  })
  it('verifies restoration, shares one SDK listener and disposes on the last subscriber', async () => {
    const { store, api, user, unsubscribe } = setup()
    const change = vi.fn()
    const stop = store.subscribe(change)
    const second = store.subscribe(vi.fn())
    await flush()
    expect(store.getSnapshot()).toEqual({ phase: 'signed-in', user })
    expect(api.onAuthStateChange).toHaveBeenCalledTimes(1)
    expect(change).toHaveBeenCalled()
    stop(); expect(unsubscribe).not.toHaveBeenCalled()
    second(); expect(unsubscribe).toHaveBeenCalledOnce()
    const restart = store.subscribe(vi.fn()); await flush(); restart()
    expect(api.onAuthStateChange).toHaveBeenCalledTimes(2)
  })
  it.each([
    { name: 'AuthSessionMissingError' }, { name: 'AuthApiError', status: 401 },
    { name: 'AuthApiError', status: 403 },
  ])('rejects missing or invalid sessions: %j', async (error) => {
    const { store, api } = setup()
    api.getUser.mockResolvedValue({ data: { user: null }, error })
    await store.verify(); expect(store.getSnapshot().phase).toBe('signed-out')
  })
  it('treats a successful response without a user as signed out', async () => {
    const { store, api } = setup()
    api.getUser.mockResolvedValue({ data: { user: null }, error: null })
    await store.verify(); expect(store.getSnapshot().phase).toBe('signed-out')
  })
  it('hides identity on service failure and thrown errors', async () => {
    const { store, api } = setup()
    api.getUser.mockResolvedValue({ data: { user: null }, error: { name: 'AuthApiError', status: 503 } })
    await store.verify(); expect(store.getSnapshot()).toEqual({ phase: 'error', user: null })
    api.getUser.mockRejectedValue(new Error('private provider detail'))
    await store.verify(); expect(store.getSnapshot().phase).toBe('error')
  })
  it('does not restore an old user after logout or unmount while verification is pending', async () => {
    const { store, api, event, user } = setup()
    let resolve!: (value: object) => void
    api.getUser.mockReturnValue(new Promise((done) => { resolve = done }))
    const stop = store.subscribe(vi.fn())
    event(null)
    resolve({ data: { user }, error: null }); await flush()
    expect(store.getSnapshot().phase).toBe('signed-out')
    const pending = store.verify(); stop()
    await pending
    expect(store.getSnapshot().phase).toBe('checking')
  })
  it('verifies refreshed tokens outside the synchronous auth callback', async () => {
    vi.useFakeTimers()
    const { store, api, event } = setup()
    const stop = store.subscribe(vi.fn()); await flush()
    event({}); expect(store.getSnapshot().phase).toBe('checking')
    expect(api.getUser).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(0)
    expect(store.getSnapshot().phase).toBe('signed-in')
    event({}); stop(); await vi.advanceTimersByTimeAsync(0)
    expect(api.getUser).toHaveBeenCalledTimes(2)
  })
  it('bounds stalled identity verification', async () => {
    vi.useFakeTimers()
    const { store, api } = setup()
    api.getUser.mockReturnValue(new Promise(() => undefined))
    const request = store.verify()
    await vi.advanceTimersByTimeAsync(30000); await request
    expect(store.getSnapshot().phase).toBe('error')
  })
  it.each(['login','signup'] as const)('verifies Central %s before installing SDK tokens',async mode=>{
    const {store,api}=setup()
    const {request,session}=central()
    expect(await store.submit(mode,'one@example.com','password','Name')).toBe('done')
    expect(request.mock.calls[0][0]).toBe('https://astro-admin.invalid/api/v1/customer/'+mode)
    expect(JSON.parse(String(request.mock.calls[0][1].body))).toEqual({identifier:'one@example.com',password:'password',...(mode==='signup'?{name:'Name'}:{})})
    expect(api.getUser).toHaveBeenCalledWith(session.accessToken)
    expect(api.setSession).toHaveBeenCalledWith({access_token:session.accessToken,refresh_token:session.refreshToken})
    expect(store.getSnapshot().user?.id).toBe('user-one')
  })
  it.each(['missing','expired','conflict','rejected','network','issuer','timeout','subject'])('rejects %s without persisting',async failure=>{
    const {store,api}=setup()
    const {request,session}=central()
    if(failure==='missing')request.mockResolvedValueOnce(Response.json(receipt))
    if(failure==='expired')session.expiresIn=0
    if(failure==='conflict')request.mockResolvedValueOnce(Response.json({...receipt,session})).mockResolvedValueOnce(Response.json({...receipt,customer:{...customer,displayId:'ORB-U-2345678A'}}))
    if(failure==='rejected')request.mockResolvedValueOnce(new Response(null,{status:401}))
    if(failure==='network')request.mockRejectedValueOnce(new Error('offline'))
    if(failure==='issuer')vi.stubEnv('VITE_SUPABASE_URL','https://wrong.invalid')
    if(failure==='timeout')request.mockRejectedValueOnce(new DOMException('Timeout','TimeoutError'))
    if(failure==='subject')api.getUser.mockResolvedValueOnce({data:{user:null}})
    expect(await store.submit('signup','one@example.com','password','Name')).toBe('failed')
    expect(api.setSession).not.toHaveBeenCalled()
    if(failure==='issuer')expect(request).not.toHaveBeenCalled()
  })
  it('clears rejected handoff tokens even if revocation fails, preserving local records',async()=>{
    const {store,api}=setup()
    central()
    localStorage.setItem('orbis-maya-auth-v1','fixture')
    localStorage.setItem('fixture-history','preserved')
    api.getUser.mockResolvedValueOnce({data:{user:{id:'user-one'}}}).mockResolvedValueOnce({data:{user:{id:'other'}}})
    api.signOut.mockRejectedValueOnce(new Error('offline'))
    expect(await store.submit('login','one@example.com','password','')).toBe('failed')
    expect(store.getSnapshot().user).toBeNull()
    expect(localStorage.getItem('orbis-maya-auth-v1')).toBeNull()
    expect(localStorage.getItem('fixture-history')).toBe('preserved')
    localStorage.removeItem('fixture-history')
  })
  it('rejects overlapping attempts and a late response after logout',async()=>{
    const {store,api}=setup()
    const {request,session}=central()
    let release!:()=>void
    request.mockImplementationOnce(()=>new Promise(resolve=>{release=()=>resolve(Response.json({...receipt,session}))}))
    const first=store.submit('login','one@example.com','password','')
    await vi.waitFor(()=>expect(request).toHaveBeenCalled())
    expect(await store.submit('login','two@example.com','password','')).toBe('failed')
    await store.verify(true);expect(api.getUser).not.toHaveBeenCalled()
    await store.logout()
    release()
    expect(await first).toBe('failed')
    expect(api.setSession).not.toHaveBeenCalled()
  })
  it('signs out this device, clears visible identity and reports failures safely', async () => {
    const { store, api } = setup()
    await store.verify()
    expect(await store.logout()).toBe('done')
    expect(api.signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(store.getSnapshot()).toEqual({ phase: 'signed-out', user: null })
    api.signOut.mockResolvedValue({ error: new Error('private') })
    expect(await store.logout()).toBe('failed')
    api.signOut.mockRejectedValue(new Error('private'))
    expect(await store.logout()).toBe('failed')
    expect(store.getSnapshot()).toEqual({ phase: 'error', user: null })
  })
})

it('pins the staging origin to its actual issuer and leaves offline hooks unconfigured',()=>{
  const hook=renderHook(()=>useAuth())
  expect(hook.result.current.phase).toBe('unconfigured')
  hook.unmount()
  vi.stubEnv('VITE_ORBIS_CUSTOMER_API_URL','https://orbis-admin-staging.onrender.com')
  expect(centralConfigured()).toBe(false)
  vi.stubEnv('VITE_SUPABASE_URL','https://aqcwhqdzniruvoqwfsij.supabase.co')
  expect(centralConfigured()).toBe(true)
})
it('keeps a resumed session mounted while verifying',async()=>{
  const {store}=setup()
  await store.verify()
  const check=store.verify(true)
  expect(store.getSnapshot().phase).toBe('signed-in')
  await check
})
it.each(['cancel','different','revoke-error'])('never publishes an unverified SDK handoff on %s',async problem=>{
  const {store,api,event,user}=setup()
  central()
  const stop=store.subscribe(vi.fn())
  await flush()
  event(null)
  api.setSession.mockImplementationOnce(async tokens=>{
    event(tokens)
    expect(store.getSnapshot().user).toBeNull()
    if(problem==='cancel')expect(await store.logout()).toBe('failed')
    return {data:{session:tokens,user:problem==='cancel'?user:{...user,id:'other'}}}
  })
  if(problem==='revoke-error')api.signOut.mockResolvedValueOnce({error:new Error('offline')})
  expect(await store.submit('login',user.email,'fixture','')).toBe('failed')
  expect(api.signOut).toHaveBeenCalledWith({scope:'local'})
  expect(store.getSnapshot()).toEqual({phase:'error',user:null})
  stop()
})

it('uses a seventy-five-second Central request deadline without duplicating the request',async()=>{
  const {store,api}=setup()
  const {request}=central()
  const clock=vi.spyOn(AbortSignal,'timeout')
  const outcome=await store.submit('login','one@example.com','fixture','')
  expect(outcome).toBe('done')
  expect(clock).toHaveBeenCalledWith(75_000)
  expect(request.mock.calls.filter(([url])=>url.endsWith('/login'))).toHaveLength(1)
  expect(api.setSession).toHaveBeenCalledOnce()
  clock.mockRestore()
})
it.each([72_690, 76_000])('enforces the Central deadline for a %i millisecond response',async responseDelay=>{
  vi.useFakeTimers()
  const {store,api}=setup()
  const {request,session}=central()
  const clock=vi.spyOn(AbortSignal,'timeout').mockImplementation(ms=>{
    const controller=new AbortController()
    setTimeout(()=>controller.abort(new DOMException('deadline','TimeoutError')),ms)
    return controller.signal
  })
  try {
    request.mockImplementationOnce((_url,options)=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>resolve(Response.json({...receipt,session})),responseDelay)
      options.signal?.addEventListener('abort',()=>{clearTimeout(timer);reject(options.signal?.reason)},{once:true})
    }))
    const outcome=store.submit('login','one@example.com','fixture','')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(api.setSession).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(45_000)
    if(responseDelay<75_000){
      expect(await outcome).toBe('done')
      expect(api.setSession).toHaveBeenCalledOnce()
    }else{
      expect(await outcome).toBe('failed')
      expect(store.getLastFailure()).toBe('AUTH-TIMEOUT')
      expect(api.setSession).not.toHaveBeenCalled()
    }
    expect(request.mock.calls.filter(([url])=>url.endsWith('/login'))).toHaveLength(1)
  } finally {clock.mockRestore()}
})
it('reports a bounded redacted failure without persisting an unverified session',async()=>{
  const {store,api}=setup()
  const {request}=central()
  request.mockRejectedValueOnce(new DOMException('private network detail','TimeoutError'))
  expect(await store.submit('login','one@example.com','fixture','')).toBe('failed')
  expect(store.getLastFailure()).toBe('AUTH-TIMEOUT')
  expect(request).toHaveBeenCalledOnce()
  expect(api.setSession).not.toHaveBeenCalled()
})

it('fails closed if cancellation arrives between receipt verification and installation',async()=>{
  const {store,api}=setup()
  central()
  const original=AbortSignal.prototype.throwIfAborted
  let checks=0
  const deadline=vi.spyOn(AbortSignal.prototype,'throwIfAborted').mockImplementation(function(this:AbortSignal){
    checks+=1
    if(checks===3)throw new DOMException('late cancellation','AbortError')
    return original.call(this)
  })
  try {
    expect(await store.submit('login','one@example.com','fixture','')).toBe('failed')
    expect(store.getLastFailure()).toBe('AUTH-LOCAL')
    expect(api.setSession).not.toHaveBeenCalled()
  } finally {deadline.mockRestore()}
})
it('keeps an already verified same-account SDK refresh mounted and closes it on verification failure',async()=>{
 vi.useFakeTimers()
 const {store,api,event,user}=setup();const stop=store.subscribe(vi.fn());await flush()
 event({user});expect(store.getSnapshot().phase).toBe('signed-in')
 await vi.advanceTimersByTimeAsync(0);expect(store.getSnapshot().phase).toBe('signed-in')
 api.getUser.mockResolvedValue({data:{user:null},error:{name:'AuthApiError',status:401}})
 event({user});await vi.advanceTimersByTimeAsync(0)
 expect(store.getSnapshot().phase).toBe('signed-out');stop()
})

it.each([429,503,403])('diagnoses password service rejection %i without retry, password exposure or token installation',async status=>{
 const {store,api}=setup()
 const {request}=central()
 request.mockResolvedValueOnce(new Response('<html>private edge details</html>',{status,headers:{'Content-Type':'text/html'}}))
 expect(await store.submit('login','one@example.com','fixture','')).toBe('failed')
 expect(store.getLastFailure()).toBe(status===429?'AUTH-SERVICE-BUSY':'AUTH-SERVICE-UNAVAILABLE')
 expect(request).toHaveBeenCalledOnce()
 expect(api.setSession).not.toHaveBeenCalled()
 expect(api.signOut).not.toHaveBeenCalled()
})
it('allows a slow valid session restore within 30 seconds without reauthentication',async()=>{
 vi.useFakeTimers()
 try{
  const {store,api,user}=setup()
  api.getUser.mockImplementationOnce(()=>new Promise(resolve=>setTimeout(()=>resolve({data:{user},error:null}),18000)))
  const restoring=store.verify()
  await vi.advanceTimersByTimeAsync(10000)
  expect(store.getSnapshot().phase).toBe('checking')
  await vi.advanceTimersByTimeAsync(8000);await restoring
  expect(store.getSnapshot()).toEqual({phase:'signed-in',user})
  expect(api.signOut).not.toHaveBeenCalled()
 }finally{vi.useRealTimers()}
})
it('retains a previously verified session on transient verification failure and requires successful retry before opening',async()=>{
 const {store,api,user}=setup()
 await store.verify();expect(store.getSnapshot().phase).toBe('signed-in')
 api.getUser.mockResolvedValueOnce({data:{user:null},error:{name:'AuthApiError',status:429}})
 await store.verify();expect(store.getSnapshot()).toEqual({phase:'error',user:null})
 expect(api.signOut).not.toHaveBeenCalled()
 await store.verify();expect(store.getSnapshot()).toEqual({phase:'signed-in',user})
})

it('distinguishes a browser connection/CORS failure without retrying the login',async()=>{
 const {store,api}=setup(),{request}=central()
 request.mockRejectedValueOnce(new TypeError('private edge connection detail'))
 expect(await store.submit('login','one@example.com','fixture','')).toBe('failed')
 expect(store.getLastFailure()).toBe('AUTH-CONNECTION')
 expect(request).toHaveBeenCalledOnce()
 expect(api.setSession).not.toHaveBeenCalled()
})
