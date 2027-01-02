import {expect,it,vi} from 'vitest'
const bridge=vi.hoisted(()=>({save:vi.fn(),print:vi.fn()}))
vi.mock('@capacitor/core',()=>({registerPlugin:()=>bridge}))
import {nativePrint,nativeSave} from '../src/astro/reportNative'
it('transfers exact Unicode bytes to the native picker and reports cancel',async()=>{
 bridge.save.mockResolvedValueOnce({saved:true}).mockResolvedValueOnce({saved:false})
 const data=new TextEncoder().encode('বাংলা हिंदी English')
 expect(await nativeSave(data.buffer,'Astro-Kundli-transits.txt','text/plain')).toBe(true)
 const request=bridge.save.mock.calls[0][0]
 expect(Array.from(atob(request.data),c=>c.charCodeAt(0))).toEqual(Array.from(data))
 expect(await nativeSave(new ArrayBuffer(0),'Astro-Kundli-transits.txt','text/plain')).toBe(false)
})
it('passes the exact rendered HTML to the system print service',async()=>{
 bridge.print.mockResolvedValue(undefined)
 await nativePrint('<p>বাংলা</p>','Astro-Kundli-transits')
 expect(bridge.print).toHaveBeenCalledWith({html:'<p>বাংলা</p>',name:'Astro-Kundli-transits'})
})
