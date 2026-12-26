import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {IDBFactory} from 'fake-indexeddb'
import {createDreamService} from '../src/dream/service'
import {readDreamRecord} from '../src/dream/record'
import {createMayaGateway} from '../src/ai/gateway'
const h=vi.hoisted(()=>({session:vi.fn()}))
vi.mock('../src/auth/client',()=>({authClient:{auth:{getSession:h.session}}}))
const receipt='01234567-1234-4123-8123-123456789abc',reference={responseId:receipt,capability:'dream.analysis'} as const
const input={dream:'My dream',title:'Dream',context:'',emotion:''}
const result={symbols:['water'],themes:['change'],emotions:['calm'],interpretation:'A possible reflection',reflectionQuestions:['What did you feel?']}
const record={version:'dream.v1',language:'en',input,result}
const transport=vi.fn<typeof fetch>()
beforeEach(()=>{vi.stubGlobal('indexedDB',new IDBFactory());vi.stubGlobal('fetch',transport);vi.stubEnv('VITE_MAYA_RESPONSE_REPORTS','enabled');vi.stubEnv('VITE_MAYA_GATEWAY_URL','https://astro.example/api/maya/request');h.session.mockResolvedValue({data:{session:{user:{id:'alice'},access_token:'test-token'}},error:null});transport.mockReset()})
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs()})
it('persists only validated dream response reference alongside unchanged legacy result',async()=>{
 transport.mockResolvedValueOnce(new Response(JSON.stringify({version:'maya.v1',success:true,capability:'dream.analysis',language:'en',result,responseId:receipt})))
 const service=createDreamService('alice')
 const out=await service.analyze(input,'en',new AbortController().signal)
 expect(out).toEqual({...record,reference})
 expect(readDreamRecord(JSON.stringify(out))).toEqual(out)
 await service.save(out)
 expect(readDreamRecord(JSON.stringify(record))).toEqual(record)
 expect(readDreamRecord(JSON.stringify({...record,reference:{...reference,capability:'general.chat'}}))).toBeNull()
 expect(readDreamRecord(JSON.stringify({...record,reference:null}))).toBeNull()
})
it('rejects non-object generation response under opt-in without extra inference',async()=>{
 transport.mockResolvedValueOnce(new Response('null'))
 const gateway=createMayaGateway({url:'https://astro.example/api/maya/request',getToken:async()=> 'token',receipt:true,fetch:transport})
 await expect(gateway.request({version:'maya.v1',language:'en',capability:'dream.analysis',input:{dream:'test'}})).rejects.toMatchObject({code:'invalid-response'})
 expect(transport).toHaveBeenCalledOnce()
})
