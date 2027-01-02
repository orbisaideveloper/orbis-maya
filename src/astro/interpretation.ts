import type {BirthChart} from './calculate'
import {planetName,signNames,type ReportLocale} from './chartReport'
import {fullSignAspects} from './calculatedRelations'
import {extraCopy} from './extraCopy'
import type {DashaPeriod} from './periods'
import {eopSource} from './earthOrientation'
import readingCopy from './interpretationCopy.json'

export const interpretationCopy=readingCopy
const rulers=['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'] as const
const interpretationSources=[
 ['NASA JPL DE440s / DE440 planetary ephemeris','https://ssd.jpl.nasa.gov/planets/eph_export.html'],
 ['IAU SOFA reference algorithms','https://www.iausofa.org/'],
 ['IERS Earth orientation data',eopSource],
 ['Brihat Jataka 1.15 — houses','https://www.wisdomlib.org/hinduism/book/brihat-jataka-by-varahamihira-sanskrit-english/d/doc1501578.html'],
 ['Brihat Jataka 1.6 — sign rulers','https://www.wisdomlib.org/hinduism/book/brihat-jataka-by-varahamihira-sanskrit-english/d/doc1501569.html'],
 ['Brihat Jataka ch. 2 — planetary themes','https://www.wisdomlib.org/hinduism/book/brihat-jataka-by-varahamihira-sanskrit-english/d/doc1501537.html'],
 ['BPHS ch. 6 — D9','https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-6'],
 ['BPHS ch. 26 — full aspects','https://kalkaisa.com/en/shodh/granth/brihat-parashara-hora/26'],
 ['BPHS ch. 46 — Vimshottari','https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-46'],
 ['BPHS ch. 51 — subperiods','https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-51'],
 ['BPHS ch. 24 — house lords','https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-24'],
 ['BPHS ch. 47 — contextual dasha interpretation','https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-47'],
 ['Surya Siddhanta II.64–69 — Panchanga','https://vedicpupil.in/library/books/surya-siddhanta/chapter-2?page=2'],
 ['India Meteorological Department — Rashtriya Panchang','https://packolkata.imd.gov.in/panchang/en/explanation'],
 ['Brihat Samhita ch. 104 — Moon-relative transit rules','https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc229368.html'],
] as const

