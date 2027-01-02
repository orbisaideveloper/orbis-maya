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
 expect(jupiter.flat().join(' ')).toContain(interpretationCopy[locale].planetPositive.Jupiter)
 expect(periodReading({...chart,planets:[]},'Jupiter',locale).flat()).toContain(interpretationCopy[locale].missingPlacement)
 expect(periodReading(chart,'Rahu',locale).map(row=>row[0])).not.toContain(interpretationCopy[locale].owned)
})
it.each(['bn','hi','en'] as const)('builds a scoped single-house structured reading without unrelated house sections: %s',locale=>{
 const selected=explanationRows(chart,locale,4)
 expect(selected).toEqual([[interpretationCopy[locale].local],[],...houseExplanation(chart,4,locale)])
 expect(selected).not.toEqual(explanationRows(chart,locale))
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

it.each(['bn','hi','en'] as const)('combines all selected dasha lords and actual house links, with balanced interpretations: %s',locale=>{
 const fixture={...chart,ascendant:0,planets:[
  {id:'Venus',longitude:100,degree:10,sign:3,house:4,retrograde:false},
  {id:'Rahu',longitude:40,degree:10,sign:1,house:2,retrograde:false},
  {id:'Saturn',longitude:190,degree:10,sign:6,house:7,retrograde:false},
  {id:'Ketu',longitude:220,degree:10,sign:7,house:8,retrograde:false}
 ]}
 const copy=interpretationCopy[locale],maha=periodReading(fixture,'Venus',locale),antara=periodReading(fixture,'Rahu',locale,['Venus']),pratyantara=periodReading(fixture,'Saturn',locale,['Venus','Rahu'])
 expect(maha).not.toEqual(antara);expect(antara).not.toEqual(pratyantara)
 const positive=pratyantara.filter(row=>row[0]===copy.positive)
 expect(positive.length).toBeGreaterThan(2)
 expect(pratyantara.filter(row=>row[0]===copy.caution)).toHaveLength(positive.length)
 const fourth=pratyantara.find(row=>row[0]===copy.house+' 4: '+copy.topics[3])!
 expect(fourth.join(' ')).toContain(copy.relationOccupies)
 expect(fourth.join(' ')).toContain(copy.relationAspects.replace('{from}','7'))
 expect(fourth.join(' ')).toContain('10.0000°')
 expect(fourth.join(' ')).not.toContain('undefined')
 expect(pratyantara.find(row=>row[0]===copy.periodCombination)?.[1]).toContain(' → ')
 const fifth=houseExplanation(fixture,5,locale)
 expect(fifth.map(row=>row[0])).toEqual(expect.arrayContaining([copy.meaning,copy.positive,copy.caution]))
})

it('does not attribute a missing parent dasha lord to an actual natal house',()=>{
 const partial={...chart,planets:chart.planets.filter(p=>p.id!=='Venus')}
 const rows=periodReading(partial,'Saturn','en',['Venus'])
 const relations=rows.flat().filter(value=>value.includes('Traditional links'))
 expect(relations.length).toBeGreaterThan(0)
 expect(relations.join(' ')).not.toContain('Venus (')
})
