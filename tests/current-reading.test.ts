import {expect,it} from 'vitest'
import {calculateChart,calculateSkyAt} from '../src/astro/calculate'
import {currentReading,readCurrent} from '../src/astro/currentReading'

const location={label:'Krishnanagar',latitude:23.4,longitude:88.5,timezone:'Asia/Kolkata'}
const natal=calculateChart('1986-05-10','00:05',location)
const at=Date.parse('2027-01-02T03:47:00Z')
it('combines the fixed natal calculation with a separately evaluated transit instant',async()=>{
 const sky=await calculateSkyAt(at,location),r=await readCurrent(natal,at,location)
 expect(r.at).toBe(sky.utc);expect(r.natal).toBe(natal)
 expect(r.houses.map(h=>h.house)).toEqual(Array.from({length:12},(_,i)=>i+1))
 for(const p of r.transits){
  expect(p.house).toBe((p.sign-Math.floor(natal.ascendant/30)+12)%12+1)
  expect(p.moonHouse).toBe((p.sign-r.moonSign+12)%12+1)
  expect(r.houses[p.house-1].transitLinks.some(l=>l.planet.id===p.id&&l.contacts.occupies)).toBe(true)
 }
 expect(r.transits.find(p=>p.id==='Rahu')!.traditional).toBe('unrated')
 expect(r.sadeSati).toBe('outside')
 expect(r.houses.flatMap(h=>h.periodLinks).some(p=>p.level===0)).toBe(true)
 expect(r.houses.flatMap(h=>h.periodLinks).every(p=>p.owns||p.occupies||p.aspects)).toBe(true)
 const later=currentReading(natal,await calculateSkyAt(at+86400000,location),at+86400000)
 expect(later.at).not.toBe(r.at)
 expect(later.transits.find(p=>p.id==='Moon')!.degree).not.toBe(r.transits.find(p=>p.id==='Moon')!.degree)
})
it('rejects missing Moon, pre-birth dates and invalid locations',async()=>{
 const sky=await calculateSkyAt(at,location)
 expect(()=>currentReading({...natal,planets:natal.planets.filter(p=>p.id!=='Moon')},sky,at)).toThrow('MISSING_NATAL_MOON')
 expect(()=>currentReading(natal,sky,Date.parse(natal.utc)-1)).toThrow('PERIOD_OUT_OF_RANGE')
 await expect(readCurrent(natal,at,{...location,latitude:91})).rejects.toThrow('INVALID_LOCATION')
})
