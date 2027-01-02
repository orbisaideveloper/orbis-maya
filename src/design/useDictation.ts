import {useEffect,useRef,useState} from 'react'
import type {Locale} from '../i18n'
import {speechText,finalSpeechText} from './speech-text'
import {speechConstructor,type SpeechSession} from './speech-session'
const nativeErrors = {
 bn:{VOICE_PERMISSION:'মাইকের অনুমতি দিন। Settings থেকে অনুমতি পরিবর্তন করতে পারেন।',VOICE_SERVICE:'ফোনে Speech Recognition পরিষেবা চালু করুন, অথবা লিখে প্রশ্ন করুন।',VOICE_NETWORK:'ভয়েস পরিষেবার নেটওয়ার্ক সংযোগ পরীক্ষা করুন।',VOICE_LANGUAGE:'এই ভাষার ভয়েস পরিষেবা ফোনে উপলব্ধ নেই।',VOICE_CANCELLED:'ভয়েস ইনপুট বন্ধ হয়েছে।'},
 en:{VOICE_PERMISSION:'Allow microphone access in Settings.',VOICE_SERVICE:'Enable the phone speech recognition service or type your question.',VOICE_NETWORK:'Check the speech service network connection.',VOICE_LANGUAGE:'Speech recognition for this language is unavailable on this phone.',VOICE_CANCELLED:'Voice input stopped.'},
 hi:{VOICE_PERMISSION:'सेटिंग्स में माइक्रोफ़ोन की अनुमति दें।',VOICE_SERVICE:'फ़ोन की वॉइस पहचान सेवा चालू करें या प्रश्न लिखें।',VOICE_NETWORK:'वॉइस सेवा का नेटवर्क कनेक्शन जाँचें।',VOICE_LANGUAGE:'फ़ोन पर इस भाषा की वॉइस पहचान उपलब्ध नहीं है।',VOICE_CANCELLED:'वॉइस इनपुट रुक गया।'}
}
type Labels=Readonly<{error:string;unsupported:string;ready:string;listening:string}>
export function useDictation({draft,setDraft,maxLength,locale,label}:Readonly<{draft:string;setDraft:(next:string)=>void;maxLength:number;locale:Locale;label:Labels}>){
  const [listening,setListening]=useState(false),[status,setStatus]=useState('')
  const active=useRef(false),session=useRef<SpeechSession|null>(null)
  useEffect(()=>()=>{active.current=false;const current=session.current;session.current=null;current?.abort()},[locale])
  function stop(){
    active.current=false
    session.current?.stop()
    if(session.current?.native)return
    setListening(false);setStatus(label.ready)
  }
  function start(){
    const Constructor=speechConstructor()
    if(!Constructor){setStatus(label.unsupported);return}
    const SpeechConstructor=Constructor
    active.current=true
    function begin(base:string){
      const recognition=new SpeechConstructor();session.current=recognition
      let committed=base
      recognition.continuous=true;recognition.interimResults=false;recognition.lang=`${locale}-IN`
      recognition.onresult=event=>{
        if(session.current!==recognition)return
        const limit=maxLength
        const next=speechText(base,event.results,limit)
        committed=finalSpeechText(base,event.results,limit)
        setDraft(next)
      }
      recognition.onerror=event=>{
        if(session.current!==recognition||event.error==='no-speech')return
        active.current=false;setListening(false)
        const errors:Readonly<Record<string,string>>=nativeErrors[locale]
        setStatus(errors[event.error]??label.error)
      }
      recognition.onend=()=>{
        if(session.current!==recognition)return
        if(recognition.native){
          session.current=null;active.current=false;setListening(false);setStatus(label.ready)
          return
        }
        if(!active.current)return
        // A fresh session has a fresh indexed result list. Do not commit interim guesses.
        setDraft(committed)
        begin(committed)
      }
      try{recognition.start();setListening(true);setStatus(label.listening)}catch{active.current=false;setListening(false);setStatus(label.error)}
    }
    begin(draft.trim())
  }
  return {listening,status,start,stop}
}
