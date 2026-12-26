import {useEffect,useState} from 'react'
import {associationEnabled,ensureAstroAssociation,type AstroAssociation} from './astro-association'
type State='checking'|'error'|AstroAssociation
export function useAstroAssociation(userId:string|undefined,skip:boolean){
 const enabled=associationEnabled()
 const active=enabled&&!!userId&&!skip
 const [state,setState]=useState<{id:string;value:State}|null>(null)
 const [attempt,retry]=useState(0)
 const key=active?userId:null
 const [previousKey,setPreviousKey]=useState(key)
 if(previousKey!==key){setPreviousKey(key);setState(null)}
 // Never associate on a deletion-only page, unsigned context or default-off build.
 useEffect(()=>{
  if(!active||!userId)return
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),20000)
  void ensureAstroAssociation(userId,controller.signal).then(value=>{
   if(!controller.signal.aborted)setState({id:userId,value})
  }).catch(()=>{if(!controller.signal.aborted)setState({id:userId,value:'error'})}).finally(()=>clearTimeout(timer))
  const onTimeout=()=>{setState({id:userId,value:'error'})}
  controller.signal.addEventListener('abort',onTimeout,{once:true})
  return ()=>{clearTimeout(timer);controller.signal.removeEventListener('abort',onTimeout);controller.abort()}
 },[userId,active,attempt])
 const value:State=active?(state?.id===userId&&state?state.value:'checking'):'associated'
 return {value,retry:()=>{setState(null);retry(x=>x+1)}}
}
