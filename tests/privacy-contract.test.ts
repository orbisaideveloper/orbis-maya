import {describe,expect,it,vi} from 'vitest'
import {createMayaGateway,parseResponseReference} from '../src/ai/gateway'
import {parseReport,sendReport} from '../src/ai/report'
import {deletionRequest,parseDeletion} from '../src/privacy/deletion-api'
const id='12345678-abcd-4abc-8abc-123456789abc'
const reference={responseId:id,capability:'general.chat'} as const
const legacy={version:'maya.v1',success:true,capability:'general.chat',language:'en',result:{reply:'reply'}}
const mayaInput={version:'maya.v1',capability:'general.chat',language:'en',input:{messages:[{role:'user',content:'hello'}]}} as const
const token=async()=> 'test-token'
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status})
const url='https://astro.example/api/maya/request'
describe('opt-in AI receipt',()=>{
 it('preserves strict legacy shape and no receipt header',async()=>{
  const transport=vi.fn(async()=>response(legacy))
  const gateway=createMayaGateway({url,getToken:token,fetch:transport as typeof fetch})
  expect(await gateway.request({...mayaInput,input:{messages:[...mayaInput.input.messages]}})).toEqual({reply:'reply'})
  expect((transport.mock.calls as unknown as [string,RequestInit][])[0][1].headers).not.toHaveProperty('X-Maya-Receipt')
 })
 it('requires real receipt only when opted in',async()=>{
  const transport=vi.fn(async()=>response({...legacy,responseId:id}))
  const gateway=createMayaGateway({url,getToken:token,fetch:transport as typeof fetch,receipt:true})
  expect(await gateway.request({...mayaInput,input:{messages:[...mayaInput.input.messages]}})).toEqual({reply:'reply',reference})
  expect((transport.mock.calls as unknown as [string,RequestInit][])[0][1].headers).toHaveProperty('X-Maya-Receipt','v1')
 })
 it('fails closed for missing or malformed receipt without replaying inference',async()=>{
  const transport=vi.fn(async()=>response(legacy))
  const gateway=createMayaGateway({url,getToken:token,fetch:transport as typeof fetch,receipt:true})
  await expect(gateway.request({...mayaInput,input:{messages:[...mayaInput.input.messages]}})).rejects.toMatchObject({code:'invalid-response'})
  expect(transport).toHaveBeenCalledTimes(1)
  expect(parseResponseReference({...reference,capability:'foreign'})).toBeNull()
  expect(parseResponseReference({...reference,responseId:'bogus'})).toBeNull()
 })
 it('keeps old strict clients rejecting extra keys',async()=>{
  const gateway=createMayaGateway({url,getToken:token,fetch:(async()=>response({...legacy,responseId:id})) as typeof fetch})
  await expect(gateway.request({...mayaInput,input:{messages:[...mayaInput.input.messages]}})).rejects.toMatchObject({code:'invalid-response'})
 })
})
describe('reporting',()=>{
 const reply={version:'maya.report.v1',success:true,report:{id,state:'queued'}}
 it('sends only response reference and reason',async()=>{
  const transport=vi.fn(async()=>response(reply))
  expect(await sendReport({url,reference,reason:'unsafe',getToken:token,fetch:transport as typeof fetch})).toEqual(reply.report)
  const [endpoint,init]=(transport.mock.calls as unknown as [string,RequestInit][])[0]
  expect(endpoint).toBe('https://astro.example/api/maya/report')
  expect(JSON.parse(String(init.body))).toEqual({version:'maya.report.v1',...reference,reason:'unsafe'})
  expect(init.credentials).toBe('omit')
 })
 it('checks status without a reason and rejects invalid receipt',async()=>{
  const transport=vi.fn(async()=>response(reply))
  await sendReport({url,reference,getToken:token,fetch:transport as typeof fetch})
  expect((transport.mock.calls as unknown as [string,RequestInit][])[0][0]).toBe('https://astro.example/api/maya/report/status')
  expect(()=>parseReport({...reply,report:{id,state:'fake'}})).toThrow()
 })
 it('requires explicit consent parameter and valid excerpt before sending',async()=>{
  const transport=vi.fn(async()=>response(reply))
  await sendReport({url,reference,reason:'unsafe',consentedExcerpt:' selected reply ',getToken:token,fetch:transport as typeof fetch})
  expect(JSON.parse(String((transport.mock.calls as unknown as [string,RequestInit][])[0][1].body))).toEqual({version:'maya.report.v1',...reference,reason:'unsafe',excerpt:'selected reply',consent:true})
  await expect(sendReport({url,reference,reason:'unsafe',consentedExcerpt:'x'.repeat(501),getToken:token,fetch:transport as typeof fetch})).rejects.toThrow('REPORT_INVALID')
  expect(transport).toHaveBeenCalledTimes(1)
 })
 it('does not report without authorization',async()=>{
  const transport=vi.fn()
  await expect(sendReport({url,reference,getToken:async()=>null,fetch:transport as typeof fetch})).rejects.toThrow('REPORT_AUTH_REQUIRED')
  expect(transport).not.toHaveBeenCalled()
 })
})
describe('Astro deletion scope',()=>{
 const reply={version:'orbis.maya.deletion.v1',scope:'orbis-maya',request:{id,state:'pending',clearLocalData:false}}
 it('checks status, submits explicit scope and stable id',async()=>{
  const transport=vi.fn(async()=>response(reply,202))
  await expect(deletionRequest({origin:'https://admin.example',requestId:id,getToken:token,fetch:transport as typeof fetch})).resolves.toEqual(reply.request)
  const [endpoint,init]=(transport.mock.calls as unknown as [string,RequestInit][])[0]
  expect(endpoint).toBe('https://admin.example/api/v1/customer/maya/privacy/deletion-requests')
  expect(JSON.parse(String(init.body))).toEqual({version:'orbis.maya.deletion.v1',scope:'orbis-maya',confirm:true,requestId:id})
 })
 it('rejects cross-product scope and unverified completion',()=>{
  expect(()=>parseDeletion({...reply,scope:'orbis-khata'})).toThrow()
  expect(()=>parseDeletion({...reply,request:{...reply.request,clearLocalData:true}})).toThrow()
  expect(()=>parseDeletion({...reply,request:{id,state:'completed',clearLocalData:false}})).toThrow()
  expect(parseDeletion({...reply,request:null})).toBeNull()
 })
 it('preserves data when reauthentication required',async()=>{
  await expect(deletionRequest({origin:'https://admin.example',requestId:id,getToken:token,fetch:(async()=>response({error:'MAYA_REAUTH_REQUIRED'},401)) as typeof fetch})).rejects.toThrow('MAYA_REAUTH_REQUIRED')
 })
})
