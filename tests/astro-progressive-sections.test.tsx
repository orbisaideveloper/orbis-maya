import {cleanup,fireEvent,render,screen,within,waitFor} from '@testing-library/react'
import {afterEach,expect,it,vi} from 'vitest'
import ChartReport from '../src/astro/ChartReport'
import {calculateChart} from '../src/astro/calculate'
import * as calculator from '../src/astro/calculate'
import {DashaDetails,DashaSummary,TransitDetails} from '../src/astro/AstroExtras'
import {setLocale} from '../src/i18n'
import {extraCopy,nakshatraName} from '../src/astro/extraCopy'
import {getNakshatra} from '../src/astro/periods'
import {houseExplanation,interpretationCopy} from '../src/astro/interpretation'
import {fullSignAspects,navamshaSign,transitHouses,saturnMoonPhase} from '../src/astro/calculatedRelations'
const profile={name:'Fixture',birthDate:'2000-01-01',birthTime:'09:30',birthPlace:'Kolkata',birthLocation:{label:'Kolkata',latitude:22.57,longitude:88.36,timezone:'Asia/Kolkata'}}
const chart=calculateChart(profile.birthDate,profile.birthTime,profile.birthLocation)
afterEach(()=>{cleanup();vi.restoreAllMocks();history.replaceState(null,'',location.href)})
it.each(['bn','hi','en'] as const)('shows eight progressive sections and real dasha drill-down in %s',locale=>{
 setLocale(locale);render(<ChartReport chart={chart} profile={profile}/>)
 const copy=extraCopy[locale]
 for(const heading of copy.sections)expect(screen.getByRole('button',{name:heading,exact:true})).toBeInTheDocument()
 expect(screen.queryByRole('table')).toBeNull()
 fireEvent.click(screen.getByRole('button',{name:copy.sections[2]}))
 const dialog=screen.getByRole('dialog',{name:copy.sections[2]})
 expect(within(dialog).getByText(copy.timeline)).toBeInTheDocument()
 expect(within(dialog).getByText(interpretationCopy[locale].periodMeaning)).toBeInTheDocument()
 expect(within(dialog).getByText(interpretationCopy[locale].footer)).toBeInTheDocument()
 const selectable=within(dialog).getAllByRole('button',{pressed:false})
 fireEvent.click(selectable[0]);expect(selectable[0]).toHaveAttribute('aria-pressed','true')
 expect(dialog).toHaveTextContent(copy.pratyantara)
})
it('supplies all nine planet nakshatras and genuine D9 and sign-aspects',()=>{
 setLocale('en');render(<ChartReport chart={chart} profile={profile}/>)
 fireEvent.click(screen.getByRole('button',{name:'Planet details'}))
 expect(screen.getAllByRole('table')[1].querySelectorAll('tbody tr')).toHaveLength(9)
 fireEvent.click(screen.getByRole('button',{name:'Back'}))
 fireEvent.click(screen.getByRole('button',{name:'Navamsa & divisional charts'}))
 expect(screen.getByRole('table').querySelectorAll('tbody tr')).toHaveLength(9)
 expect(screen.getByText(extraCopy.en.vargaLimit)).toBeInTheDocument()
 fireEvent.click(screen.getByRole('button',{name:'Back'}))
 fireEvent.click(screen.getByRole('button',{name:'Aspects, strength & yogas'}))
 expect(screen.getByRole('table').querySelectorAll('tbody tr')).toHaveLength(7)
 expect(screen.getByText(extraCopy.en.aspectLimit)).toBeInTheDocument()
})
it('keeps real natal chart and current transit separate and opens life topics',async()=>{
 setLocale('en');render(<ChartReport chart={chart} profile={profile}/>)
 fireEvent.click(screen.getByRole('button',{name:'Transits & Sade Sati'}))
 expect(await screen.findByText(/Transit time \(UTC\)/)).toBeInTheDocument()
 expect(screen.getByRole('table').querySelectorAll('tbody tr')).toHaveLength(9)
 fireEvent.click(screen.getByRole('button',{name:'Back'}))
 fireEvent.click(screen.getByRole('button',{name:'Life & karma'}))
 expect(screen.getByText('Education & knowledge')).toBeInTheDocument()
 fireEvent.click(screen.getByText('Education & knowledge'))
 expect(screen.getByText(extraCopy.en.lifeLimit)).toBeInTheDocument()
})
it('matches independently derived D9 starts and every rational boundary',()=>{
 for(const [long,expected] of [[0,0],[30,9],[60,6],[90,3],[120,0],[150,9],[180,6],[210,3],[240,0],[270,9],[300,6],[330,3]])expect(navamshaSign(long)).toBe(expected)
 for(let i=1;i<108;i++){const boundary=i*10/3;expect(navamshaSign(boundary)).toBe(i%12);expect(navamshaSign(boundary-1e-8)).toBe((i-1)%12);expect(getNakshatra(boundary).pada).toBe(i%4+1)}
 expect(()=>navamshaSign(360)).toThrow()
})
it('checks explicit classical whole-sign aspects and excludes disputed node aspects',()=>{
 const fixture={...chart,planets:chart.planets.map(p=>({...p,house:1}))}
 const result=Object.fromEntries(fullSignAspects(fixture).map(p=>[p.id,p.to]))
 expect(result.Mars).toEqual([4,7,8]);expect(result.Jupiter).toEqual([5,7,9]);expect(result.Saturn).toEqual([3,7,10]);expect(result.Sun).toEqual([7]);expect(result.Rahu).toBeUndefined();expect(result.Ketu).toBeUndefined()
})
it('maps Saturn to natal Moon-relative sign without predicting events',()=>{
 const natal={...chart,ascendant:30,planets:chart.planets.map(p=>p.id==='Moon'?{...p,sign:0}:p)}
 for(const [sign,phase] of [[11,'before'],[0,'same'],[1,'after'],[2,'outside']] as const){
  const transit={...chart,planets:chart.planets.map(p=>p.id==='Saturn'?{...p,sign}:p)}
  expect(saturnMoonPhase(natal,transit)).toBe(phase)
  expect(transitHouses(natal,transit).find(p=>p.id==='Saturn')?.house).toBe((sign-1+12)%12+1)
 }
 expect(saturnMoonPhase({...natal,planets:[]},chart)).toBeNull()
})
it('handles a missing birth Moon and a date outside the supported timeline without inventing a dasha',()=>{
 setLocale('en');const noMoon={...chart,planets:chart.planets.filter(p=>p.id!=='Moon')}
 const view=render(<><DashaSummary chart={noMoon}/><DashaDetails chart={noMoon} profile={profile} locale="en"/></>)
 expect(screen.getByText(extraCopy.en.unavailable)).toBeInTheDocument();view.unmount()
 vi.spyOn(Date,'now').mockReturnValue(Date.UTC(2300,0,1))
 const old=render(<DashaDetails chart={chart} profile={{...profile,birthLocation:undefined}} locale="en"/>)
 expect(screen.getByText(extraCopy.en.unavailable)).toBeInTheDocument()
 expect(screen.getByText(extraCopy.en.birthBalance,{exact:false})).toBeInTheDocument()
 const lists=old.container.querySelectorAll('.astro-period-list')
 fireEvent.click(lists[1].querySelectorAll('button')[2])
 expect(lists[1].querySelectorAll('button')[2]).toHaveAttribute('aria-pressed','true')
 expect(nakshatraName(-1,'en')).toBe(extraCopy.en.unavailable)
})
it('reports transit calculation failure and retries without stale output',async()=>{
 setLocale('en');vi.spyOn(calculator,'calculateSkyAt').mockImplementationOnce(()=>{throw Error('fixture failure')})
 render(<TransitDetails chart={{...chart,planets:chart.planets.filter(p=>p.id!=='Moon')}} locale="en"/>)
 await screen.findByText(extraCopy.en.unavailable)
 fireEvent.click(screen.getByRole('button',{name:extraCopy.en.retry}))
 await screen.findByText(/Transit time \(UTC\)/)
 expect(screen.getByText(extraCopy.en.sade+': '+extraCopy.en.unavailable)).toBeInTheDocument()
})
it.each([false,true])('ignores a transit completion after the screen closes, failure=%s',async(failure)=>{
 const call=vi.spyOn(calculator,'calculateSkyAt').mockImplementationOnce(async()=>{if(failure)throw Error('closed screen');return chart})
 const view=render(<TransitDetails chart={chart} locale="en"/>);view.unmount()
 await waitFor(()=>expect(call).toHaveBeenCalled())
 await Promise.resolve()
 expect(screen.queryByRole('table')).toBeNull()
})

