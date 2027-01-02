import type {BirthChart} from './calculate'
import type {CurrentReading} from './currentReading'
export type ChartFacts=Pick<BirthChart,'utc'|'ascendant'|'ayanamsa'|'engine'|'method'|'timePolicy'|'planets'>
export function chartFacts(chart:BirthChart):ChartFacts{
 return {utc:chart.utc,ascendant:chart.ascendant,ayanamsa:chart.ayanamsa,engine:chart.engine,method:chart.method,timePolicy:chart.timePolicy,planets:chart.planets.map(p=>({...p}))}
}
// No names, coordinates, account identifiers or chat history in astronomy context.
// Server must verify the relation fields against the selected natal and sky facts.
export function mayaCurrentContext(reading:CurrentReading){
 return {version:reading.version,at:reading.at,sky:chartFacts(reading.sky),periods:reading.periods,
  transits:reading.transits,houses:reading.houses,natalDignities:reading.natalDignities,sadeSati:reading.sadeSati,moonSign:reading.moonSign}
}
export type MayaCurrentContext=ReturnType<typeof mayaCurrentContext>
