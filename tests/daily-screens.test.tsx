import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import PersonalToday,{DailyPanchangaScreen,BirthPanchanga} from '../src/astro/DailyScreens'
import HomeScreen from '../src/design/HomeScreen'
import {localizeDisplayName} from '../src/design/universe/display-name'
import {saveChart} from '../src/astro/savedChart'
import {calculateChart} from '../src/astro/calculate'
import {setLocale} from '../src/i18n'
import {natalDignity,moonTransitTendency} from '../src/astro/currentReading'
import copy from '../src/astro/currentCopy.json'
import * as birth from '../src/astro/birth'

const mock=vi.hoisted(()=>({id:'alice'}))
vi.mock('../src/auth/store',()=>({useAuth:()=>({phase:'signed-in',user:{id:mock.id,email:'test@example.com'}})}))
const location={label:'Kolkata',latitude:22.57,longitude:88.36,timezone:'Asia/Kolkata'}
const profile={name:'Synthetic Person',birthDate:'1986-05-10',birthTime:'00:05',birthPlace:location.label,birthLocation:location}
const natal=calculateChart(profile.birthDate,profile.birthTime,location)
beforeEach(()=>{mock.id='alice';localStorage.clear();vi.spyOn(Date,'now').mockReturnValue(Date.parse('2027-01-02T03:47:00Z'));window.history.replaceState(null,'','/#/');setLocale('en')})
afterEach(()=>{cleanup();vi.restoreAllMocks();localStorage.clear()})
async function chooseCalendar(locale:'bn'|'en'|'hi'='en'){
 vi.spyOn(birth,'searchBirthPlaces').mockResolvedValueOnce([location])
 fireEvent.change(screen.getByLabelText(copy[locale].calendarPlace),{target:{value:'Kolkata'}})
 fireEvent.click(screen.getByRole('button',{name:{bn:'জায়গা খুঁজুন',en:'Find place',hi:'स्थान खोजें'}[locale]}))
 const picker=await screen.findByRole('combobox')
 fireEvent.change(picker,{target:{value:'0'}})
 fireEvent.click(screen.getByRole('button',{name:copy[locale].showCalendar}))
}
function seed(){localStorage.setItem('orbis-maya-profile-v1:user%3Aalice',JSON.stringify(profile));saveChart('user:alice','self',profile,natal)}
it.each(['bn','en','hi'] as const)('keeps personal and general daily destinations distinct in %s',async locale=>{
 seed();setLocale(locale)
 const screen1=render(<HomeScreen/>)
 await waitFor(()=>expect(screen1.container.querySelector('.universe-guidance')).toHaveTextContent(localizeDisplayName(profile.name,locale)))
 expect(screen1.container.querySelector('a[href="#/current"]')).toBeInTheDocument()
 expect(screen1.container.querySelector('a[href="#/today"]')).toBeInTheDocument()
 screen1.unmount()
 const p=render(<PersonalToday/>)
 await screen.findByText('10. '+copy[locale].topics[9])
 expect(p.container.querySelectorAll('.astro-current-result>details')).toHaveLength(12)
 fireEvent.click(screen.getByText('10. '+copy[locale].topics[9]))
 const section=within(screen.getByText('10. '+copy[locale].topics[9]).parentElement!)
 expect(section.getByText(copy[locale].why)).toBeInTheDocument()
 p.unmount()
 render(<DailyPanchangaScreen/>)
 await chooseCalendar(locale)
 await screen.findByRole('table',{}, {timeout:10000})
 expect(screen.getByRole('table').querySelectorAll('tbody tr')).toHaveLength(5)
 expect(screen.getByText(copy[locale].tithi)).toBeInTheDocument()
})
it('protects another account and evaluates explicit date instead of birth date',async()=>{
 seed();const view=render(<PersonalToday/>)
 await screen.findByText('5. Children & learning')
 const field=screen.getByLabelText(copy.en.date)
 fireEvent.change(field,{target:{value:'2027-01-03T12:00'}})
 await waitFor(()=>expect(view.container.querySelector('.astro-current-result')).toHaveTextContent('January 3'))
 fireEvent.click(screen.getByRole('button',{name:copy.en.now}))
 await waitFor(()=>expect(view.container.querySelector('.astro-current-result')).toHaveTextContent('January 2'))
 view.unmount();mock.id='bob';render(<PersonalToday/>)
 expect(screen.getByText(copy.en.missing)).toHaveAttribute('href','#/astro')
 expect(screen.queryByText('Synthetic Person')).toBeNull()
})
it('shows location-required and evaluates birth panchanga only on explicit expansion',async()=>{
 const view=render(<DailyPanchangaScreen/>);expect(screen.getByText(copy.en.noLocation)).toBeInTheDocument();view.unmount()
 const v=render(<BirthPanchanga chart={natal} timezone={location.timezone} location={location}/>)
 const details=v.container.querySelector('details')!
 details.open=true;fireEvent(details,new Event('toggle'))
 expect(await screen.findByRole('table',{}, {timeout:10000})).toBeInTheDocument()
 expect(screen.getByRole('table')).toHaveTextContent('Friday')
})
it('uses sign dignity and Moon-relative rules without scoring disputed nodes',()=>{
 const fixture=(id:string,sign:number)=>({...natal,planets:natal.planets.map(p=>p.id===id?{...p,sign}:p)})
 expect(natalDignity(fixture('Jupiter',3),'Jupiter')).toBe('exalted')
 expect(natalDignity(fixture('Jupiter',9),'Jupiter')).toBe('debilitated')
 expect(natalDignity(fixture('Jupiter',8),'Jupiter')).toBe('own')
 expect(natalDignity(fixture('Jupiter',1),'Jupiter')).toBe('other')
 expect(natalDignity(natal,'Rahu')).toBe('unrated')
 expect(moonTransitTendency('Saturn',3)).toBe('supportive')
 expect(moonTransitTendency('Saturn',5)).toBe('caution')
})

