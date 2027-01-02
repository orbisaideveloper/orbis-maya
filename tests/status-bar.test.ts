import {beforeEach,afterEach,it,expect,vi} from 'vitest'
import {syncStatusBar} from '../src/design/statusBar'
const fixture=vi.hoisted(()=>({platform:'web',setStyle:vi.fn()}))
vi.mock('@capacitor/core',()=>({Capacitor:{getPlatform:()=>fixture.platform},SystemBars:{setStyle:fixture.setStyle},SystemBarType:{StatusBar:'StatusBar'},SystemBarsStyle:{Dark:'DARK',Light:'LIGHT'}}))
beforeEach(()=>{fixture.platform='android';fixture.setStyle.mockReset().mockResolvedValue(undefined)})
afterEach(()=>{document.body.replaceChildren()})
it.each(['astro-universe-header','universe-home','welcome-universe','universe-account'])('uses white status text over %s even in device light mode',async className=>{
 const el=document.createElement('div');el.className=className;document.body.append(el)
 await syncStatusBar('plain-light')
 expect(fixture.setStyle).toHaveBeenCalledExactlyOnceWith({bar:'StatusBar',style:'DARK'})
})
it('switches only the top status bar according to the fallback appearance',async()=>{
 await syncStatusBar('astral-blue');await syncStatusBar('plain-light')
 expect(fixture.setStyle.mock.calls).toEqual([[{bar:'StatusBar',style:'DARK'}],[{bar:'StatusBar',style:'LIGHT'}]])
})
it('does not invoke the native bridge on the web',async()=>{
 fixture.platform='web';await syncStatusBar('astral-blue');expect(fixture.setStyle).not.toHaveBeenCalled()
})
it('contains a cosmetic bridge failure',async()=>{
 fixture.setStyle.mockRejectedValueOnce(new Error('unavailable'));await expect(syncStatusBar('astral-blue')).resolves.toBeUndefined()
})
