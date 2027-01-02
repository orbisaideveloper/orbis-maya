import {expect,it,vi,beforeEach,afterEach} from 'vitest'
import {render,fireEvent,screen,waitFor,cleanup} from '@testing-library/react'
import type {SupabaseClient} from '@supabase/supabase-js'
import {sessionStorageAdapter as storage, connectAndroid,customerOrigin,redirectFor,savedSessionLocked} from '../src/android'
import {createAuthClient} from '../src/auth/client'
import {createAuthStore} from '../src/auth/store'
import {createClient} from '@supabase/supabase-js'
import {setLocale} from '../src/i18n'
import ChatTools from '../src/chat/ChatTools'
import Safety from '../src/Safety'

const api=vi.hoisted(()=>{
 const listeners:Record<string,(event:unknown)=>Promise<void>>={}
 return {listeners,addListener:(name:string,fn:typeof listeners[string])=>{listeners[name]=fn},
 access:vi.fn(),share:vi.fn(),minimizeApp:vi.fn(),getStatus:vi.fn(),getLaunchUrl:vi.fn()}
})
vi.mock('@capacitor/core',()=>({Capacitor:{getPlatform:()=> 'android'}, registerPlugin:()=>api}))
vi.mock('@capacitor/app',()=>({App:api}))
vi.mock('@capacitor/share',()=>({Share:api}))
vi.mock('@capacitor/network',()=>({Network:api}))
vi.mock('@supabase/supabase-js',()=>({createClient:vi.fn()}))
vi.mock('../src/chat/session',()=>({useChat:()=>({messages:[{role:'user',text:'fixture'}],busy:false})}))
const code='12345678-1234-1234-1234-123456789012'
const link='https://links.example.test/auth/astro?code='+code
const auth={getSession:vi.fn(),exchangeCodeForSession:vi.fn()}
const client={auth} as unknown as SupabaseClient
beforeEach(()=>{
 vi.stubEnv('VITE_ASTRO_LINK_HOST','links.example.test')
 api.getStatus.mockResolvedValue({connected:true})
 api.getLaunchUrl.mockReset().mockResolvedValue(undefined)
 auth.getSession.mockResolvedValue({data:{session:null}})
})
afterEach(()=>{cleanup();document.body.replaceChildren();vi.restoreAllMocks();vi.clearAllMocks();vi.unstubAllEnvs()})

