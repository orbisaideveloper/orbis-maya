import {act,cleanup,fireEvent,render,screen} from '@testing-library/react'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {setLocale} from '../src/i18n'
import DeletionPanel from '../src/privacy/DeletionPanel'
import ReportAction from '../src/ai/ReportAction'
const h=vi.hoisted(()=>({report:vi.fn(),deletion:vi.fn(),cleanup:vi.fn(),native:true}))
vi.mock('../src/auth/store',()=>({useAuth:()=>({phase:'signed-in',user:{id:'12345678-1234-1234-1234-123456789abc'}})}))
vi.mock('../src/chat/session',()=>({quiesceAstroChats:vi.fn()}))
vi.mock('../src/ai/report',async actual=>({...await actual<typeof import('../src/ai/report')>(),reportForUser:h.report}))
vi.mock('../src/privacy/deletion-api',async actual=>({...await actual<typeof import('../src/privacy/deletion-api')>(),deletionForUser:h.deletion}))
vi.mock('../src/privacy/native-device-cleanup',()=>({nativeCleanupAvailable:()=>h.native,cleanupNativeAstro:h.cleanup}))
const user='12345678-1234-1234-1234-123456789abc',id='01234567-1234-4123-8123-123456789abc'
const reference={responseId:id,capability:'general.chat'} as const
const completed={id,state:'completed',clearLocalData:true}
beforeEach(()=>{h.cleanup.mockReset();h.report.mockReset();h.deletion.mockReset();h.native=true;localStorage.clear();setLocale('en')})
afterEach(()=>{cleanup();vi.useRealTimers()})
it('shows native cleanup only after complete and verified receipt, allows retry after error',async()=>{
 h.deletion.mockResolvedValue(completed)
 h.cleanup.mockRejectedValueOnce(new Error('blocked')).mockResolvedValueOnce({receiptId:id,cleared:true})
 render(<DeletionPanel userId={user}/>)
 expect(screen.queryByText('Remove Astro data from this device')).not.toBeInTheDocument()
 await act(async()=>fireEvent.click(screen.getByText('Check request status')))
 await act(async()=>fireEvent.click(screen.getByText('Remove Astro data from this device')))
 expect(screen.getByRole('alert')).toBeInTheDocument()
 await act(async()=>fireEvent.click(screen.getByText('Remove Astro data from this device')))
 expect(h.cleanup.mock.calls[1].slice(0,2)).toEqual([user,id])
 expect(screen.getByText(/Astro data removed from this device/)).toBeInTheDocument()
 expect(screen.queryByText('Remove Astro data from this device')).not.toBeInTheDocument()
})
it('does not act on a report or cleanup result after unmount/account switch',async()=>{
 let resolveReport!:(value:unknown)=>void
 h.report.mockReturnValue(new Promise(resolve=>{resolveReport=resolve}))
 const report=render(<ReportAction reference={reference}/>)
 fireEvent.click(screen.getByText('Send report'))
 expect(screen.getByText('Check report status')).toBeDisabled()
 expect(h.report).toHaveBeenCalledOnce()
 report.unmount()
 expect(h.report.mock.calls[0][3].aborted).toBe(true)
 await act(async()=>resolveReport({id,state:'queued'}))
 let resolveDeletion!:(value:unknown)=>void
 h.deletion.mockReturnValue(new Promise(resolve=>{resolveDeletion=resolve}))
 const d=render(<DeletionPanel userId={user}/>)
 fireEvent.click(screen.getByText('Check request status'))
 d.unmount()
 expect(h.deletion.mock.calls[0][2].aborted).toBe(true)
 await act(async()=>resolveDeletion(completed))
 expect(localStorage.getItem('orbis-maya-closed-v1:'+user)).toBeNull()
})
it('times out safely rather than claiming a late report or deletion receipt',async()=>{
 vi.useFakeTimers()
 let resolveReport!:(value:unknown)=>void
 h.report.mockReturnValue(new Promise(resolve=>{resolveReport=resolve}))
 const view=render(<ReportAction reference={reference}/>)
 fireEvent.change(screen.getByLabelText('Reason'),{target:{value:'privacy'}})
 fireEvent.click(screen.getByText('Send report'))
 await act(async()=>{vi.advanceTimersByTime(15001);resolveReport({id,state:'queued'})})
 expect(h.report.mock.calls[0][2]).toBe('privacy')
 expect(h.report.mock.calls[0][3].aborted).toBe(true)
 expect(screen.queryByText(/Report received/)).not.toBeInTheDocument()
 view.unmount()
 let resolveDeletion!:(value:unknown)=>void
 h.deletion.mockReturnValue(new Promise(resolve=>{resolveDeletion=resolve}))
 render(<DeletionPanel userId={user}/>)
 fireEvent.click(screen.getByText('Check request status'))
 await act(async()=>{vi.advanceTimersByTime(15001);resolveDeletion(completed)})
 expect(localStorage.getItem('orbis-maya-closed-v1:'+user)).toBeNull()
})
it('never claims device cleanup if callback is delayed past timeout',async()=>{
 vi.useFakeTimers();h.deletion.mockResolvedValue(completed)
 let resolveCleanup!:(value:unknown)=>void
 h.cleanup.mockReturnValue(new Promise(resolve=>{resolveCleanup=resolve}))
 render(<DeletionPanel userId={user}/>)
 await act(async()=>fireEvent.click(screen.getByText('Check request status')))
 fireEvent.click(screen.getByText('Remove Astro data from this device'))
 await act(async()=>{vi.advanceTimersByTime(45001);resolveCleanup({receiptId:id,cleared:true})})
 expect(screen.queryByText(/Astro data removed from this device/)).not.toBeInTheDocument()
 expect(h.cleanup.mock.calls[0][2].aborted).toBe(true)
})
it('blocks synchronous duplicate report and deletion attempts, ignores rejected responses after unmount',async()=>{
 let rejectReport!:(reason:unknown)=>void
 h.report.mockImplementationOnce(()=>{
  // A second synchronous event before the first handler returns cannot send twice.
  screen.getByText('Check report status').dispatchEvent(new MouseEvent('click',{bubbles:true}))
  return new Promise((_resolve,reject)=>{rejectReport=reject})
 })
 const r=render(<ReportAction reference={reference}/>)
 fireEvent.click(screen.getByText('Send report'))
 expect(h.report).toHaveBeenCalledOnce()
 r.unmount()
 await act(async()=>rejectReport(new Error('late error')))
 let rejectDeletion!:(reason:unknown)=>void
 h.deletion.mockImplementationOnce(()=>{
  screen.getByText('Check request status').dispatchEvent(new MouseEvent('click',{bubbles:true}))
  return new Promise((_resolve,reject)=>{rejectDeletion=reject})
 })
 const d=render(<DeletionPanel userId={user}/>)
 fireEvent.click(screen.getByText('Check request status'))
 expect(h.deletion).toHaveBeenCalledOnce()
 d.unmount()
 await act(async()=>rejectDeletion(new Error('late error')))
})
it('blocks duplicate native cleanup and ignores error after leaving page',async()=>{
 h.deletion.mockResolvedValue(completed)
 let rejectCleanup!:(reason:unknown)=>void
 h.cleanup.mockImplementationOnce(()=>{
  screen.getByText('Remove Astro data from this device').dispatchEvent(new MouseEvent('click',{bubbles:true}))
  return new Promise((_resolve,reject)=>{rejectCleanup=reject})
 })
 const d=render(<DeletionPanel userId={user}/>)
 await act(async()=>fireEvent.click(screen.getByText('Check request status')))
 fireEvent.click(screen.getByText('Remove Astro data from this device'))
 expect(h.cleanup).toHaveBeenCalledOnce()
 d.unmount()
 await act(async()=>rejectCleanup(new Error('late cleanup')))
})
