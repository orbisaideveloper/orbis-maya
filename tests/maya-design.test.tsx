import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../src/App'
import { setLocale } from '../src/i18n'
import { readTheme, setTheme } from '../src/design/theme'
import Workspace from '../src/design/Workspace'
beforeEach(()=>{localStorage.clear();setLocale('bn');setTheme('astral-blue');window.history.replaceState(null,'','/?maya-design=1#/')})
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllEnvs()})
function route(path:string){act(()=>{window.history.replaceState(null,'',`/?maya-design=1#${path}`);window.dispatchEvent(new HashChangeEvent('hashchange'))})}
it('keeps the five functional route links and the forthcoming Palmistry card in every theme and never invents an insight',()=>{
  const view=render(<App/>)
  for(const theme of ['astral-blue','astral-gold','plain-light'] as const){
    act(()=>setTheme(theme))
    const grid=screen.getByRole('region',{name:'Maya experiences'})
    expect(within(grid).getAllByRole('link').map(link=>link.getAttribute('href'))).toEqual(['#/dream','#/astro','#/chat','#/history','#/today'])
    expect(screen.getByRole('heading',{name:'বিশ্লেষণ এখনও প্রস্তুত নয়'})).toBeInTheDocument()
    const palm=within(grid).getByRole('article');expect(palm).toHaveAttribute('data-unavailable','true');expect(palm).toHaveTextContent('হস্তরেখা');expect(within(palm).queryByRole('link')).toBeNull()
    expect(view.container.firstChild).toHaveClass(`theme-${theme}`)
  }
})
it.each([['/dream','স্বপ্ন বিশ্লেষণ'],['/astro','জ্যোতিষ নির্দেশনা'],['/chat','Ask Maya'],['/history','সংরক্ষিত ইনসাইট'],['/settings','সেটিংস']])('opens design route %s with persistent navigation', (path,title)=>{
  render(<App/>);route(path)
  expect(screen.getByRole('heading',{name:title,level:1})).toBeInTheDocument()
  expect(screen.getByRole('navigation',{name:'Maya bottom navigation'})).toBeInTheDocument()
})
it('keeps Settings language and theme controls interactive',()=>{
  render(<App/>);route('/settings')
  fireEvent.click(screen.getByRole('button',{name:'Astral Gold'}))
  expect(readTheme()).toBe('astral-gold')
  fireEvent.click(screen.getByRole('button',{name:'Plain Light'}))
  expect(readTheme()).toBe('plain-light')
  fireEvent.click(screen.getByRole('button',{name:'ভাষা'}));fireEvent.click(screen.getByRole('button',{name:'हिन्दी'}))
  expect(document.documentElement.lang).toBe('hi')
  expect(screen.getByRole('heading',{name:'सेटिंग्स'})).toBeInTheDocument()
})
it('restores theme across remount and handles storage updates and blocked storage',()=>{
  act(()=>setTheme('plain-light'))
  const first=render(<App/>);first.unmount();render(<App/>)
  expect(document.documentElement.dataset.theme).toBe('plain-light')
  localStorage.setItem('orbis-maya-theme-v1','astral-gold')
  fireEvent(window,new StorageEvent('storage'))
  expect(document.documentElement.dataset.theme).toBe('astral-gold')
  localStorage.setItem('orbis-maya-theme-v1','unsupported')
  expect(readTheme()).toBe('plain-light')
  vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw new Error('blocked')})
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('blocked')})
  act(()=>setTheme('astral-blue'));expect(readTheme()).toBe('astral-blue')
})
it('never treats missing, same-origin or unsafe release URLs as a publication',()=>{
  for(const url of ['',window.location.origin,'http://public.invalid','javascript:alert(1)','bad-url']){
    vi.stubEnv('VITE_MAYA_PUBLISHED_URL',url);vi.stubEnv('VITE_MAYA_PUBLISHED_REVISION','approved')
    const view=render(<Workspace/>);fireEvent.click(screen.getByRole('button',{name:'Published view'}))
    expect(screen.getByText('এখনও কোনও প্রকাশিত সংস্করণ সংযুক্ত নেই।')).toBeInTheDocument()
    expect(screen.getByRole('button',{name:'Publish',exact:true})).toBeDisabled()
    expect(screen.queryByTitle('Published view')).not.toBeInTheDocument();view.unmount()
  }
})
it('keeps a configured Published frame on its distinct origin and never enables Publish',()=>{
  vi.stubEnv('VITE_MAYA_PUBLISHED_URL','https://public.invalid/')
  vi.stubEnv('VITE_MAYA_PUBLISHED_REVISION','approved-sha')
  render(<Workspace/>);fireEvent.click(screen.getByRole('button',{name:'Published view'}))
  expect(screen.getByTitle('Published view')).toHaveAttribute('src','https://public.invalid/')
  expect(screen.getByRole('button',{name:'Publish',exact:true})).toBeDisabled()
  fireEvent.click(screen.getByRole('button',{name:'Development view'}))
  expect(screen.getByTitle('Development view')).toHaveAttribute('src','/?maya-design=1#/')
})

it('renders the approved separate daily and personal preview routes without fake results',async()=>{
 render(<App/>);route('/today');await screen.findByText('পঞ্চাঙ্গের স্থান নির্বাচন করুন')
 expect(screen.getByText('দৈনিক পঞ্চাঙ্গ',{exact:true})).toBeInTheDocument()
 route('/current');await screen.findByText('আগে নিজের জন্মতথ্য সংরক্ষণ করুন')
 expect(screen.getByText('আজকের ব্যক্তিগত দিশা',{exact:true})).toBeInTheDocument()
 expect(screen.getByRole('navigation',{name:'Maya bottom navigation'})).toBeInTheDocument()
})
