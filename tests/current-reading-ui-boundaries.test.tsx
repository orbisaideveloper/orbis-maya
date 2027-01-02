import {act,cleanup,fireEvent,render,renderHook,screen,waitFor} from '@testing-library/react'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {CurrentHouse,CurrentResult} from '../src/astro/CurrentDetails'
import {BirthPanchanga,DailyPanchangaScreen} from '../src/astro/DailyScreens'
import {useCurrentReading,useEvaluationTime} from '../src/astro/useCurrentReading'
import {calculateChart} from '../src/astro/calculate'
import * as current from '../src/astro/currentReading'
import * as calculator from '../src/astro/calculate'
import * as calendar from '../src/astro/panchanga'
import {setLocale} from '../src/i18n'
import copy from '../src/astro/currentCopy.json'
import * as birth from '../src/astro/birth'
const loc={label:'Kolkata',latitude:22.57,longitude:88.36,timezone:'Asia/Kolkata'}
const natal=calculateChart('1986-05-10','00:05',loc),at=Date.parse('2027-01-02T03:47:00Z')
const profile={name:'Test',birthDate:'1986-05-10',birthTime:'00:05',birthPlace:loc.label,birthLocation:loc}
vi.mock('../src/auth/store',()=>({useAuth:()=>({phase:'signed-in',user:{id:'boundaries',email:'test@example.com'}})}))
beforeEach(()=>{setLocale('en');localStorage.setItem('orbis-maya-profile-v1:user%3Aboundaries',JSON.stringify(profile));vi.spyOn(Date,'now').mockReturnValue(at)})
afterEach(()=>{cleanup();vi.restoreAllMocks();localStorage.clear()})
async function chooseCalendar(locale:'bn'|'en'|'hi'='en'){
 vi.spyOn(birth,'searchBirthPlaces').mockResolvedValueOnce([loc])
 fireEvent.change(screen.getByLabelText(copy[locale].calendarPlace),{target:{value:'Kolkata'}})
 fireEvent.click(screen.getByRole('button',{name:{bn:'জায়গা খুঁজুন',en:'Find place',hi:'स्थान खोजें'}[locale]}))
 const picker=await screen.findByRole('combobox')
 fireEvent.change(picker,{target:{value:'0'}})
 fireEvent.click(screen.getByRole('button',{name:copy[locale].showCalendar}))
}
it('renders single-house current details, mixed and empty evidence without inventing support',async()=>{
 const reading=await current.readCurrent(natal,at,loc)
 const empty={...reading,houses:reading.houses.map(h=>h.house===1?{house:1,periodLinks:[],transitLinks:[]}:h)}
 const v=render(<CurrentResult reading={empty} timezone={loc.timezone} house={1}/>)
 expect(screen.getByText(copy.en.empty)).toBeInTheDocument();v.unmount()
 const loaded=render(<CurrentHouse chart={natal} location={loc} house={5}/>)
 expect(screen.getByText('Calculating…')).toBeInTheDocument()
 await screen.findByText(copy.en.guidance)
 loaded.unmount()
 render(<CurrentHouse chart={natal} location={undefined} house={5}/>)
 expect(screen.getByText('This calculation is unavailable.')).toBeInTheDocument()
})
it('refreshes evaluation clock on foreground focus and visibility',()=>{
 const now=vi.spyOn(Date,'now').mockReturnValue(at)
 const v=renderHook(useEvaluationTime);expect(v.result.current).toBe(at)
 now.mockReturnValue(at+60_000);fireEvent(window,new Event('focus'));expect(v.result.current).toBe(at+60_000)
 now.mockReturnValue(at+120_000);fireEvent(document,new Event('visibilitychange'));expect(v.result.current).toBe(at+120_000)
})
it.each([false,true])('ignores closed reading request, reject=%s',async failure=>{
 let settle:()=>void=()=>{}
 const reading=await current.readCurrent(natal,at,loc)
 vi.spyOn(current,'readCurrent').mockImplementationOnce(()=>new Promise((resolve,reject)=>{settle=()=>{if(failure)reject(Error('cancelled'));else resolve(reading)}}))
 const v=renderHook(()=>useCurrentReading(natal,loc,at));v.unmount();await act(async()=>{settle();await Promise.resolve()})
})
it('shows a real current reading rejection without retaining prior profile context',async()=>{
 vi.spyOn(current,'readCurrent').mockRejectedValueOnce(Error('unsupported'))
 render(<CurrentHouse chart={natal} location={loc} house={1}/>)
 await screen.findByText('This calculation is unavailable.',{}, {timeout:10000})
})
it.each([false,true])('ignores birth weekday completion after closing, reject=%s',async failure=>{
 let settle:()=>void=()=>{}
 vi.spyOn(calendar,'birthPanchangaWeekday').mockImplementationOnce(()=>new Promise((resolve,reject)=>{settle=()=>failure?reject(Error('cancelled')):resolve(at)}))
 const v=render(<BirthPanchanga chart={natal} timezone={loc.timezone} location={loc}/>)
 const details=v.container.querySelector('details')!;details.open=true;fireEvent(details,new Event('toggle'));v.unmount()
 await act(async()=>{settle();await Promise.resolve()})
})
it('renders clear unavailable birth calendar on missing reference day',async()=>{
 vi.spyOn(calendar,'birthPanchangaWeekday').mockRejectedValueOnce(Error('no sunrise'))
 const v=render(<BirthPanchanga chart={natal} timezone={loc.timezone} location={loc}/>)
 const details=v.container.querySelector('details')!;details.open=true;fireEvent(details,new Event('toggle'))
 await screen.findByText('This calculation is unavailable.',{}, {timeout:10000})
})
it.each([false,true])('ignores closed daily calendar request, reject=%s',async failure=>{
 const calendarValue=await calendar.dailyPanchanga('2027-01-02',loc)
 let settle:()=>void=()=>{}
 vi.spyOn(calendar,'dailyPanchanga').mockImplementationOnce(()=>new Promise((resolve,reject)=>{settle=()=>failure?reject(Error('cancelled')):resolve(calendarValue)}))
 const v=render(<DailyPanchangaScreen/>);await chooseCalendar();v.unmount();await act(async()=>{settle();await Promise.resolve()})
})
it('general rashi unavailable if sky calculation fails, while Panchanga remains valid',async()=>{
 vi.spyOn(calculator,'calculateSkyAt').mockRejectedValueOnce(Error('sky unavailable'))
 render(<DailyPanchangaScreen/>)
 await chooseCalendar()
 await screen.findByRole('table',{}, {timeout:10000})
 await screen.findByText('This calculation is unavailable.',{}, {timeout:10000})
})
it.each([false,true])('ignores general Moon-sign request after closing, reject=%s',async failure=>{
 const sky=await calculator.calculateSkyAt(at,loc)
 let settle:()=>void=()=>{}
 vi.spyOn(calculator,'calculateSkyAt').mockImplementationOnce(()=>new Promise((resolve,reject)=>{settle=()=>failure?reject(Error('cancelled')):resolve(sky)}))
 const v=render(<DailyPanchangaScreen/>);await chooseCalendar();await screen.findByRole('table',{}, {timeout:10000});await waitFor(()=>expect(calculator.calculateSkyAt).toHaveBeenCalled())
 v.unmount();await act(async()=>{settle();await Promise.resolve()})
})