it('binds Android auth to the vault and never falls back on storage failure',async()=>{
 createAuthClient('https://auth.example.test','sb_publishable_fixture')
 expect(createClient).toHaveBeenCalledWith(expect.anything(),expect.anything(),expect.objectContaining({auth:expect.objectContaining({storage,detectSessionInUrl:false})}))
 api.access.mockResolvedValueOnce({value:'test'}).mockResolvedValueOnce({})
 expect(await storage.getItem('k')).toBe('test')
 expect(await storage.getItem('k')).toBeNull()
 await storage.setItem('k','v')
 await storage.removeItem('k')
 expect(api.access).toHaveBeenLastCalledWith({key:'k',op:'remove'})
 api.access.mockRejectedValueOnce(new Error('locked'))
 await expect(storage.getItem('k')).rejects.toThrow('locked')
})
it('rejects implicit staging and missing callback configuration',()=>{
 expect(()=>customerOrigin('')).toThrow()
 expect(customerOrigin('https://customer.example.test/')).toBe('https://customer.example.test')
 expect(redirectFor('account')).toBe('https://links.example.test/auth/astro')
 vi.stubEnv('VITE_ASTRO_LINK_HOST','bad/path')
 expect(()=>redirectFor('account')).toThrow()
})
it('rejects spoofing, duplicate parameters, session switching and failed exchanges',async()=>{
 await connectAndroid(client,vi.fn())
 const open=api.listeners.appUrlOpen
 for(const url of [link+'&code=other',link+'#token',link.replace('https','http'),link.replace('links','evil'),link.replace('/astro','/other')]) await open({url})
 auth.getSession.mockResolvedValueOnce({data:{session:{}}}).mockResolvedValueOnce({error:{}})
 await open({url:link});await open({url:link})
 expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()
 auth.exchangeCodeForSession.mockResolvedValueOnce({error:new Error()})
 await open({url:link})
 expect(location.hash).toBe('#/account')
 expect(document.body.textContent).toContain('failed')
})
it('routes verified recovery and ignores concurrent returns',async()=>{
 auth.exchangeCodeForSession.mockResolvedValueOnce({data:{redirectType:'recovery'}}).mockResolvedValueOnce({data:{redirectType:null}}).mockResolvedValueOnce({data:{}})
 await connectAndroid(client,vi.fn())
 const open=api.listeners.appUrlOpen
 await Promise.all([open({url:link}),open({url:link})])
 expect(auth.exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith(code)
 expect(location.hash).toBe('#/reset-password')
 await open({url:link});await open({url:link})
 expect(location.hash).toBe('#/account')
})
it('accepts cold launch recovery and ignores a duplicate new intent',async()=>{
 api.getLaunchUrl.mockResolvedValue({url:link})
 auth.exchangeCodeForSession.mockResolvedValue({data:{redirectType:'recovery'}})
 await connectAndroid(client,vi.fn())
 expect(auth.exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith(code)
 expect(location.hash).toBe('#/reset-password')
 await api.listeners.appUrlOpen({url:link})
 expect(auth.exchangeCodeForSession).toHaveBeenCalledTimes(1)
 expect(location.hash).toBe('#/reset-password')
})
it('reconciles a new intent arriving before the cold launch lookup resolves',async()=>{
 api.getLaunchUrl.mockImplementation(async()=>{
   await api.listeners.appUrlOpen({url:link})
   return {url:link}
 })
 auth.exchangeCodeForSession.mockResolvedValue({data:{redirectType:'recovery'}})
 await connectAndroid(client,vi.fn())
 expect(auth.exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith(code)
 expect(location.hash).toBe('#/reset-password')
})
it('handles foreground, network loss, and back without a configured account',async()=>{
 const verify=vi.fn()
 await connectAndroid(null,verify)
 const events=api.listeners
 await events.appUrlOpen({url:link})
 await events.appStateChange({isActive:false});await events.appStateChange({isActive:true})
 expect(verify).toHaveBeenCalledOnce()
 await events.networkStatusChange({connected:false})
 expect(document.body.textContent).toContain('Offline')
 const back=vi.spyOn(history,'back').mockImplementation(()=>{})
 const dialog=document.createElement('dialog');dialog.open=true;document.body.append(dialog)
 dialog.close=vi.fn()
 await events.backButton({canGoBack:true});expect(dialog.close).toHaveBeenCalledOnce()
 dialog.remove();await events.backButton({canGoBack:true});expect(back).toHaveBeenCalledOnce()
 location.hash='/account';await events.backButton({canGoBack:false});expect(location.hash).toBe('#/')
 await events.backButton({canGoBack:false});location.hash='';await events.backButton({canGoBack:false})
 expect(api.minimizeApp).toHaveBeenCalledTimes(2)
})
it('shares only on a user action and never claims submission',async()=>{
 setLocale('en')
 render(<><ChatTools userId="fixture"/><Safety/><Safety report/></>)
 expect(screen.getByText(/No report has been sent/)).toBeInTheDocument()
 expect(screen.getByText(/Account deletion is unavailable/)).toBeInTheDocument()
 expect(api.share).not.toHaveBeenCalled()
 fireEvent.click(screen.getByLabelText('Chat options'))
 fireEvent.click(screen.getByText('Share'))
 await waitFor(()=>expect(api.share).toHaveBeenCalledOnce())
})

it('keeps the composer mounted on picker return and fails closed on expiry',async()=>{
 const {createAuthStore}=await import('../src/auth/store')
 const getUser=vi.fn().mockResolvedValueOnce({data:{user:{id:'one'}}}).mockResolvedValueOnce({error:{status:401}})
 const store=createAuthStore({auth:{getUser}} as unknown as SupabaseClient)
 await store.verify()
 const resumed=store.verify(true)
 expect(store.getSnapshot().phase).toBe('signed-in')
 await resumed
 expect(store.getSnapshot()).toEqual({phase:'signed-out',user:null})
})

it('evicts only native auth records on revocation failure without reporting success',async()=>{
 const {createAuthStore}=await import('../src/auth/store')
 const signOut=vi.fn().mockRejectedValue(new Error('offline'))
 api.access.mockRejectedValueOnce(new Error('locked'))
 const store=createAuthStore({auth:{signOut}} as unknown as SupabaseClient)
 expect(await store.logout()).toBe('failed')
 expect(store.getSnapshot()).toEqual({phase:'error',user:null})
 expect(api.access.mock.calls.map(([arg])=>arg.key)).toEqual(['orbis-maya-auth-v1','orbis-maya-auth-v1-user','orbis-maya-auth-v1-code-verifier'])
})

it('distinguishes locked ciphertext from missing credentials and retries only after device unlock',async()=>{
 const key='orbis-maya-auth-v1'
 api.access.mockResolvedValueOnce({locked:true})
 await expect(storage.getItem(key)).rejects.toThrow('SESSION_DEVICE_LOCKED')
 expect(savedSessionLocked()).toBe(true)
 const user={id:'owner'}
 let callback: (event:string,session:object|null)=>void=()=>{}
 const auth={
  getUser:vi.fn().mockResolvedValue({data:{user:null},error:{name:'AuthSessionMissingError'}}),
  onAuthStateChange:vi.fn(cb=>{callback=cb;return {data:{subscription:{unsubscribe:vi.fn()}}}}),
  signOut:vi.fn(),
 }
 const store=createAuthStore({auth} as unknown as SupabaseClient)
 const unsubscribe=store.subscribe(vi.fn())
 callback('INITIAL_SESSION',null)
 expect(store.getSnapshot()).toEqual({phase:'error',user:null})
 await store.verify()
 expect(store.getSnapshot()).toEqual({phase:'error',user:null})
 expect(auth.signOut).not.toHaveBeenCalled()
 expect(api.access).not.toHaveBeenCalledWith({op:'remove',key})
 api.access.mockResolvedValueOnce({value:'encrypted-bridge-fixture'})
 expect(await storage.getItem(key)).toBe('encrypted-bridge-fixture')
 expect(savedSessionLocked()).toBe(false)
 auth.getUser.mockResolvedValue({data:{user},error:null})
 await store.verify()
 expect(store.getSnapshot()).toEqual({phase:'signed-in',user})
 unsubscribe()
 api.access.mockResolvedValueOnce({locked:true})
 await expect(storage.getItem(key)).rejects.toThrow('SESSION_DEVICE_LOCKED')
 api.access.mockResolvedValueOnce({})
 await storage.removeItem(key)
 expect(savedSessionLocked()).toBe(false)
 api.access.mockResolvedValueOnce({locked:true})
 await expect(storage.getItem(key)).rejects.toThrow('SESSION_DEVICE_LOCKED')
 api.access.mockResolvedValueOnce({})
 await storage.setItem(key,'fixture')
 expect(savedSessionLocked()).toBe(false)
})
