import {beforeEach,expect,it,vi} from 'vitest'
import {cleanAstroDevice} from '../src/privacy/device-account-cleanup'
import type {DeletionReceipt} from '../src/privacy/deletion-api'
const user='12345678-1234-1234-1234-123456789abc',other='12345678-1234-1234-1234-123456789abd',receipt='01234567-abcd-4abc-8abc-123456789abc'
const key='orbis-maya-chat-v1:'+user+':self',foreign='orbis-maya-chat-v1:'+other+':self'
const completed={id:receipt,state:'completed',clearLocalData:true} as const
function fixture(){return {currentUser:vi.fn(async()=>user as string|null),verifiedStatus:vi.fn(async()=>completed as DeletionReceipt|null),quiesce:vi.fn(async()=>true),storage:localStorage,removeDatabase:vi.fn(async()=>{})}}
beforeEach(()=>{localStorage.clear();localStorage.setItem(key,'mine');localStorage.setItem(foreign,'other');localStorage.setItem('khata-ledger','keep');localStorage.setItem('orbis-maya-auth-v1','keep')})
it('removes only same-user data after verified status and quiescence',async()=>{
 const f=fixture();await expect(cleanAstroDevice(user,receipt,f)).resolves.toEqual({receiptId:receipt,cleared:true})
 expect(f.removeDatabase.mock.calls).toEqual([['orbis-maya-history-'+user],['orbis-maya-dream-draft-'+user]])
 expect(localStorage.getItem(key)).toBeNull()
 expect(localStorage.getItem(foreign)).toBe('other')
 expect(localStorage.getItem('khata-ledger')).toBe('keep')
 expect(localStorage.getItem('orbis-maya-auth-v1')).toBe('keep')
})
it.each([null,{...completed,id:'other'},{...completed,state:'pending',clearLocalData:false}] as const)('refuses unverified server status %j',async state=>{
 const f=fixture();f.verifiedStatus.mockResolvedValue(state)
 await expect(cleanAstroDevice(user,receipt,f)).rejects.toThrow('ASTRO_DEVICE_NOT_AUTHORIZED')
 expect(f.removeDatabase).not.toHaveBeenCalled();expect(localStorage.getItem(key)).toBe('mine')
})
it('refuses when identity changes or runtime writes cannot be stopped',async()=>{
 const f=fixture();f.currentUser.mockResolvedValueOnce(other)
 await expect(cleanAstroDevice(user,receipt,f)).rejects.toThrow('ASTRO_DEVICE_SUBJECT_CHANGED')
 f.quiesce.mockResolvedValueOnce(false)
 await expect(cleanAstroDevice(user,receipt,f)).rejects.toThrow('ASTRO_DEVICE_NOT_QUIESCED')
 expect(f.removeDatabase).not.toHaveBeenCalled()
})
it('does not claim completion when a database is blocked or account switches',async()=>{
 const f=fixture();f.removeDatabase.mockRejectedValueOnce(new Error('blocked'))
 await expect(cleanAstroDevice(user,receipt,f)).rejects.toThrow('blocked')
 expect(localStorage.getItem(key)).toBe('mine')
 f.removeDatabase.mockImplementationOnce(async()=>{f.currentUser.mockResolvedValue(other)})
 await expect(cleanAstroDevice(user,receipt,f)).rejects.toThrow('ASTRO_DEVICE_SUBJECT_CHANGED')
 expect(localStorage.getItem(key)).toBe('mine')
})
it('refuses failed or racing localStorage removal',async()=>{
 const f=fixture()
 const remove=vi.spyOn(Storage.prototype,'removeItem').mockImplementation(()=>{})
 await expect(cleanAstroDevice(user,receipt,f)).rejects.toThrow('ASTRO_DEVICE_REMOVE_FAILED')
 remove.mockRestore()
})
it('detects account switch before first localStorage key and after final removal',async()=>{
 const f=fixture();let n=0
 f.removeDatabase.mockImplementation(async()=>{if(++n===2)f.currentUser.mockResolvedValue(other)})
 await expect(cleanAstroDevice(user,receipt,f)).rejects.toThrow('ASTRO_DEVICE_SUBJECT_CHANGED')
 expect(localStorage.getItem(key)).toBe('mine')
 const g=fixture();const wrapped={length:localStorage.length,key:localStorage.key.bind(localStorage),getItem:localStorage.getItem.bind(localStorage),removeItem:(k:string)=>{localStorage.removeItem(k);g.currentUser.mockResolvedValue(other)}}
 await expect(cleanAstroDevice(user,receipt,{...g,storage:wrapped})).rejects.toThrow('ASTRO_DEVICE_REMOVE_FAILED')
})
