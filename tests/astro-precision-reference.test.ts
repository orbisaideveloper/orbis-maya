import {expect,it} from 'vitest'
import {calculateChart,chartEngine,chartMethod} from '../src/astro/calculate'
import {precisionTime} from '../src/astro/precision/time'
import {vimshottariTimeline} from '../src/astro/periods'
import rows from './fixtures/precision-de441-reference.json'
const diff=(a:number,b:number)=>Math.abs(((a-b+540)%360)-180)*3600
it.each(rows)('matches independently calculated DE441 positional and period reference: $utc',row=>{
 const location={label:'Independent synthetic',latitude:row.latitude,longitude:row.longitude,timezone:'UTC'}
 const chart=calculateChart(row.utc.slice(0,10),row.utc.slice(11,16),location)
 expect(chart.engine).toBe(chartEngine)
 expect(chart.method).toBe(chartMethod)
 const actual=precisionTime(row.utc)
 expect(Math.abs(actual.tt-row.tt)*86400).toBeLessThan(.003)
 for(const body of row.bodies)expect(diff(chart.planets.find(p=>p.id===body.id)!.longitude,body.sidereal)).toBeLessThan(.012)
 expect(Math.abs(actual.ut-row.inputUt1)*86400).toBeLessThan(.001)
 expect(diff(chart.ascendant,row.inputAscendant)).toBeLessThan(.01)
 expect(diff(chart.planets.find(p=>p.id==='Rahu')!.longitude,row.node)).toBeLessThan(.15)
 const dasha=vimshottariTimeline(chart.utc,chart.planets.find(p=>p.id==='Moon')!.longitude)[0]
 expect(new Date(dasha.endMs).toISOString().slice(0,10)).toBe(row.firstEnd.slice(0,10))
 expect(Math.abs(dasha.endMs-Date.parse(row.firstEnd))).toBeLessThan(120000)
})
