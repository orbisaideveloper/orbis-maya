import {beforeEach,expect,it,vi} from 'vitest'
import {astroDeviceFenceKey,isAstroDeviceFenced,fenceAstroDevice,requireAstroDeviceWritable,requireAstroScopeWritable} from '../src/privacy/device-account-fence'
const id='12345678-1234-1234-1234-123456789abc',other='12345678-1234-1234-1234-123456789abd',receipt='01234567-1234-4123-8123-123456789abc'
const pending={id:receipt,state:'pending',clearLocalData:false} as const
beforeEach(()=>localStorage.clear())
it('fences only verified scope and never removes stored data',()=>{
 localStorage.setItem('orbis-maya-chat-v1:'+id+':self','keep')
 fenceAstroDevice(id,pending)
 expect(localStorage.getItem(astroDeviceFenceKey(id))).toBe(receipt)
 expect(isAstroDeviceFenced(id)).toBe(true)
 expect(()=>requireAstroDeviceWritable(id)).toThrow('ASTRO_ACCOUNT_CLOSED')
 expect(()=>requireAstroScopeWritable('user:'+id)).toThrow('ASTRO_ACCOUNT_CLOSED')
 expect(()=>requireAstroScopeWritable('preview-device-draft')).not.toThrow()
 expect(()=>requireAstroDeviceWritable(other)).not.toThrow()
 expect(localStorage.getItem('orbis-maya-chat-v1:'+id+':self')).toBe('keep')
 fenceAstroDevice(id,{...pending,state:'completed',clearLocalData:true})
})
it('rejects invalid or conflicting receipts without touching other data',()=>{
 expect(()=>astroDeviceFenceKey('bad')).toThrow()
 expect(isAstroDeviceFenced('bad')).toBe(false)
 expect(()=>fenceAstroDevice(id,{...pending,clearLocalData:true})).toThrow()
 expect(()=>fenceAstroDevice(id,{...pending,id:'bad'})).toThrow()
 fenceAstroDevice(id,pending)
 expect(()=>fenceAstroDevice(id,{...pending,id:other})).toThrow('CONFLICT')
})
it('fails closed if fence is not durable',()=>{
 const storage={getItem:vi.fn(()=>null),setItem:vi.fn()}
 expect(()=>fenceAstroDevice(id,pending,storage)).toThrow('ASTRO_ACCOUNT_FENCE_FAILED')
})
