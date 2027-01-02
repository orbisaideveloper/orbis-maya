import {expect,it} from 'vitest'
import {calculateChart} from '../src/astro/calculate'
import {explanationRows,houseExplanation,methodologyRows,periodReading,periodContext,interpretationCopy} from '../src/astro/interpretation'
const chart=calculateChart('1986-05-10','00:05',{label:'Krishnanagar',latitude:23.40576,longitude:88.49073,timezone:'Asia/Kolkata'})
it('explains actual house occupancy and traditional ruler links, including an empty house',()=>{
 const rows=houseExplanation(chart,4,'bn').flat().join(' ')
 expect(rows).toContain('মেষ');expect(rows).toContain('মঙ্গল');expect(rows).toContain('12');expect(rows).toContain('সূর্য');expect(rows).toContain('বুধ');expect(rows).toContain('রাহু')
 expect(houseExplanation(chart,9,'bn').flat().join(' ')).toContain('এর অর্থ এই জীবনের বিষয়টি নেই')
 expect(()=>houseExplanation(chart,13,'bn')).toThrow('INVALID_HOUSE')
})
it.each(['bn','en','hi'] as const)('keeps provenance in About, and contextual facts and guidance in readings: %s',locale=>{
 const rows=explanationRows(chart,locale),method=methodologyRows(chart,locale)
 expect(rows.flat().join(' ')).not.toContain('https://')
 expect(method.some(row=>row.includes(chart.timePolicy))).toBe(true)
 expect(method.some(row=>row.includes(chart.engine))).toBe(true)
 const sourceRows=method.filter(row=>row.some(cell=>cell.startsWith('https://')))
 expect(sourceRows).toHaveLength(15)
 expect(sourceRows.map(row=>row[0])).toEqual(expect.arrayContaining([
  'Surya Siddhanta II.64–69 — Panchanga',
  'India Meteorological Department — Rashtriya Panchang',
  'Brihat Samhita ch. 104 — Moon-relative transit rules',
 ]))
 expect(method.flat()).toContain(interpretationCopy[locale].limits)
 expect(rows.flat()).toContain(interpretationCopy[locale].houseFocus[9])
 const jupiter=periodReading(chart,'Jupiter',locale),saturn=periodReading(chart,'Saturn',locale)
 expect(jupiter).not.toEqual(saturn)
 expect(jupiter.flat().join(' ')).toContain(interpretationCopy[locale].planetThemes.Jupiter)
 expect(periodReading({...chart,planets:[]},'Jupiter',locale).flat()).toContain(interpretationCopy[locale].missingPlacement)
 expect(periodReading(chart,'Rahu',locale).map(row=>row[0])).not.toContain(interpretationCopy[locale].owned)
})
it('does not invent meanings for uncatalogued bodies or assign node house ownership',()=>{
 const fixture={...chart,planets:[...chart.planets,{id:'Unknown',longitude:0,sign:0,degree:0,house:1,retrograde:false}]}
 expect(houseExplanation(fixture,1,'en').flat().join(' ')).not.toContain('undefined')
 expect(periodReading(chart,'Ketu','en').flat()).not.toContain(interpretationCopy.en.owned)
})

it('derives parent-period context from known natal placements and does not invent missing placements',()=>{
 expect(periodContext(chart,['Jupiter','Jupiter','Saturn'],'en')).toHaveLength(2)
 expect(periodContext(chart,['Jupiter'],'en')[0]).toContain('House')
 expect(periodContext({...chart,planets:[]},['Jupiter'],'en')).toEqual(['Jupiter'])
})
