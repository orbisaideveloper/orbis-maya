import {act,cleanup,renderHook} from '@testing-library/react'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {IDBFactory} from 'fake-indexeddb'
import {fenceAstroDevice,isAstroDeviceFenced,requireAstroDeviceWritable} from '../src/privacy/device-account-fence'
import {useAstroDeviceFenced} from '../src/privacy/use-device-account-fence'
import {saveProfile,type Profile} from '../src/profile/store'
import {addPerson} from '../src/profile/family'
import {savePhoto} from '../src/profile/photo'
import {saveChart} from '../src/astro/savedChart'
import type {BirthChart} from '../src/astro/calculate'
import {createLocalHistory} from '../src/storage/history'
import {setChatDraft,sendChat,useChat,quiesceAstroChats} from '../src/chat/session'
const user='12345678-1234-1234-1234-123456789abc',other='12345678-1234-1234-1234-123456789abd',id='01234567-1234-4123-8123-123456789abc'
const profile:Profile={name:'Test',birthDate:'1990-01-01',birthTime:'15:00',birthPlace:'Test city'}
const receipt={id,state:'pending',clearLocalData:false} as const
beforeEach(()=>localStorage.clear())
afterEach(cleanup)
it('blocks only fenced user at actual profile/family/photo/chart/chat/history boundaries',async()=>{
 const scope='user:'+user,otherScope='user:'+other
 saveProfile(scope,profile);saveProfile(otherScope,profile)
 savePhoto(scope,'data:image/jpeg;base64,YQ==')
 const mine=localStorage.getItem('orbis-maya-profile-v1:'+encodeURIComponent(scope))
 fenceAstroDevice(user,receipt)
 expect(()=>saveProfile(scope,{...profile,name:'changed'})).toThrow('ASTRO_ACCOUNT_CLOSED')
 expect(()=>addPerson(scope)).toThrow('ASTRO_ACCOUNT_CLOSED')
 expect(()=>savePhoto(scope,'data:image/jpeg;base64,Yg==')).toThrow('ASTRO_ACCOUNT_CLOSED')
 expect(()=>saveChart(scope,'self',profile,{} as BirthChart)).toThrow('ASTRO_ACCOUNT_CLOSED')
 expect(()=>saveProfile(otherScope,{...profile,name:'other changed'})).not.toThrow()
 expect(localStorage.getItem('orbis-maya-profile-v1:'+encodeURIComponent(scope))).toBe(mine)
 await expect(createLocalHistory(user,{factory:new IDBFactory()}).repository('dream').save({title:'test',content:'test'})).rejects.toThrow()
 setChatDraft(user,'conversation','blocked')
 expect(localStorage.getItem('orbis-maya-chat-v1:'+user+':conversation')).toBeNull()
 await expect(sendChat(user,'conversation','en')).resolves.toBeUndefined()
})
it('reactively hides local cached state after closure and preserves other user',()=>{
 const view=renderHook(()=>({fenced:useAstroDeviceFenced(user),chat:useChat(user,'conversation')}))
 act(()=>setChatDraft(user,'conversation','private draft'))
 expect(view.result.current.chat.draft).toBe('private draft')
 act(()=>{fenceAstroDevice(user,receipt);quiesceAstroChats(user);window.dispatchEvent(new Event('maya-account-closure'))})
 expect(view.result.current.fenced).toBe(true)
 expect(view.result.current.chat.draft).toBe('')
 const otherView=renderHook(()=>useAstroDeviceFenced(other));expect(otherView.result.current).toBe(false)
})
it('fails closed when storage access denied but does not fence preview IDs',()=>{
 const broken={getItem:vi.fn(()=>{throw new Error('storage access')})}
 expect(isAstroDeviceFenced(user,broken)).toBe(true)
 expect(()=>requireAstroDeviceWritable(user,broken)).toThrow('ASTRO_ACCOUNT_CLOSED')
 expect(isAstroDeviceFenced('preview',broken)).toBe(false)
})
