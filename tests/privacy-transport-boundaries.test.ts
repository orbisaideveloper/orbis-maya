import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {sendReport,reportForUser,parseReport} from '../src/ai/report'
import {deletionForUser,deletionRequest,parseDeletion} from '../src/privacy/deletion-api'
const h=vi.hoisted(()=>({authClient:null as null|{auth:{getSession:ReturnType<typeof vi.fn>}},getSession:vi.fn()}))
vi.mock('../src/auth/client',()=>({get authClient(){return h.authClient}}))
const id='12345678-abcd-4abc-8abc-123456789abc',reference={responseId:id,capability:'general.chat'} as const
const session={data:{session:{user:{id:'mine'},access_token:'token'}},error:null}
const reply={version:'maya.report.v1',success:true,report:{id,state:'queued'}}
const deletion={version:'orbis.maya.deletion.v1',scope:'orbis-maya',request:{id,state:'completed',clearLocalData:true}}
const transport=vi.fn<typeof fetch>()
const make=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status})
beforeEach(()=>{vi.stubEnv('VITE_MAYA_RESPONSE_REPORTS','enabled');vi.stubEnv('VITE_MAYA_DELETION','enabled');vi.stubEnv('VITE_MAYA_GATEWAY_URL','https://astro.example/api/maya/request');vi.stubEnv('VITE_ORBIS_CUSTOMER_API_URL','https://admin.example');h.getSession.mockReset().mockResolvedValue(session);h.authClient={auth:{getSession:h.getSession}};transport.mockReset();vi.stubGlobal('fetch',transport)})
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals()})
it('report disabled, no session, denied session, then bound response',async()=>{
 vi.stubEnv('VITE_MAYA_RESPONSE_REPORTS','')
 await expect(reportForUser('mine',reference,'unsafe')).rejects.toThrow('REPORT_UNAVAILABLE')
 vi.stubEnv('VITE_MAYA_RESPONSE_REPORTS','enabled');h.authClient=null
 await expect(reportForUser('mine',reference,'unsafe')).rejects.toThrow('REPORT_UNAVAILABLE')
 h.authClient={auth:{getSession:h.getSession}}
 await expect(reportForUser('foreign',reference,'unsafe')).rejects.toThrow('REPORT_AUTH_REQUIRED')
 h.getSession.mockResolvedValueOnce({data:{session:null},error:new Error('auth')})
 await expect(reportForUser('mine',reference,'unsafe')).rejects.toThrow('REPORT_AUTH_REQUIRED')
 transport.mockResolvedValueOnce(make(reply))
 await expect(reportForUser('mine',reference,'unsafe')).resolves.toEqual(reply.report)
 transport.mockResolvedValueOnce(make(reply));h.getSession.mockResolvedValueOnce(session).mockResolvedValueOnce({data:{session:null},error:null})
 await expect(reportForUser('mine',reference)).rejects.toThrow('REPORT_AUTH_REQUIRED')
})
it('validates report envelope, URL and exact body, rejects HTTP/oversize failures',async()=>{
 const opts={url:'https://astro.example/api/maya/request',reference,getToken:async()=> 'token',fetch:transport}
 for(const value of [null,[],{version:'wrong'},{...reply,success:false},{...reply,report:null},{...reply,report:[]},{...reply,report:{...reply.report,id:'bad'}},{...reply,report:{...reply.report,x:true}}])expect(()=>parseReport(value)).toThrow()
 for(const url of [undefined,'http://astro.example/api/maya/request','https://astro.example/other','https://u:p@astro.example/api/maya/request','https://astro.example/api/maya/request?q=1','https://astro.example/api/maya/request#bad'])await expect(sendReport({...opts,url})).rejects.toThrow()
 await expect(sendReport({...opts,reference:{...reference,responseId:'bad'}})).rejects.toThrow('REPORT_INVALID')
 await expect(sendReport({...opts,consentedExcerpt:'test'})).rejects.toThrow('REPORT_INVALID')
 await expect(sendReport({...opts,reason:'unsafe',consentedExcerpt:'\t'})).rejects.toThrow('REPORT_INVALID')
 await expect(sendReport({...opts,reason:'unsafe',consentedExcerpt:'yes\nno'})).rejects.toThrow('REPORT_INVALID')
 transport.mockResolvedValueOnce(make({},404));await expect(sendReport(opts)).rejects.toThrow('REPORT_UNAVAILABLE')
 transport.mockResolvedValueOnce(make('x'.repeat(8193)));await expect(sendReport(opts)).rejects.toThrow('REPORT_INVALID')
})
it('deletion fails closed on disabled auth and account switching',async()=>{
 vi.stubEnv('VITE_MAYA_DELETION','');await expect(deletionForUser('mine')).rejects.toThrow('DELETION_UNAVAILABLE')
 vi.stubEnv('VITE_MAYA_DELETION','enabled');h.authClient=null;await expect(deletionForUser('mine')).rejects.toThrow('DELETION_UNAVAILABLE')
 h.authClient={auth:{getSession:h.getSession}}
 await expect(deletionForUser('wrong')).rejects.toThrow('DELETION_AUTH_REQUIRED')
 transport.mockResolvedValueOnce(make(deletion));await expect(deletionForUser('mine')).resolves.toEqual(deletion.request)
 transport.mockResolvedValueOnce(make(deletion));h.getSession.mockResolvedValueOnce(session).mockResolvedValueOnce({data:{session:null},error:null});await expect(deletionForUser('mine')).rejects.toThrow('DELETION_AUTH_REQUIRED')
})
it('deletion validates strict envelope and exact receipt state and method',async()=>{
 const opts={origin:'https://admin.example',getToken:async()=> 'token',fetch:transport}
 for(const value of [null,[],{}, {...deletion,request:[]},{...deletion,request:'x'},{...deletion,request:{...deletion.request,id:'bad'}},{...deletion,request:{...deletion.request,state:'unknown'}},{...deletion,request:{...deletion.request,x:true}}])expect(()=>parseDeletion(value)).toThrow()
 await expect(deletionRequest({...opts,origin:undefined})).rejects.toThrow('DELETION_UNAVAILABLE')
 await expect(deletionRequest({...opts,requestId:'invalid'})).rejects.toThrow('DELETION_INVALID')
 await expect(deletionRequest({...opts,getToken:async()=>null})).rejects.toThrow('DELETION_AUTH_REQUIRED')
 transport.mockResolvedValueOnce(make('x'.repeat(8193)));await expect(deletionRequest(opts)).rejects.toThrow('DELETION_INVALID')
 transport.mockResolvedValueOnce(make({},503));await expect(deletionRequest(opts)).rejects.toThrow('DELETION_UNAVAILABLE')
 transport.mockResolvedValueOnce(make({error:'login'},401));await expect(deletionRequest(opts)).rejects.toThrow('DELETION_UNAVAILABLE')
 transport.mockResolvedValueOnce(new Response('bad json',{status:401}));await expect(deletionRequest(opts)).rejects.toThrow('DELETION_UNAVAILABLE')
 transport.mockResolvedValueOnce(make({...deletion,request:null}));await expect(deletionRequest({...opts,requestId:id})).rejects.toThrow('DELETION_INVALID')
 transport.mockResolvedValueOnce(make(deletion,202));await expect(deletionRequest({...opts,requestId:id})).rejects.toThrow('DELETION_INVALID')
 transport.mockResolvedValueOnce(make({...deletion,request:{id,state:'pending',clearLocalData:false}},200));await expect(deletionRequest({...opts,requestId:id})).rejects.toThrow('DELETION_INVALID')
 transport.mockResolvedValueOnce(make(deletion));await expect(deletionRequest({...opts,requestId:id})).resolves.toEqual(deletion.request)
})
