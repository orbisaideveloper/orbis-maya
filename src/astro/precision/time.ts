import {earthOrientationAt,taiMinusUtc} from '../chartTime'
import {eopStart,eopSha256} from '../earthOrientation'
import historical from './historic-delta-t.json'
const day=86400000
const epoch=Date.parse('2000-01-01T12:00:00Z')
const leapStart=Date.parse('1972-01-01T00:00:00Z')
const orientationStart=(eopStart-40587)*day
// Derived from Skyfield 1.55 historic Delta-T model (see license).
// Before 1972 civil labels are interpreted as historical UT1 approximations.
export function historicDeltaT(ut1:number):number{
 const position=(ut1-historical.startUt1Days)/historical.stepDays
 const i=Math.floor(position)
 if(!Number.isFinite(position)||i<0||i+1>=historical.values.length)throw new Error('HISTORIC_TIME_OUT_OF_RANGE')
 const f=position-i
 return (historical.values[i]*(1-f)+historical.values[i+1]*f)/historical.scale
}
export function precisionTime(utc:string){
 const stamp=Date.parse(utc)
 if(!Number.isFinite(stamp))throw new Error('INVALID_TIME')
 const label=(stamp-epoch)/day
 if(stamp<leapStart)return {tt:label+historicDeltaT(label)/86400,ut:label,policy:'Historical UT1 approximation; Skyfield 1.55 Delta-T model. Civil time uncertainty applies.'}
 const tt=label+(taiMinusUtc(stamp)+32.184)/86400
 if(stamp<orientationStart){
  let ut=label
  for(let i=0;i<3;i++)ut=tt-historicDeltaT(ut)/86400
  return {tt,ut,policy:'UTC/TT leap seconds; historical Delta-T estimate for UT1.'}
 }
 const eop=earthOrientationAt(utc)
 return {tt,ut:label+eop.seconds/86400,policy:eop.quality+'; UTC/TT leap seconds; DUT1 '+eop.seconds.toFixed(7)+'s; IERS snapshot '+eopSha256.slice(0,12)}
}
