import { IDBFactory } from 'fake-indexeddb'
import {beforeEach,expect,it,vi} from 'vitest'
import {cleanupNativeAstro,nativeCleanupAvailable,removeAstroDatabase} from '../src/privacy/native-device-cleanup'
import {fenceAstroDevice} from '../src/privacy/device-account-fence'
const h=vi.hoisted(()=>({android:true,session:vi.fn(),status:vi.fn(),stop:vi.fn(),client:true}))
vi.mock('../src/android',()=>({get android(){return h.android}}))
vi.mock('../src/auth/client',()=>({get authClient(){return h.client?{auth:{getSession:h.session}}:null}}))
vi.mock('../src/privacy/deletion-api',()=>({deletionForUser:h.status}))
vi.mock('../src/chat/session',()=>({quiesceAstroChats:h.stop}))
const user='12345678-1234-1234-1234-123456789abc',other='12345678-1234-1234-1234-123456789abd',id='01234567-1234-4123-8123-123456789abc'
const completed={id,state:'completed',clearLocalData:true} as const
const mine='orbis-maya-chat-v1:'+user+':self',foreign='orbis-maya-chat-v1:'+other+':self'
function createDb(factory:IDBFactory,name:string){return new Promise<void>((resolve,reject)=>{const q=factory.open(name,1);q.onupgradeneeded=()=>q.result.createObjectStore('entry');q.onsuccess=()=>{q.result.close();resolve()};q.onerror=()=>reject(q.error)})}
beforeEach(()=>{h.android=true;h.client=true;h.session.mockReset().mockResolvedValue({data:{session:{user:{id:user}}},error:null});h.status.mockReset().mockResolvedValue(completed);h.stop.mockReset();localStorage.clear();localStorage.setItem(mine,'data');localStorage.setItem(foreign,'other')})
it('completes against real isolated IndexedDB only after same-user server receipt and durable fence',async()=>{
 const factory=new IDBFactory();vi.stubGlobal('indexedDB',factory)
 try{
  fenceAstroDevice(user,completed)
  for(const name of ['orbis-maya-history-'+user,'orbis-maya-dream-draft-'+user,'orbis-maya-history-'+other,'khata'])await createDb(factory,name)
  expect(nativeCleanupAvailable()).toBe(true)
  await expect(cleanupNativeAstro(user,id,new AbortController().signal)).resolves.toEqual({receiptId:id,cleared:true})
  expect(h.stop).toHaveBeenCalledWith(user)
  expect((await factory.databases()).map(x=>x.name).sort()).toEqual(['khata','orbis-maya-history-'+other].sort())
  expect(localStorage.getItem(mine)).toBeNull()
  expect(localStorage.getItem(foreign)).toBe('other')
 }finally{vi.unstubAllGlobals()}
})
it('refuses web, missing auth, abort, and unquiesced account',async()=>{
 h.android=false;expect(nativeCleanupAvailable()).toBe(false)
 await expect(cleanupNativeAstro(user,id,new AbortController().signal)).rejects.toThrow('UNAVAILABLE')
 h.android=true;h.client=false;await expect(cleanupNativeAstro(user,id,new AbortController().signal)).rejects.toThrow('UNAVAILABLE')
 h.client=true;const abort=new AbortController();abort.abort();await expect(cleanupNativeAstro(user,id,abort.signal)).rejects.toThrow('UNAVAILABLE')
 await expect(cleanupNativeAstro(user,id,new AbortController().signal)).rejects.toThrow('NOT_QUIESCED')
 expect(localStorage.getItem(mine)).toBe('data')
})
it('does not claim success when opening database blocks removal',async()=>{
 const factory=new IDBFactory()
 const connection=await new Promise<IDBDatabase>(resolve=>{const q=factory.open('blocked',1);q.onsuccess=()=>resolve(q.result)})
 try{await expect(removeAstroDatabase('blocked',factory)).rejects.toThrow('BLOCKED')}finally{connection.close()}
})
it('refuses auth loss, abort after status and times out a nonresponding database request',async()=>{
 h.session.mockResolvedValueOnce({data:{session:null},error:new Error('auth')})
 await expect(cleanupNativeAstro(user,id,new AbortController().signal)).rejects.toThrow('SUBJECT_CHANGED')
 h.session.mockResolvedValueOnce({data:{session:null},error:null})
 await expect(cleanupNativeAstro(user,id,new AbortController().signal)).rejects.toThrow('SUBJECT_CHANGED')
 const controller=new AbortController()
 h.status.mockImplementationOnce(async()=>{controller.abort();return completed})
 await expect(cleanupNativeAstro(user,id,controller.signal)).rejects.toThrow('NOT_QUIESCED')
 vi.useFakeTimers()
 try{
  const pending=removeAstroDatabase('never',{deleteDatabase:()=>({})} as unknown as IDBFactory)
  const expected=expect(pending).rejects.toThrow('TIMEOUT')
  await vi.advanceTimersByTimeAsync(15001)
  await expected
 }finally{vi.useRealTimers()}
})
