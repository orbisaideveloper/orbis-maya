import {useEffect,useRef,useState} from 'react'
import {useLocale} from '../i18n'
import {deletionForUser,type DeletionReceipt} from './deletion-api'
import {fenceAstroDevice} from './device-account-fence'
import {quiesceAstroChats} from '../chat/session'
import {cleanupNativeAstro,nativeCleanupAvailable} from './native-device-cleanup'
const copy={
 en:{title:'Delete your Astro Kundli account',scope:'This request removes Astro membership and associated Astro data only. Your Central ID and other Orbis products remain. Pending is not deleted. Device copies require separate verified removal.',confirm:'I understand and request deletion of Astro data.',send:'Request account deletion',check:'Check request status',pending:'Request accepted; deletion pending.',completed:'Server deletion completed. Device data removal is not verified in this build.',clean:'Remove Astro data from this device',cleaned:'Astro data removed from this device. Other devices are not verified.',none:'No deletion request found.',error:'Request or status could not be verified. Check status before trying again.',reauth:'Sign out and sign in again, then request deletion within five minutes.'},
 bn:{title:'Astro Kundli অ্যাকাউন্ট মোছা',scope:'এই অনুরোধ শুধু Astro সদস্যপদ ও সংশ্লিষ্ট Astro ডেটা মোছার জন্য। Central ID ও অন্য Orbis অ্যাপ থাকবে। Pending মানে মোছা শেষ নয়। ডিভাইসের কপিও আলাদাভাবে যাচাই করে মুছতে হবে।',confirm:'আমি বুঝেছি এবং Astro ডেটা মোছার অনুরোধ করছি।',send:'অ্যাকাউন্ট মোছার অনুরোধ',check:'অনুরোধের অবস্থা দেখুন',pending:'অনুরোধ গৃহীত, এখনও মুছতে বাকি।',completed:'সার্ভারে মোছা শেষ। এই সংস্করণে ডিভাইসের ডেটা মোছা যাচাই হয়নি।',clean:'এই ডিভাইসের Astro ডেটা মুছুন',cleaned:'এই ডিভাইসের Astro ডেটা মুছে গেছে। অন্য ডিভাইস যাচাই হয়নি।',none:'কোনো অনুরোধ পাওয়া যায়নি।',error:'অনুরোধ বা অবস্থা যাচাই করা যায়নি। আবার চেষ্টা করার আগে অবস্থা দেখুন।',reauth:'সাইন আউট করে আবার সাইন ইন করুন, তারপর পাঁচ মিনিটের মধ্যে অনুরোধ করুন।'},
 hi:{title:'Astro Kundli खाता हटाएँ',scope:'यह अनुरोध केवल Astro सदस्यता और संबंधित Astro डेटा के लिए है। Central ID और अन्य Orbis उत्पाद सुरक्षित रहेंगे। लंबित का अर्थ हटाया नहीं है। डिवाइस की प्रतियाँ अलग से सत्यापित हटानी होंगी।',confirm:'मैं समझता हूँ और Astro डेटा हटाने का अनुरोध करता हूँ।',send:'खाता हटाने का अनुरोध',check:'अनुरोध की स्थिति',pending:'अनुरोध स्वीकार हुआ; हटाना लंबित है।',completed:'सर्वर पर हटाना पूरा हुआ। इस संस्करण में डिवाइस का डेटा हटाना सत्यापित नहीं है।',clean:'इस डिवाइस से Astro डेटा हटाएँ',cleaned:'इस डिवाइस से Astro डेटा हट गया। अन्य डिवाइस सत्यापित नहीं हैं।',none:'कोई अनुरोध नहीं मिला।',error:'अनुरोध या उसकी स्थिति सत्यापित नहीं हुई। फिर से प्रयास करने से पहले स्थिति जाँचें।',reauth:'साइन आउट करके फिर साइन इन करें और पाँच मिनट के भीतर अनुरोध करें।'}
}
function applyDeletionReceipt(userId:string,result:DeletionReceipt|null){
 if(!result)return
 fenceAstroDevice(userId,result)
 quiesceAstroChats(userId)
 window.dispatchEvent(new Event('maya-account-closure'))
}
function failureKind(error:unknown){
 return error instanceof Error&&error.message==='MAYA_REAUTH_REQUIRED'?'reauth':'error'
}
export default function DeletionPanel({userId}:Readonly<{userId:string}>){
 const c=copy[useLocale()],[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[state,setState]=useState<DeletionReceipt|null|undefined>(undefined),[failure,setFailure]=useState<'error'|'reauth'|null>(null)
 const [cleaned,setCleaned]=useState(false)
 const requestId=useRef<string|undefined>(undefined),running=useRef<AbortController|null>(null)
 useEffect(()=>()=>{running.current?.abort();running.current=null},[userId])
 async function run(submit:boolean){
  if(running.current||submit&&!confirmed)return
  if(submit&&!requestId.current)requestId.current=crypto.randomUUID()
  const controller=new AbortController();running.current=controller;setBusy(true);setFailure(null)
  const timer=setTimeout(()=>controller.abort(),15000)
  try{
   const result=await deletionForUser(userId,submit?requestId.current:undefined,controller.signal)
   if(!controller.signal.aborted&&running.current===controller){
    applyDeletionReceipt(userId,result)
    setState(result)
   }
  }catch(e){if(running.current===controller)setFailure(failureKind(e))}
  finally{clearTimeout(timer);if(running.current===controller){running.current=null;setBusy(false)}}
 }
 async function cleanup(){
  if(running.current||state?.state!=='completed')return
  const controller=new AbortController();running.current=controller;setBusy(true);setFailure(null)
  const timer=setTimeout(()=>controller.abort(),45000)
  try{
   await cleanupNativeAstro(userId,state.id,controller.signal)
   if(!controller.signal.aborted&&running.current===controller)setCleaned(true)
  }catch{if(running.current===controller)setFailure('error')}
  finally{clearTimeout(timer);if(running.current===controller){running.current=null;setBusy(false)}}
 }
 return <section aria-label={c.title}>
  <h2>{c.title}</h2><p>{c.scope}</p>
  {!state&&<><label><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>{c.confirm}</label>
  <button type="button" disabled={busy||!confirmed} onClick={()=>{void run(true)}}>{c.send}</button></>}
  <button type="button" disabled={busy} onClick={()=>{void run(false)}}>{c.check}</button>
  {state&&<output>{cleaned?c.cleaned:c[state.state]} {state.id}</output>}
  {state?.state==='completed'&&nativeCleanupAvailable()&&!cleaned&&<button type="button" disabled={busy} onClick={()=>{void cleanup()}}>{c.clean}</button>}
  {state===null&&<output>{c.none}</output>}
  {failure&&<p role="alert">{c[failure]}</p>}
 </section>
}