type PlanetId=DashaPeriod['lord']
const houses=Array.from({length:12},(_,i)=>i+1)
function signOfHouse(chart:BirthChart,house:number){return (Math.floor(chart.ascendant/30)+house-1)%12}
function houseTopic(house:number,locale:ReportLocale){
 const c=interpretationCopy[locale]
 return `${c.house} ${house}: ${c.topics[house-1]}`
}
function phrase(template:string,values:Readonly<Record<string,string|number>>){return Object.entries(values).reduce((sentence,[key,value])=>sentence.replaceAll('{'+key+'}',String(value)),template)}
function houseLinks(chart:BirthChart,house:number){
 return {
  occupants:chart.planets.filter(p=>p.house===house),
  aspects:fullSignAspects(chart).filter(p=>p.to.includes(house)).sort((a,b)=>a.id.localeCompare(b.id)),
 }
}
function placement(p:BirthChart['planets'][number],locale:ReportLocale){
 return [planetName(p.id,locale),signNames[locale][p.sign],p.degree.toFixed(4)+'°',houseTopic(p.house,locale)].join(' · ')
}
export function houseExplanation(chart:BirthChart,house:number,locale:ReportLocale):string[][] {
 if(!Number.isInteger(house)||house<1||house>12)throw new Error('INVALID_HOUSE')
 const c=interpretationCopy[locale],sign=signOfHouse(chart,house),ruler=chart.planets.find(p=>p.id===rulers[sign])
 const {occupants,aspects}=houseLinks(chart,house)
 const aspectIds=aspects.map(p=>p.id)
 const rows:string[][]=[[houseTopic(house,locale)],[c.meaning,phrase(c.houseMeaning,{topic:c.topics[house-1]})],[c.sign,signNames[locale][sign]],[c.ruler,planetName(rulers[sign],locale)]]
 if(ruler)rows.push([c.placed,phrase(c.rulerConnection,{planet:planetName(ruler.id,locale),placement:placement(ruler,locale),topic:c.topics[house-1],other:c.topics[ruler.house-1]})],[houseTopic(ruler.house,locale),c.houseFocus[ruler.house-1]])
 else rows.push([c.missingPlacement])
 if(occupants.length)rows.push([c.present,...occupants.map(p=>planetName(p.id,locale)+' '+p.degree.toFixed(4)+'°').sort((a,b)=>a.localeCompare(b))])
 else rows.push([c.empty])
 if(aspects.length)rows.push([c.aspects,...aspects.map(p=>phrase(c.aspectDetail,{planet:planetName(p.id,locale),from:p.from,ordinal:(house-p.from+12)%12+1}))])
 const influences=[rulers[sign],...occupants.map(p=>p.id),...aspectIds].sort((a,b)=>a.localeCompare(b))
 rows.push(...housePossibilities(house,influences,locale))
 if(ruler?.house!==house)rows.push([c.focus,c.houseFocus[house-1]])
 return rows
}
export function explanationRows(chart:BirthChart,locale:ReportLocale,house?:number):string[][] {
 const c=interpretationCopy[locale],rows:string[][]=[[c.local]]
 for(const h of house===undefined?houses:[house])rows.push([], ...houseExplanation(chart,h,locale))
 return rows
}
function housePossibilities(house:number,ids:readonly string[],locale:ReportLocale):string[][]{
 const c=interpretationCopy[locale]
 const signals=(catalog:Readonly<Record<string,string>>)=>[...new Set(ids)].filter(id=>Object.hasOwn(catalog,id)).map(id=>planetName(id,locale)+': '+catalog[id]).join('; ')
 return [[c.positive,phrase(c.periodPositive,{strengths:signals(c.planetPositive),opportunity:c.housePositive[house-1]})],
 [c.caution,phrase(c.periodCaution,{risks:signals(c.planetCaution),challenge:c.houseCaution[house-1]})]]
}
function linksToHouse(chart:BirthChart,house:number,id:PlanetId,locale:ReportLocale){
 const c=interpretationCopy[locale],planet=chart.planets.find(p=>p.id===id)
 if(!planet)return []
 const links:string[]=[]
 if(planet.house===house)links.push(c.relationOccupies)
 if(rulers[signOfHouse(chart,house)]===id)links.push(c.relationOwns)
 if(fullSignAspects(chart).some(p=>p.id===id&&p.to.includes(house)))links.push(phrase(c.relationAspects,{from:planet.house}))
 return links
}
function combinedHouseReading(chart:BirthChart,house:number,lords:readonly PlanetId[],locale:ReportLocale):string[][]{
 const c=interpretationCopy[locale],linked=lords.map(id=>({id,links:linksToHouse(chart,house,id,locale)})).filter(x=>x.links.length)
 if(!linked.length)return []
 const relations=linked.map(x=>phrase(c.relation,{planet:planetName(x.id,locale),links:x.links.join(', ')})).join('; ')
 const {occupants,aspects}=houseLinks(chart,house)
 const influences=[...linked.map(x=>x.id),...occupants.map(p=>p.id),...aspects.map(p=>p.id)].sort((a,b)=>a.localeCompare(b))
 const sign=signOfHouse(chart,house),facts=[phrase(c.periodHouse,{house:houseTopic(house,locale),relations}),c.sign+': '+signNames[locale][sign],c.ruler+': '+planetName(rulers[sign],locale)]
 if(occupants.length)facts.push(c.present+': '+occupants.map(p=>placement(p,locale)).sort((a,b)=>a.localeCompare(b)).join('; '))
 if(aspects.length)facts.push(c.aspects+': '+aspects.map(p=>phrase(c.aspectDetail,{planet:planetName(p.id,locale),from:p.from,ordinal:(house-p.from+12)%12+1})).join('; '))
 return [[houseTopic(house,locale),...facts],...housePossibilities(house,influences,locale)]
}
export function periodReading(chart:BirthChart,lord:PlanetId,locale:ReportLocale,parents:readonly PlanetId[]=[]):string[][]{
 const c=interpretationCopy[locale],p=chart.planets.find(item=>item.id===lord)
 const sequence=[...parents,lord],lords=[...new Set(sequence)]
 const rows:string[][]=[[c.periodCombination,phrase(c.periodCombined,{planets:sequence.map(id=>planetName(id,locale)).join(' → ')})]]
 if(!p)return [...rows,[c.missingPlacement],[c.none]]
 const owned=houses.filter(h=>rulers[signOfHouse(chart,h)]===lord)
 rows.push([c.placed,placement(p,locale)])
 if(owned.length)rows.push([c.owned,...owned.map(h=>houseTopic(h,locale))])
 rows.push([c.periodConnections,...periodContext(chart,lords,locale)])
 for(const h of houses)rows.push(...combinedHouseReading(chart,h,lords,locale))
 return rows
}
export function periodContext(chart:BirthChart,parents:readonly PlanetId[],locale:ReportLocale):string[]{
 return [...new Set(parents)].map(lord=>{
  const p=chart.planets.find(body=>body.id===lord)
  return p?placement(p,locale):planetName(lord,locale)
 })
}
export function methodologyRows(chart:BirthChart,locale:ReportLocale):string[][]{
 return [
  ['Engine',chart.engine],['Method',chart.method],['Time policy',chart.timePolicy],
  [extraCopy[locale].yearMethod],[interpretationCopy[locale].limits],
  ...interpretationSources.map(row=>[...row]),
 ]
}