it('updates general date/location and Moon-sign selection without changing the personal chart',async()=>{
 seed();const view=render(<DailyPanchangaScreen/>)
 await chooseCalendar()
 await screen.findByRole('table',{}, {timeout:10000})
 const control=screen.getByLabelText('General Moon-sign guidance (not personal)')
 fireEvent.change(control,{target:{value:'7'}});expect(control).toHaveValue('7')
 fireEvent.click(screen.getByRole('button',{name:copy.en.editSelection}));fireEvent.change(screen.getByLabelText(copy.en.calendarDate),{target:{value:'2027-01-03'}});fireEvent.click(screen.getByRole('button',{name:copy.en.showCalendar}))
 await waitFor(()=>expect(view.container.querySelector('.panchanga-meta')).toHaveTextContent('January 3, 2027'))
 fireEvent.click(screen.getByRole('button',{name:copy.en.editSelection}));fireEvent.click(screen.getByRole('button',{name:copy.en.calendarNow}))
 expect(screen.getByLabelText(copy.en.calendarDate)).toHaveValue('2027-01-02')
 fireEvent.change(screen.getByLabelText(copy.en.calendarPlace),{target:{value:'Unknown place'}})
 expect(screen.getByText(copy.en.noLocation)).toBeInTheDocument()
 expect(screen.queryByRole('table')).toBeNull()
})
it('fails clearly if the requested date is outside verified time data',async()=>{
 seed();const view=render(<DailyPanchangaScreen/>)
 await chooseCalendar()
 await screen.findByRole('table',{}, {timeout:10000})
 fireEvent.click(screen.getByRole('button',{name:copy.en.editSelection}));fireEvent.change(screen.getByLabelText(copy.en.calendarDate),{target:{value:'2099-01-01'}});fireEvent.click(screen.getByRole('button',{name:copy.en.showCalendar}))
 await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('This calculation is unavailable.'), {timeout:10000})
 view.unmount();render(<PersonalToday/>)
 await screen.findByText('10. Career & business')
 fireEvent.change(screen.getByLabelText(copy.en.date),{target:{value:'1980-01-01T00:00'}})
 await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('This calculation is unavailable.'), {timeout:10000})
})
it('shows chart birth Panchanga unavailable if location or Moon is missing',()=>{
 render(<BirthPanchanga chart={{...natal,planets:natal.planets.filter(p=>p.id!=='Moon')}} timezone={location.timezone}/>)
 expect(screen.getByText('This calculation is unavailable.')).toBeInTheDocument()
})

it('represents the final dark fortnight tithi as Amavasya, not Purnima',async()=>{
 const chart={...natal,planets:natal.planets.map(p=>p.id==='Sun'?{...p,longitude:0}:p.id==='Moon'?{...p,longitude:359}:p)}
 const v=render(<BirthPanchanga chart={chart} timezone={location.timezone} location={location}/>)
 const details=v.container.querySelector('details')!;details.open=true;fireEvent(details,new Event('toggle'))
 await screen.findByText('Krishna Paksha · Amavasya',{}, {timeout:10000})
})
it('rejects an ambiguous civil evaluation time instead of choosing an arbitrary offset',async()=>{
 const ny={label:'New York',latitude:40.71,longitude:-74,timezone:'America/New_York'}
 const p={...profile,birthPlace:ny.label,birthLocation:ny}
 localStorage.setItem('orbis-maya-profile-v1:user%3Aalice',JSON.stringify(p))
 saveChart('user:alice','self',p,calculateChart(p.birthDate,p.birthTime,ny))
 render(<PersonalToday/>)
 await screen.findByText('10. Career & business')
 fireEvent.change(screen.getByLabelText(copy.en.date),{target:{value:'2026-11-01T01:30'}})
 expect(screen.getByRole('alert')).toHaveTextContent('This calculation is unavailable.')
})
