import {act,cleanup,renderHook,waitFor} from '@testing-library/react'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {associateAstro,ensureAstroAssociation} from '../src/auth/astro-association'
import {useAstroAssociation} from '../src/auth/use-astro-association'
const h=vi.hoisted(()=>({session:vi.fn(),bootstrap:vi.fn(),client:true}))
vi.mock('../src/auth/client',()=>({get authClient(){return h.client?{auth:{getSession:h.session}}:null}}))
vi.mock('../src/auth/orbis-identity',()=>({loadOrbisIdentity:h.bootstrap}))
const session={data:{session:{user:{id:'user'},access_token:'token'}},error:null}
const receipt={version:'orbis.maya.association.v1',scope:'orbis-maya',state:'associated'}
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status})
const transport=vi.fn<typeof fetch>()
beforeEach(()=>{h.client=true;h.bootstrap.mockReset().mockResolvedValue('ORB-U-ABCDEFGH');h.session.mockReset().mockResolvedValue(session);transport.mockReset();vi.stubGlobal('fetch',transport);vi.stubEnv('VITE_MAYA_DELETION','enabled');vi.stubEnv('VITE_ORBIS_CUSTOMER_API_URL','https://admin.example')})
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs();vi.useRealTimers()})
it('uses existing Central bootstrap and exact authenticated Astro association, no capability grant',async()=>{
 transport.mockResolvedValueOnce(response(receipt))
 await expect(ensureAstroAssociation('user',new AbortController().signal)).resolves.toBe('associated')
 expect(h.bootstrap.mock.calls[0][0]).toBe('user')
 expect(transport.mock.calls[0][0]).toBe('https://admin.example/api/v1/customer/maya/association')
 expect(JSON.parse(String(transport.mock.calls[0][1]?.body))).toEqual({version:receipt.version,scope:receipt.scope})
 expect(transport.mock.calls[0][1]?.headers).toMatchObject({Authorization:'Bearer token'})
})
it('rejects unavailable origin, abort, missing token, invalid and oversized response; recognizes exact closed response',async()=>{
 const o={origin:'https://admin.example',getToken:async()=> 'token',signal:new AbortController().signal,fetch:transport}
 await expect(associateAstro({...o,origin:undefined})).rejects.toThrow('UNAVAILABLE')
 const abort=new AbortController();abort.abort();await expect(associateAstro({...o,signal:abort.signal})).rejects.toThrow('CANCELLED')
 await expect(associateAstro({...o,getToken:async()=>null})).rejects.toThrow('AUTH_REQUIRED')
 for(const value of ['x'.repeat(8193),null,[],{...receipt,state:'false'},{...receipt,grant:true},{...receipt,version:'bad'},{...receipt,scope:'orbis-khata'}]){
  transport.mockResolvedValueOnce(response(value));await expect(associateAstro(o)).rejects.toThrow('INVALID')
 }
 transport.mockResolvedValueOnce(response(receipt,503));await expect(associateAstro(o)).rejects.toThrow('INVALID')
 transport.mockResolvedValueOnce(response({error:'MAYA_CLOSED'},409));await expect(associateAstro(o)).resolves.toBe('closed')
})
it('does not associate in default-off build, missing or changed session',async()=>{
 vi.stubEnv('VITE_MAYA_DELETION','')
 await expect(ensureAstroAssociation('user',new AbortController().signal)).rejects.toThrow('UNAVAILABLE')
 vi.stubEnv('VITE_MAYA_DELETION','enabled');h.client=false
 await expect(ensureAstroAssociation('user',new AbortController().signal)).rejects.toThrow('UNAVAILABLE')
 h.client=true;h.session.mockResolvedValueOnce({data:{session:null},error:new Error('auth')})
 await expect(ensureAstroAssociation('user',new AbortController().signal)).rejects.toThrow('AUTH_REQUIRED')
 transport.mockResolvedValueOnce(response(receipt));h.session.mockResolvedValueOnce(session).mockResolvedValueOnce({data:{session:null},error:null})
 await expect(ensureAstroAssociation('user',new AbortController().signal)).rejects.toThrow('AUTH_REQUIRED')
})
it('skips deletion-only route and then associates on explicit normal use',async()=>{
 transport.mockResolvedValueOnce(response(receipt))
 const view=renderHook(({skip})=>useAstroAssociation('user',skip),{initialProps:{skip:true}})
 expect(view.result.current.value).toBe('associated')
 expect(h.bootstrap).not.toHaveBeenCalled()
 view.rerender({skip:false})
 await waitFor(()=>expect(view.result.current.value).toBe('associated'))
 expect(h.bootstrap).toHaveBeenCalledOnce()
})
it('fails closed and retries, supports closed response without re-enrollment',async()=>{
 h.bootstrap.mockRejectedValueOnce(new Error('network'))
 transport.mockResolvedValueOnce(response({error:'MAYA_CLOSED'},409))
 const view=renderHook(()=>useAstroAssociation('user',false))
 await waitFor(()=>expect(view.result.current.value).toBe('error'))
 act(()=>view.result.current.retry())
 await waitFor(()=>expect(view.result.current.value).toBe('closed'))
})
it('times out and discards late association when user leaves',async()=>{
 vi.useFakeTimers()
 let resolve!:(v:unknown)=>void
 h.bootstrap.mockReturnValue(new Promise(done=>{resolve=done}))
 const r=renderHook(()=>useAstroAssociation('user',false))
 expect(r.result.current.value).toBe('checking')
 await act(async()=>vi.advanceTimersByTimeAsync(25000))
 expect(r.result.current.value).toBe('checking')
 await act(async()=>vi.advanceTimersByTimeAsync(50001))
 expect(r.result.current.value).toBe('error')
 r.unmount()
 await act(async()=>resolve('late'))
 expect(transport).not.toHaveBeenCalled()
})

it('discards late successful association receipt even if final token lookup resolves after cancellation',async()=>{
 let resolve!:(v:typeof session)=>void
 h.session.mockResolvedValueOnce(session).mockReturnValueOnce(new Promise(done=>{resolve=done}))
 transport.mockResolvedValueOnce(response(receipt))
 const view=renderHook(({skip})=>useAstroAssociation('user',skip),{initialProps:{skip:false}})
 await waitFor(()=>expect(h.session).toHaveBeenCalledTimes(2))
 view.rerender({skip:true})
 await act(async()=>resolve(session))
 expect(view.result.current.value).toBe('associated')
 expect(transport).toHaveBeenCalledTimes(1)
})
