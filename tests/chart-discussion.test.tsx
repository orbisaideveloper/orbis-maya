import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {cleanup,fireEvent,render,screen} from '@testing-library/react'
import ChatScreen from '../src/ChatScreen'
import {setLocale} from '../src/i18n'
import {calculateChart} from '../src/astro/calculate'
import {saveChart} from '../src/astro/savedChart'
import * as current from '../src/astro/currentReading'
const request=vi.hoisted(()=>vi.fn())
vi.mock('../src/ai/gateway',async original=>({...await original<typeof import('../src/ai/gateway')>(),createMayaGateway:()=>({configured:true,request})}))
const profile={name:'Owner',birthDate:'1986-05-10',birthTime:'00:05',birthPlace:'Krishnanagar',birthLocation:{label:'Krishnanagar',latitude:23.40576,longitude:88.49073,timezone:'Asia/Kolkata'}}
beforeEach(()=>{setLocale('bn');localStorage.clear();request.mockReset().mockResolvedValue({reply:'প্রথম ঘরের আলোচনা'})})
afterEach(()=>{cleanup();localStorage.clear()})
function ask(value:string){fireEvent.change(screen.getByRole('textbox'),{target:{value}});fireEvent.click(screen.getByRole('button',{name:'পাঠান'}))}
it('keeps an empty chat and attaches only active-account calculated facts on explicit Send',async()=>{
 localStorage.setItem('orbis-maya-profile-v1:user%3Aalice',JSON.stringify(profile))
 saveChart('user:alice','self',profile,calculateChart(profile.birthDate,profile.birthTime,profile.birthLocation))
 render(<ChatScreen userId="alice"/>)
 expect(screen.queryByText('ঘর ধরে আলোচনা')).toBeNull();expect(request).not.toHaveBeenCalled()
 ask('আমার প্রথম ঘরের অধিপতি কে?');await screen.findByText('প্রথম ঘরের আলোচনা')
 const body=request.mock.calls[0][0];expect(body.capability).toBe('astro.interpretation');expect(body.input.chart.planets).toHaveLength(9);expect(body.input.chart.ascendant).toBeGreaterThan(270)
 expect(body.input.currentContext.version).toBe('parashara-samhita-v1');expect(body.input.currentContext.sky.engine).toBe(body.input.chart.engine);expect(body.input.currentContext.houses).toHaveLength(12);expect(body.input.currentContext).not.toHaveProperty('name');expect(body.input).not.toHaveProperty('name');expect(body.input.chart).not.toHaveProperty('validation')
 request.mockResolvedValue({reply:'পরের প্রশ্নের উত্তর'});ask('অধিপতি কোথায় আছে?');await screen.findByText('পরের প্রশ্নের উত্তর')
 expect(request.mock.calls[1][0].input.messages).toHaveLength(3)
})
it('never reads another account chart',async()=>{
 localStorage.setItem('orbis-maya-profile-v1:user%3Aalice',JSON.stringify(profile));render(<ChatScreen userId="bob"/>)
 ask('hello');await screen.findByText('প্রথম ঘরের আলোচনা');expect(request.mock.calls[0][0].capability).toBe('general.chat');expect(request.mock.calls[0][0].input).not.toHaveProperty('chart')
})

it('uses explicitly selected evaluation time and resets the model history when the date changes',async()=>{
 localStorage.setItem('orbis-maya-profile-v1:user%3Aalice',JSON.stringify(profile))
 saveChart('user:alice','self',profile,calculateChart(profile.birthDate,profile.birthTime,profile.birthLocation))
 setLocale('en')
 render(<ChatScreen userId="alice"/>)
 const date=screen.getByLabelText('Evaluation date and time')
 fireEvent.change(date,{target:{value:'2027-01-02T09:17'}})
 fireEvent.change(screen.getByRole('textbox'),{target:{value:'My current career?'}});fireEvent.click(screen.getByRole('button',{name:'Send'}))
 await screen.findByText('প্রথম ঘরের আলোচনা')
 expect(request.mock.calls[0][0].input.currentContext.at).toBe('2027-01-02T03:47:00.000Z')
 fireEvent.change(date,{target:{value:'2027-01-03T09:17'}})
 request.mockResolvedValue({reply:'Updated date answer'})
 fireEvent.change(screen.getByRole('textbox'),{target:{value:'My next day?'}});fireEvent.click(screen.getByRole('button',{name:'Send'}))
 await screen.findByText('Updated date answer')
 expect(request.mock.calls[1][0].input.messages).toHaveLength(1)
 expect(request.mock.calls[1][0].input.currentContext.at).toBe('2027-01-03T03:47:00.000Z')
 fireEvent.change(date,{target:{value:'2099-01-02T09:17'}})
 fireEvent.change(screen.getByRole('textbox'),{target:{value:'My future?'}});fireEvent.click(screen.getByRole('button',{name:'Send'}))
 await screen.findByRole('alert')
 expect(request).toHaveBeenCalledTimes(2)
 fireEvent.click(screen.getByRole('button',{name:'Current time'}))
 expect(date).toHaveValue('')
})

it('asks for a location before applying an explicit evaluation date to a different saved person',async()=>{
 localStorage.setItem('orbis-maya-profile-v1:user%3Aalice',JSON.stringify(profile))
 localStorage.setItem('orbis-maya-family-v1:user%3Aalice',JSON.stringify({active:'self',people:[{id:'child',relation:'daughter',profile:{name:'Rina',birthDate:'',birthTime:'',birthPlace:''}}]}))
 setLocale('en')
 render(<ChatScreen userId="alice"/>)
 fireEvent.change(screen.getByLabelText('Evaluation date and time'),{target:{value:'2027-01-02T09:17'}})
 fireEvent.change(screen.getByRole('textbox'),{target:{value:'Rina career?'}})
 fireEvent.click(screen.getByRole('button',{name:'Send'}))
 await screen.findByText('Enter a valid evaluation time and birth location.')
 expect(request).not.toHaveBeenCalled()
})
it('retains natal-only interpretation if automatic current data are unavailable',async()=>{
 localStorage.setItem('orbis-maya-profile-v1:user%3Aoffline-fixture',JSON.stringify(profile))
 saveChart('user:offline-fixture','self',profile,calculateChart(profile.birthDate,profile.birthTime,profile.birthLocation))
 request.mockResolvedValue({reply:'জন্মছকের সীমিত উত্তর'})
 const unavailable=vi.spyOn(current,'readCurrent').mockRejectedValueOnce(Error('time data unavailable'))
 try{
  render(<ChatScreen userId="offline-fixture"/>)
  ask('আমার প্রথম ঘর?')
  await screen.findByText('জন্মছকের সীমিত উত্তর')
  expect(request.mock.calls[0][0].input.chart).toBeDefined()
  expect(request.mock.calls[0][0].input).not.toHaveProperty('currentContext')
 }finally{unavailable.mockRestore()}
})
