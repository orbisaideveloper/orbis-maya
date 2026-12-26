import { act,cleanup,fireEvent,render,screen } from '@testing-library/react'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {setLocale} from '../src/i18n'
import Safety from '../src/Safety'
import ReportAction from '../src/ai/ReportAction'
import DeletionPanel from '../src/privacy/DeletionPanel'
import {readLocation} from '../src/navigation'
const h=vi.hoisted(()=>({report:vi.fn(),deletion:vi.fn(),userId:'user-a' as string|null,enabled:false}))
vi.mock('../src/chat/session',()=>({quiesceAstroChats:vi.fn()}))
vi.mock('../src/auth/store',()=>({useAuth:()=>({phase:h.userId?'signed-in':'signed-out',user:h.userId?{id:h.userId}:null})}))
vi.mock('../src/ai/report',async importOriginal=>({...await importOriginal<typeof import('../src/ai/report')>(),reportForUser:h.report}))
vi.mock('../src/privacy/deletion-api',async importOriginal=>({...await importOriginal<typeof import('../src/privacy/deletion-api')>(),deletionForUser:h.deletion,deletionEnabled:()=>h.enabled}))
const id='12345678-abcd-4abc-8abc-123456789abc'
const account='12345678-1234-1234-1234-123456789abc'
const reference={responseId:id,capability:'general.chat'} as const
beforeEach(()=>{localStorage.clear();setLocale('en');h.report.mockReset();h.deletion.mockReset();h.userId='user-a';h.enabled=false;window.history.replaceState(null,'','/');vi.stubEnv('VITE_MAYA_RESPONSE_REPORTS','')})
afterEach(()=>{cleanup();vi.unstubAllEnvs()})
it('legacy messages do not display a false report action',()=>{
 render(<Safety report/>)
 expect(screen.getByText(/Reporting is unavailable/)).toBeInTheDocument()
 expect(screen.queryByText('Send report')).not.toBeInTheDocument()
})
it('opens report UI only for a valid new-protocol response',()=>{
 vi.stubEnv('VITE_MAYA_RESPONSE_REPORTS','enabled')
 render(<Safety report reference={reference}/>)
 expect(screen.getByText('Send report')).toBeInTheDocument()
})
it('requires consent for excerpt, reports only once, can check status',async()=>{
 h.report.mockResolvedValue({id,state:'queued'})
 render(<ReportAction reference={reference}/>)
 fireEvent.change(screen.getByLabelText('Optional short excerpt (up to 500 characters)'),{target:{value:'excerpt'}})
 expect(screen.getByText('Send report')).toBeDisabled()
 fireEvent.click(screen.getByText('I consent to sending this excerpt for review.'))
 await act(async()=>fireEvent.click(screen.getByText('Send report')))
 expect(h.report.mock.calls[0].slice(0,3)).toEqual(['user-a',reference,'unsafe'])
 expect(h.report.mock.calls[0][4]).toBe('excerpt')
 expect(screen.getByText(/Report received for review/)).toBeInTheDocument()
 expect(screen.getByText('Send report')).toBeDisabled()
 h.report.mockResolvedValue({id,state:'reviewed'})
 await act(async()=>fireEvent.click(screen.getByText('Check report status')))
 expect(h.report.mock.calls[1][2]).toBeUndefined()
 expect(screen.getByText(/Report reviewed/)).toBeInTheDocument()
})
it('does not expose stale status after changing user, handles error and signed out',async()=>{
 h.report.mockRejectedValue(new Error('network'))
 const view=render(<ReportAction reference={reference}/>)
 await act(async()=>fireEvent.click(screen.getByText('Send report')))
 expect(screen.getByRole('alert')).toHaveTextContent('could not be verified')
 h.userId='user-b';view.rerender(<ReportAction reference={reference}/>)
 expect(screen.queryByRole('alert')).not.toBeInTheDocument()
 h.userId=null;view.rerender(<ReportAction reference={reference}/>)
 expect(screen.getByText('Sign in to report this response.')).toBeInTheDocument()
})
it('requires explicit Astro-only confirmation, reports pending and then server completion without claiming device cleanup',async()=>{
 h.deletion.mockResolvedValue({id,state:'pending',clearLocalData:false})
 render(<DeletionPanel userId={account}/>)
 expect(screen.getByText('Request account deletion')).toBeDisabled()
 fireEvent.click(screen.getByText('I understand and request deletion of Astro data.'))
 await act(async()=>fireEvent.click(screen.getByText('Request account deletion')))
 expect(h.deletion.mock.calls[0][0]).toBe(account)
 expect(h.deletion.mock.calls[0][1]).toMatch(/^[a-f0-9-]{36}$/)
 expect(screen.getByText(/deletion pending/)).toBeInTheDocument()
 h.deletion.mockResolvedValue({id,state:'completed',clearLocalData:true})
 await act(async()=>fireEvent.click(screen.getByText('Check request status')))
 expect(screen.getByText(/Device data removal is not verified/)).toBeInTheDocument()
})
it('keeps one retry id, differentiates fresh login, missing request, network failure',async()=>{
 h.deletion.mockRejectedValue(new Error('MAYA_REAUTH_REQUIRED'))
 render(<DeletionPanel userId={account}/>)
 fireEvent.click(screen.getByText('I understand and request deletion of Astro data.'))
 await act(async()=>fireEvent.click(screen.getByText('Request account deletion')))
 expect(screen.getByRole('alert')).toHaveTextContent('Sign out and sign in again')
 const requestId=h.deletion.mock.calls[0][1]
 h.deletion.mockRejectedValue(new Error('network'))
 await act(async()=>fireEvent.click(screen.getByText('Request account deletion')))
 expect(h.deletion.mock.calls[1][1]).toBe(requestId)
 expect(screen.getByRole('alert')).toHaveTextContent('could not be verified')
 h.deletion.mockResolvedValue(null)
 await act(async()=>fireEvent.click(screen.getByText('Check request status')))
 expect(screen.getByText('No deletion request found.')).toBeInTheDocument()
})
it('external path and in-app account link are distinct and flag controlled',()=>{
 window.history.replaceState(null,'','/delete-account')
 expect(readLocation()).toBe('/delete-account')
 h.enabled=true
 render(<Safety/>)
 expect(screen.getByText('Open account deletion')).toHaveAttribute('href','#/delete-account')
})
