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

it('uses the actual Send instant in current context, keeps natal history and selected reply language',async()=>{
 localStorage.setItem('orbis-maya-profile-v1:user%3Afresh-clock',JSON.stringify(profile))
 saveChart('user:fresh-clock','self',profile,calculateChart(profile.birthDate,profile.birthTime,profile.birthLocation))
 setLocale('bn')
 const clock=vi.spyOn(Date,'now').mockReturnValue(Date.parse('2027-01-02T03:47:00.000Z'))
 try {
  render(<ChatScreen userId="fresh-clock"/>)
  expect(screen.queryByDisplayValue('2027-01-02T09:17')).toBeNull()
  expect(document.querySelector('input[type="datetime-local"]')).toBeNull()
  ask('My current career?');await screen.findByText('প্রথম ঘরের আলোচনা')
  expect(request.mock.calls[0][0].language).toBe('bn')
  expect(request.mock.calls[0][0].input.currentContext.at).toBe('2027-01-02T03:47:00.000Z')
  clock.mockReturnValue(Date.parse('2027-01-03T03:47:00.000Z'))
  request.mockResolvedValue({reply:'পরের দিনের উত্তর'})
  ask('My next day?');await screen.findByText('পরের দিনের উত্তর')
  expect(request.mock.calls[1][0].input.messages).toHaveLength(3)
  expect(request.mock.calls[1][0].input.currentContext.at).toBe('2027-01-03T03:47:00.000Z')
 }finally{clock.mockRestore()}
})

it('inserts a chosen profile in the draft without auto-send and uses that profile on explicit Send',async()=>{
 localStorage.setItem('orbis-maya-profile-v1:user%3Achoice',JSON.stringify(profile))
 localStorage.setItem('orbis-maya-family-v1:user%3Achoice',JSON.stringify({active:'self',people:[{id:'child',relation:'daughter',profile:{...profile,name:'Rina',birthDate:'2001-01-02'}}]}))
 render(<ChatScreen userId="choice"/>)
 ask('Hello')
 const choice=await screen.findByRole('button',{name:/Rina/})
 expect(request).not.toHaveBeenCalled()
 fireEvent.click(choice)
 expect(screen.getByRole('textbox')).toHaveValue('Rina')
 expect(request).not.toHaveBeenCalled()
 ask('Rina fifth house?');await screen.findByText('প্রথম ঘরের আলোচনা')
 expect(request.mock.calls[0][0].language).toBe('bn')
 expect(request.mock.calls[0][0].input.chart.utc).toContain('2001-01-01')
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
