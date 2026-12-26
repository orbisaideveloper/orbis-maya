import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import App from '../src/App'
import {setLocale} from '../src/i18n'
import {fenceAstroDevice} from '../src/privacy/device-account-fence'
const h=vi.hoisted(()=>({associate:vi.fn(),state:{phase:'signed-in',user:{id:'12345678-1234-1234-1234-123456789abc',email:'test@example.com'}} as {phase:string;user:{id:string;email:string}|null}}))
vi.mock('../src/auth/astro-association',()=>({associationEnabled:()=>true,ensureAstroAssociation:h.associate}))
vi.mock('../src/auth/store',()=>({useAuth:()=>h.state,authStore:{logout:vi.fn(),verify:vi.fn(),submit:vi.fn()}}))
vi.mock('../src/auth/OrbisIdentity',()=>({OrbisIdentity:()=> <p>Central profile fixture</p>}))
vi.mock('../src/profile/CommonAccountProfile',()=>({CommonAccountProfile:()=> <p>Private profile fixture</p>}))
const user='12345678-1234-1234-1234-123456789abc',id='01234567-1234-4123-8123-123456789abc'
beforeEach(()=>{h.associate.mockReset().mockResolvedValue('associated');localStorage.clear();setLocale('en');h.state={phase:'signed-in',user:{id:user,email:'test@example.com'}};window.history.replaceState(null,'','/');vi.stubEnv('VITE_MAYA_DELETION','enabled')})
afterEach(()=>{cleanup();vi.unstubAllEnvs()})
it('loads web public deletion landing in signed-out context, then shows actual scoped action signed-in',()=>{
 window.history.replaceState(null,'','/delete-account');h.state={phase:'signed-out',user:null}
 const view=render(<App/>)
 expect(screen.queryByText('Request account deletion')).not.toBeInTheDocument()
 h.state={phase:'signed-in',user:{id:user,email:'test@example.com'}}
 view.rerender(<App/>)
 expect(screen.getByText('Request account deletion')).toBeInTheDocument()
})
it('routes a fenced account away from private screen, removes profile controls but leaves deletion status',()=>{
 window.history.replaceState(null,'','/#/chat')
 fenceAstroDevice(user,{id,state:'pending',clearLocalData:false})
 render(<App/>)
 expect(screen.getByText('Check request status')).toBeInTheDocument()
 expect(screen.queryByText('Private profile fixture')).not.toBeInTheDocument()
 expect(screen.queryByText('Central profile fixture')).not.toBeInTheDocument()
})

it('normal Astro route waits for verified association, blocks error and retries to deletion-only closed state',async()=>{
 window.history.replaceState(null,'','/#/chat')
 let reject!:(error:Error)=>void
 h.associate.mockReturnValueOnce(new Promise((_resolve,fail)=>{reject=fail})).mockResolvedValueOnce('closed')
 render(<App/>)
 expect(document.querySelector('.screen-state')).not.toBeNull()
 expect(h.associate).toHaveBeenCalledTimes(1)
 await act(async()=>reject(new Error('offline')))
 expect(screen.getByRole('alert')).toHaveTextContent('Astro account association could not be verified')
 fireEvent.click(screen.getByRole('button',{name:/retry|try again/i}))
 await waitFor(()=>expect(screen.getByText('Check request status')).toBeInTheDocument())
 expect(screen.queryByText('Private profile fixture')).not.toBeInTheDocument()
 expect(screen.queryByText('Central profile fixture')).not.toBeInTheDocument()
 expect(h.associate).toHaveBeenCalledTimes(2)
})