it('home summary shows unavailable instead of loading forever when current data are unavailable',async()=>{
 const {default:HomeScreen}=await import('../src/design/HomeScreen')
 const {saveChart}=await import('../src/astro/savedChart')
 saveChart('user:boundaries','self',profile,natal)
 vi.spyOn(current,'readCurrent').mockRejectedValueOnce(Error('time unavailable'))
 render(<HomeScreen/>)
 await screen.findByText('This calculation is unavailable.',{}, {timeout:10000})
})
it('does not turn an invalid period into a transit prediction',async()=>{
 const {TransitDetails}=await import('../src/astro/AstroExtras')
 vi.spyOn(current,'currentReading').mockImplementationOnce(()=>{throw Error('period unavailable')})
 render(<TransitDetails chart={natal} profile={profile} locale="en"/>)
 await screen.findByText('This calculation is unavailable.',{}, {timeout:10000})
})

it('home summary shows the active subperiod when no current overlap supports a house topic',async()=>{
 const {default:HomeScreen}=await import('../src/design/HomeScreen')
 const {saveChart}=await import('../src/astro/savedChart')
 const {planetName}=await import('../src/astro/chartReport')
 const {extraCopy}=await import('../src/astro/extraCopy')
 saveChart('user:boundaries','self',profile,natal)
 const reading=await current.readCurrent(natal,at,loc)
 vi.spyOn(current,'readCurrent').mockResolvedValueOnce({...reading,houses:reading.houses.map(h=>({...h,transitLinks:[]}))})
 render(<HomeScreen/>)
 await screen.findByText(planetName(reading.periods.antara.lord,'en')+' · '+extraCopy.en.antara)
})
