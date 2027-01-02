import {act,cleanup,fireEvent,render,screen} from '@testing-library/react'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {setLocale} from '../src/i18n'
import ChatComposer from '../src/design/ChatComposer'

const mock=vi.hoisted(()=>({
 platform:'android',
 recognize:vi.fn(),
 stop:vi.fn(),
 abort:vi.fn()
}))
vi.mock('@capacitor/core',()=>({
 Capacitor:{getPlatform:()=>mock.platform},
 registerPlugin:()=>({recognize:mock.recognize,stop:mock.stop,abort:mock.abort})
}))
let result:(value:{text:string})=>void
let failure:(error:unknown)=>void
beforeEach(()=>{
 setLocale('en')
 vi.clearAllMocks()
 mock.recognize.mockImplementation(()=>new Promise((resolve,reject)=>{result=resolve;failure=reject}))
 mock.stop.mockResolvedValue(undefined)
 mock.abort.mockResolvedValue(undefined)
})
afterEach(()=>{cleanup();vi.useRealTimers()})
function enter(){fireEvent.click(screen.getByRole('button',{name:'Start microphone'}))}
it.each([
 ['bn','মাইক চালু করুন','কথা বলা শেষ — Stop','পাঠান','আমার জন্মছক'],
 ['hi','माइक शुरू करें','बोलना रोकें','भेजें','मेरा जन्म चार्ट'],
 ['en','Start microphone','Stop dictation','Send','my birth chart']
] as const)('uses native %s recognition and waits for final text on explicit Stop',async(locale,start,stop,send,text)=>{
 setLocale(locale)
 const onSend=vi.fn()
 render(<ChatComposer onSend={onSend}/>)
 fireEvent.change(screen.getByRole('textbox'),{target:{value:'Prefix'}})
 fireEvent.click(screen.getByRole('button',{name:start}))
 const request=mock.recognize.mock.calls[0][0]
 expect(request.locale).toBe(locale+'-IN')
 expect(request.id).toMatch(/^[\w-]+$/)
 fireEvent.click(screen.getByRole('button',{name:stop}))
 expect(mock.stop).toHaveBeenCalledWith({id:request.id})
 expect(screen.getByRole('button',{name:send})).toBeDisabled()
 await act(async()=>result({text}))
 expect(screen.getByRole('textbox')).toHaveValue('Prefix '+text)
 expect(screen.getByRole('textbox')).not.toHaveAttribute('readonly')
 expect(onSend).not.toHaveBeenCalled()
 fireEvent.click(screen.getByRole('button',{name:send}))
 expect(onSend).toHaveBeenCalledOnce()
})
it('natural completion leaves draft without restarting or sending',async()=>{
 const onSend=vi.fn()
 render(<ChatComposer onSend={onSend}/>)
 enter()
 await act(async()=>result({text:'question'}))
 expect(mock.recognize).toHaveBeenCalledOnce()
 expect(onSend).not.toHaveBeenCalled()
 expect(screen.getByRole('textbox')).toHaveValue('question')
})
it.each([
 [{code:'VOICE_PERMISSION'},'Allow microphone access'],
 [{code:'VOICE_NETWORK'},'Check the speech service network'],
 [{code:'VOICE_LANGUAGE'},'Speech recognition for this language'],
 [{code:'VOICE_CANCELLED'},'Voice input stopped'],
 [{code:'VOICE_SERVICE'},'Enable the phone speech recognition service'],
 [{code:1},'Enable the phone speech recognition service'],
 [{other:true},'Enable the phone speech recognition service'],
 [null,'Enable the phone speech recognition service'],
 ['unknown','Enable the phone speech recognition service']
])('recovers from native failure %j with an actionable error',async(error,message)=>{
 render(<ChatComposer/>)
 enter()
 await act(async()=>failure(error))
 expect(screen.getByRole('status')).toHaveTextContent(message)
 expect(screen.getByRole('textbox')).not.toHaveAttribute('readonly')
 enter()
 expect(mock.recognize).toHaveBeenCalledTimes(2)
})
it('ignores completion after language change and aborts old session',async()=>{
 const view=render(<ChatComposer/>)
 enter()
 const id=mock.recognize.mock.calls[0][0].id
 act(()=>setLocale('hi'))
 view.rerender(<ChatComposer/>)
 expect(mock.abort).toHaveBeenCalledWith({id})
 await act(async()=>result({text:'obsolete'}))
 expect(screen.getByRole('textbox')).toHaveValue('')
})
it('ignores rejection after unmount, even if native abort fails',async()=>{
 mock.abort.mockRejectedValueOnce(new Error('already closed'))
 const view=render(<ChatComposer/>)
 enter()
 view.unmount()
 await act(async()=>failure({code:'VOICE_SERVICE'}))
 expect(mock.abort).toHaveBeenCalledOnce()
})
it('unlocks Stop if recognition provider never answers',async()=>{
 vi.useFakeTimers()
 render(<ChatComposer/>)
 enter()
 fireEvent.click(screen.getByRole('button',{name:'Stop dictation'}))
 fireEvent.click(screen.getByRole('button',{name:'Stop dictation'}))
 expect(mock.stop).toHaveBeenCalledOnce()
 await act(async()=>vi.advanceTimersByTime(3000))
 expect(mock.abort).toHaveBeenCalledOnce()
 expect(screen.getByRole('textbox')).not.toHaveAttribute('readonly')
 await act(async()=>result({text:'late'}))
 expect(screen.getByRole('textbox')).toHaveValue('')
})
it('recovers after native stop rejects and does not submit',async()=>{
 mock.stop.mockRejectedValueOnce({code:'VOICE_NETWORK'})
 const onSend=vi.fn()
 render(<ChatComposer onSend={onSend}/>)
 enter()
 await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Stop dictation'})))
 expect(mock.abort).toHaveBeenCalledOnce()
 expect(screen.getByRole('status')).toHaveTextContent('Check the speech service network')
 expect(onSend).not.toHaveBeenCalled()
})
