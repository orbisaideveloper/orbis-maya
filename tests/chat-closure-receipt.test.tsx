import {act,cleanup,renderHook,waitFor} from '@testing-library/react'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {setChatDraft,sendChat,useChat,quiesceAstroChats} from '../src/chat/session'
import {fenceAstroDevice} from '../src/privacy/device-account-fence'
const h=vi.hoisted(()=>({request:vi.fn()}))
vi.mock('../src/ai/gateway',async actual=>({...await actual<typeof import('../src/ai/gateway')>(),createMayaGateway:()=>({configured:true,request:h.request})}))
const mine='12345678-1234-1234-1234-123456789abc',other='12345678-1234-1234-1234-123456789abd'
const id='01234567-1234-4123-8123-123456789abc',reference={responseId:id,capability:'general.chat'} as const
beforeEach(()=>{localStorage.clear();h.request.mockReset()})
afterEach(cleanup)
it('retains authentic report reference and interrupts only fenced account pending requests',async()=>{
 const r=renderHook(()=>({mine:useChat(mine,'conversation'),other:useChat(other,'conversation')}))
 h.request.mockResolvedValueOnce({reply:'response',reference})
 await act(async()=>{setChatDraft(mine,'conversation','question');await sendChat(mine,'conversation','en','self')})
 expect(r.result.current.mine.messages.at(-1)?.reference).toEqual(reference)
 expect(JSON.parse(localStorage.getItem('orbis-maya-chat-v1:'+mine+':conversation')!).messages.at(-1).reference).toEqual(reference)
 let mineResolve!:(value:unknown)=>void,otherResolve!:(value:unknown)=>void
 h.request.mockReturnValueOnce(new Promise(resolve=>{mineResolve=resolve})).mockReturnValueOnce(new Promise(resolve=>{otherResolve=resolve}))
 let requestA!:Promise<unknown>,requestB!:Promise<unknown>
 act(()=>{setChatDraft(mine,'conversation','next');requestA=sendChat(mine,'conversation','en','self')})
 await waitFor(()=>expect(h.request).toHaveBeenCalledTimes(2))
 act(()=>{setChatDraft(other,'conversation','other question');requestB=sendChat(other,'conversation','en','self')})
 await waitFor(()=>expect(h.request).toHaveBeenCalledTimes(3))
 act(()=>{fenceAstroDevice(mine,{id,state:'pending',clearLocalData:false});quiesceAstroChats(mine)})
 expect(h.request.mock.calls[1][1].aborted).toBe(true)
 expect(h.request.mock.calls[2][1].aborted).toBe(false)
 await act(async()=>{mineResolve({reply:'late mine'});otherResolve({reply:'other reply'});await Promise.all([requestA,requestB])})
 expect(r.result.current.mine.messages).toHaveLength(0)
 expect(r.result.current.other.messages.at(-1)?.text).toBe('other reply')
})

it('quiesces a stable session-key snapshot even when mounted subscribers reread storage',()=>{
 const account='01234567-1234-4123-8123-123456789aaa'
 const first=renderHook(()=>useChat(account,'conversation'))
 const second=renderHook(()=>useChat(account,'self'))
 act(()=>{setChatDraft(account,'conversation','conversation fixture');setChatDraft(account,'self','self fixture')})
 act(()=>quiesceAstroChats(account))
 // Quiescing alone is not deletion; a verified fence is required for data removal.
 expect(first.result.current.draft).toBe('conversation fixture')
 expect(second.result.current.draft).toBe('self fixture')
})