it.each(['bn','hi','en'] as const)('uses distinct content-based life rows for every house in %s',locale=>{
 for(let house=1;house<=12;house++){
  const rows=houseExplanation(chart,house,locale)
  expect(new Set(rows.map(row=>JSON.stringify(row))).size).toBe(rows.length)
  const reordered={...chart,planets:[...chart.planets].reverse()}
  expect(houseExplanation(reordered,house,locale).map(row=>JSON.stringify(row)).sort()).toEqual(rows.map(row=>JSON.stringify(row)).sort())
 }
})

it('selects all three periods and resets lower selections when parent or profile changes',()=>{
 setLocale('en')
 vi.spyOn(Date,'now').mockReturnValue(Date.UTC(2300,0,1))
 const view=render(<DashaDetails chart={chart} profile={profile} locale="en"/>)
 function choices(){return Array.from(view.container.querySelectorAll('.astro-period-list')).map(list=>Array.from(list.querySelectorAll('button')))}
 function select(level:number,index:number){fireEvent.click(choices()[level][index]);expect(choices()[level][index]).toHaveAttribute('aria-pressed','true')}
 select(0,3);select(1,5);select(2,7)
 const selected=choices()[2][7].querySelector('strong')?.textContent
 expect(within(screen.getByRole('region',{name:'Pratyantardasha'})).getByRole('heading')).toHaveTextContent(selected!)
 select(1,2);expect(choices()[2][0]).toHaveAttribute('aria-pressed','true')
 select(0,4);expect(choices()[1][0]).toHaveAttribute('aria-pressed','true')
 expect(choices()[2][0]).toHaveAttribute('aria-pressed','true')
 const other=calculateChart('1999-04-02','07:15',profile.birthLocation)
 view.rerender(<DashaDetails chart={other} profile={{...profile,birthDate:'1999-04-02'}} locale="en"/>)
 expect(choices()[0][0]).toHaveAttribute('aria-pressed','true')
})

it('does not claim current-period interpretation outside its supported timeline',async()=>{
 setLocale('en')
 vi.spyOn(calculator,'calculateSkyAt').mockResolvedValue({...chart,utc:'2300-01-01T00:00:00.000Z'})
 render(<TransitDetails chart={chart} locale="en" profile={profile}/>)
 await screen.findByText(/Transit time \(UTC\)/)
 expect(screen.getByText(extraCopy.en.unavailable)).toBeInTheDocument()
})
