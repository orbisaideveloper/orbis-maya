import {useEffect,useRef,useState} from 'react'
import {useAuth} from '../auth/store'
import {useLocale} from '../i18n'
import {reportForUser,reportReasons,type ReportReason,type ReportState} from './report'
import type {ResponseReference} from './gateway'
const words={
 en:{reason:'Reason',reasons:['Unsafe content','Abuse','Privacy','Misleading','Other'],send:'Send report',check:'Check report status',queued:'Report received for review.',reviewed:'Report reviewed.',error:'Report or status could not be verified. You may check again.',sign:'Sign in to report this response.',privacy:'Only the response reference and selected reason are sent by default.',excerpt:'Optional short excerpt (up to 500 characters)',consent:'I consent to sending this excerpt for review.'},
 bn:{reason:'অভিযোগের কারণ',reasons:['অনিরাপদ তথ্য','অপব্যবহার','গোপনীয়তা','বিভ্রান্তিকর','অন্য'],send:'অভিযোগ পাঠান',check:'অভিযোগের অবস্থা দেখুন',queued:'অভিযোগ পর্যালোচনার জন্য গৃহীত।',reviewed:'অভিযোগ পর্যালোচনা হয়েছে।',error:'অভিযোগ বা তার অবস্থা যাচাই করা যায়নি। আবার দেখতে পারেন।',sign:'অভিযোগ পাঠাতে সাইন ইন করুন।',privacy:'সাধারণত শুধু উত্তরের রেফারেন্স ও নির্বাচিত কারণ পাঠানো হয়।',excerpt:'ঐচ্ছিক সংক্ষিপ্ত অংশ (সর্বোচ্চ 500 অক্ষর)',consent:'পর্যালোচনার জন্য এই অংশ পাঠাতে সম্মতি দিচ্ছি।'},
 hi:{reason:'कारण',reasons:['असुरक्षित सामग्री','दुरुपयोग','गोपनीयता','भ्रामक','अन्य'],send:'शिकायत भेजें',check:'स्थिति जाँचें',queued:'शिकायत समीक्षा के लिए प्राप्त हुई।',reviewed:'शिकायत की समीक्षा हुई।',error:'शिकायत या उसकी स्थिति सत्यापित नहीं हुई। फिर जाँच सकते हैं।',sign:'शिकायत करने के लिए साइन इन करें।',privacy:'डिफ़ॉल्ट रूप से केवल जवाब का संदर्भ और चुना कारण भेजा जाता है।',excerpt:'वैकल्पिक छोटा अंश (अधिकतम 500 अक्षर)',consent:'इस अंश को समीक्षा के लिए भेजने की अनुमति देता हूँ।'}
}
export default function ReportAction({reference}:Readonly<{reference:ResponseReference}>) {
 const auth=useAuth(),copy=words[useLocale()],userId=auth.phase==='signed-in'?auth.user?.id:undefined
 return userId?<ReportForm key={userId+':'+reference.responseId} userId={userId} reference={reference}/>:<p>{copy.sign}</p>
}
function ReportForm({userId,reference}:Readonly<{userId:string;reference:ResponseReference}>) {
 const copy=words[useLocale()]
 const [reason,setReason]=useState<ReportReason>('unsafe'),[state,setState]=useState<ReportState|null>(null),[failure,setFailure]=useState(false),[busy,setBusy]=useState(false)
 const [excerpt,setExcerpt]=useState(''),[consent,setConsent]=useState(false)
 const running=useRef<AbortController|null>(null)
 useEffect(()=>()=>{running.current?.abort();running.current=null},[userId,reference.responseId])
 async function run(submit:boolean){
  if(!userId||running.current)return
  const controller=new AbortController();running.current=controller;setBusy(true);setFailure(false)
  const timer=setTimeout(()=>controller.abort(),15000)
  try{
   const result=await reportForUser(userId,reference,submit?reason:undefined,controller.signal,submit&&consent&&excerpt.trim()?excerpt:undefined)
   if(!controller.signal.aborted&&running.current===controller){setState(result);setExcerpt('');setConsent(false)}
  }catch{if(running.current===controller)setFailure(true)}
  finally{clearTimeout(timer);if(running.current===controller){running.current=null;setBusy(false)}}
 }
 return <div>
  <p>{copy.privacy}</p>
  <label>{copy.reason}<select value={reason} disabled={busy||!!state} onChange={event=>setReason(event.target.value as ReportReason)}>{reportReasons.map((r,i)=><option key={r} value={r}>{copy.reasons[i]}</option>)}</select></label>
  <label>{copy.excerpt}<input value={excerpt} maxLength={500} disabled={busy||!!state} onChange={e=>{setExcerpt(e.target.value);setConsent(false)}}/></label>
  {!!excerpt.trim()&&<label><input type="checkbox" checked={consent} disabled={busy||!!state} onChange={e=>setConsent(e.target.checked)}/>{copy.consent}</label>}
  <button type="button" disabled={busy||!!state||(!!excerpt.trim()&&!consent)} onClick={()=>{void run(true)}}>{copy.send}</button>
  <button type="button" disabled={busy} onClick={()=>{void run(false)}}>{copy.check}</button>
  {state&&<output>{copy[state.state]} {state.id}</output>}
  {failure&&<p role="alert">{copy.error}</p>}
 </div>
}
