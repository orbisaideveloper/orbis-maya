import { useEffect, useState } from 'react'
import { useLocale } from '../i18n'
import { authClient } from './client'
import { centralConfigured, CENTRAL_REQUEST_TIMEOUT, readGoogleLinked } from './central'
import { GoogleAccountButton } from './GoogleAccountButton'

const copy={
  en:{checking:'Checking Google link…',linked:'Google linked',failed:'Google link status unavailable',retry:'Check Google link again'},
  bn:{checking:'Google সংযোগ যাচাই হচ্ছে…',linked:'Google যুক্ত হয়েছে',failed:'Google সংযোগের অবস্থা জানা যাচ্ছে না',retry:'Google সংযোগ আবার যাচাই করুন'},
  hi:{checking:'Google लिंक की जाँच हो रही है…',linked:'Google जुड़ गया',failed:'Google लिंक की स्थिति उपलब्ध नहीं है',retry:'Google लिंक फिर जाँचें'},
}
const loadStatus=(userId:string,signal:AbortSignal)=>readGoogleLinked(authClient,userId,signal)
type Status='checking'|'linked'|'unlinked'|'failed'
function LinkStatus({userId,load}:Readonly<{userId:string;load:typeof loadStatus}>){
  const locale=useLocale()
  const labels=copy[locale]
  const [status,setStatus]=useState<Status>('checking')
  const [attempt,setAttempt]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    const deadline=setTimeout(()=>{controller.abort();setStatus('failed')},CENTRAL_REQUEST_TIMEOUT)
    void load(userId,controller.signal).then(linked=>{
      if(!controller.signal.aborted)setStatus(linked?'linked':'unlinked')
    }).catch(()=>{
      if(!controller.signal.aborted)setStatus('failed')
    }).finally(()=>clearTimeout(deadline))
    return ()=>{clearTimeout(deadline);controller.abort()}
  },[userId,load,attempt])
  const refresh=()=>{setStatus('checking');setAttempt(value=>value+1)}
  if(status==='checking')return <output>{labels.checking}</output>
  if(status==='linked')return <output>{labels.linked}</output>
  if(status==='failed')return <><output>{labels.failed}</output><button type="button" onClick={refresh}>{labels.retry}</button></>
  return <GoogleAccountButton linkId={userId} onLinked={refresh}/>
}

export function GoogleLinkAccount({userId,load=loadStatus}:Readonly<{userId:string;load?:typeof loadStatus}>){
  if(!centralConfigured())return null
  return <LinkStatus key={userId} userId={userId} load={load}/>
}
