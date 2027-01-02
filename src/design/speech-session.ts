import {Capacitor,registerPlugin} from '@capacitor/core'
import type {SpeechResult} from './speech-text'

export type SpeechSession = {
  readonly native?: boolean
  continuous:boolean; interimResults:boolean; lang:string;
  onresult:((event:{results:ArrayLike<SpeechResult>;resultIndex:number})=>void)|null;
  onend:(()=>void)|null; onerror:((event:{error:string})=>void)|null;
  start:()=>void; stop:()=>void; abort:()=>void;
}

type SpeechWindow = Window & {SpeechRecognition?:new()=>SpeechSession;webkitSpeechRecognition?:new()=>SpeechSession}
type NativeVoice = {
 recognize(options:{id:string;locale:string}):Promise<{text:string}>
 stop(options:{id:string}):Promise<void>
 abort(options:{id:string}):Promise<void>
}
const voice=registerPlugin<NativeVoice>('OrbisSpeechInput')

function failureCode(error:unknown){
 if(error&&typeof error==='object'&&'code' in error&&typeof error.code==='string')return error.code
 return 'VOICE_SERVICE'
}

/** Bridge a single native utterance to the shared editable-draft contract. */
class AndroidSpeechSession implements SpeechSession{
 readonly native=true
 continuous=false
 interimResults=false
 lang=''
 onresult:SpeechSession['onresult']=null
 onend:SpeechSession['onend']=null
 onerror:SpeechSession['onerror']=null
 private readonly id=crypto.randomUUID()
 private active=false
 private timeout:ReturnType<typeof setTimeout>|undefined

 start(){
  this.active=true
  void voice.recognize({id:this.id,locale:this.lang}).then(({text})=>{
   if(!this.active)return
   this.finish()
   this.onresult?.({results:[{isFinal:true,0:{transcript:text}}],resultIndex:0})
   this.onend?.()
  }).catch(error=>this.fail(error))
 }
 stop(){
  if(!this.active||this.timeout!==undefined)return
  // Keep Send disabled until the speech service returns its final transcript.
  this.timeout=setTimeout(()=>{
   this.abort()
   this.onend?.()
  },3000)
  void voice.stop({id:this.id}).catch(error=>{
   this.abort()
   this.onerror?.({error:failureCode(error)})
  })
 }
 abort(){
  this.finish()
  void voice.abort({id:this.id}).catch(()=>{ /* Already released by Android lifecycle. */ })
 }
 private finish(){
  this.active=false
  clearTimeout(this.timeout)
 }
 private fail(error:unknown){
  if(!this.active)return
  this.finish()
  this.onerror?.({error:failureCode(error)})
 }
}

export function speechConstructor(){
 if(Capacitor.getPlatform()==='android')return AndroidSpeechSession
 const host=window as SpeechWindow
 return host.SpeechRecognition??host.webkitSpeechRecognition
}
