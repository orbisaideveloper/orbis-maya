import {describe,expect,it,vi} from 'vitest'
import {angularChange,birthPanchangaWeekday,dailyPanchanga,daylightPeriods,localDayAt,panchangaAt,solarEvents} from '../src/astro/panchanga'
import {calculateChart,calculateSkyAt,solarLunarAt} from '../src/astro/calculate'
import * as calculator from '../src/astro/calculate'

const central={label:'PAC reference station',latitude:23+11/60,longitude:82.5,timezone:'Asia/Kolkata'}
const time=Date.parse('2027-01-02T01:12:00Z'),day=86_400_000
describe('panchanga deterministic rules',()=>{
 it('maps all 60 half tithis to the traditional cyclic and fixed karanas',()=>{
  const values=Array.from({length:60},(_,half)=>panchangaAt({sun:0,moon:half*6}).karana)
  expect(values).toEqual([10,...Array.from({length:56},(_,i)=>i%7),7,8,9])
  expect(panchangaAt({sun:350,moon:2}).tithi).toBe(1)
  expect(panchangaAt({sun:0,moon:180}).tithi).toBe(15)
  expect(panchangaAt({sun:30,moon:10})).toMatchObject({nakshatra:0,yoga:3,moonSign:0,sunSign:1})
 })
 it('solves the next wrapped transition without rounding a boundary early',()=>{
  const sample=(at:number)=>({sun:0,moon:(359+(at/day)*12)%360})
  expect(angularChange('tithi',0,sample)).toBeGreaterThanOrEqual(day/12)
  expect(angularChange('tithi',0,sample)).toBeLessThan(day/12+1000)
  expect(()=>angularChange('tithi',0,()=>({sun:0,moon:0}))).toThrow('PANCHANGA_BOUNDARY_UNAVAILABLE')
 })
 it('finds independent sunrise and sunset, reports polar no crossings',()=>{
  const result=solarEvents(0,day,ms=>Math.sin(2*Math.PI*(ms/day-.25))*30)
  expect(result.rise).toBeGreaterThan(0)
  expect(result.set).toBeGreaterThan(result.rise!)
  expect(solarEvents(0,day,()=>10)).toEqual({rise:null,set:null})
 })
 it('uses the same JPL Sun and Moon as the birth engine',async()=>{
  const chart=calculateChart('1986-05-10','00:05',central)
  const sky=solarLunarAt(Date.parse(chart.utc))
  expect(sky.sun).toBeCloseTo(chart.planets.find(p=>p.id==='Sun')!.longitude,10)
  expect(sky.moon).toBeCloseTo(chart.planets.find(p=>p.id==='Moon')!.longitude,10)
  const current=await calculateSkyAt(time,central)
  expect(current.utc).toBe(new Date(time).toISOString())
  await expect(calculateSkyAt(NaN,central)).rejects.toThrow('INVALID_SKY_INPUT')
  await expect(calculateSkyAt(Date.parse('1800-01-01'),central)).rejects.toThrow('UNSUPPORTED_DATE')
 })
 it('matches government 2 January 2027 five limbs and minute-level event reference',async()=>{
  // https://packolkata.imd.gov.in/page.php?q=65 official PAC Central station.
  const p=await dailyPanchanga('2027-01-02',central)
  expect(p.limbs).toMatchObject({tithi:24,nakshatra:14,yoga:6,karana:6,moonSign:6})
  const ist=(hours:number,minutes:number)=>Date.parse('2027-01-02T00:00:00+05:30')+(hours*60+minutes)*60_000
  for(const [value,reference] of [[p.rise,ist(6,42)],[p.set,ist(17,26)],[p.changes.tithi,ist(14,25)],[p.changes.nakshatra,ist(19,20)],[p.changes.yoga,ist(11,29)],[p.changes.karana,ist(14,25)]]){
   expect(Math.abs(value!-reference!)).toBeLessThan(3*60_000)
  }
  expect(localDayAt(time,'America/Los_Angeles')).toBe('2027-01-01')
  await expect(dailyPanchanga('2027-01-02',{...central,latitude:89})).rejects.toThrow('SUNRISE_OR_SUNSET_UNAVAILABLE')
  await expect(dailyPanchanga('2027-01-02',{...central,latitude:91})).rejects.toThrow('INVALID_LOCATION')
 })
})

it('divides daylight by weekday, never by a fixed 90 minutes',()=>{
 const start=0,end=8*60
 for(const [weekday,part] of [8,2,7,5,6,4,3].entries())expect(daylightPeriods(start,end,weekday).rahu).toEqual({start:(part-1)*60,end:part*60})
 expect(daylightPeriods(start,end,0).abhijit).toEqual({start:224,end:256})
 expect(()=>daylightPeriods(0,0,0)).toThrow('INVALID_DAYLIGHT')
})

it('distinguishes before/after local sunrise for birth weekday, fails polar/no-location',async()=>{
 const noon=Date.parse('1986-05-10T12:00:00+05:30')
 expect(await birthPanchangaWeekday(noon,central)).toBe(noon)
 await expect(birthPanchangaWeekday(noon,{...central,latitude:91})).rejects.toThrow('INVALID_LOCATION')
 await expect(birthPanchangaWeekday(noon,{...central,latitude:89})).rejects.toThrow('SUNRISE_OR_SUNSET_UNAVAILABLE')
})
it('does not invent a next sunrise where polar conditions prevent it',async()=>{
 const begin=Date.parse('2027-01-02T00:00:00+05:30')
 const mock=vi.spyOn(calculator,'solarAltitudeAt').mockImplementation(ms=>ms>=begin+day?20:Math.sin(2*Math.PI*((ms-begin)/day-.25))*30)
 try{await expect(dailyPanchanga('2027-01-02',central)).rejects.toThrow('SUNRISE_OR_SUNSET_UNAVAILABLE')}
 finally{mock.mockRestore()}
})
