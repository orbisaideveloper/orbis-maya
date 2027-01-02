import {useEffect,useState} from 'react'
import type {BirthChart} from './calculate'
import type {BirthLocation} from './birth'
import {readCurrent,type CurrentReading} from './currentReading'
export function useEvaluationTime(){
 const [instant,setInstant]=useState(Date.now)
 useEffect(()=>{
  const refresh=()=>setInstant(Date.now())
  const timer=window.setInterval(refresh,60_000)
  window.addEventListener('focus',refresh)
  document.addEventListener('visibilitychange',refresh)
  return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
 },[])
 return instant
}
export function useCurrentReading(chart:BirthChart|null,location:BirthLocation|undefined,instant:number){
 const [state,setState]=useState<{chart:BirthChart;instant:number;reading:CurrentReading|null}|null>(null)
 useEffect(()=>{
  if(!chart||!location)return
  let active=true
  void readCurrent(chart,instant,location).then(reading=>{if(active)setState({chart,instant,reading})}).catch(()=>{if(active)setState({chart,instant,reading:null})})
  return ()=>{active=false}
 },[chart,location,instant])
 if(state?.chart!==chart||state.instant!==instant)return undefined
 return state.reading
}
