import { registerPlugin } from '@capacitor/core'
import { useEffect, useRef, useState } from 'react'
import { android } from '../android'
import { text, useLocale } from '../i18n'
import { CentralAuthIssue, isServiceIssue,centralConfigured, type AuthIssueCode } from './central'
import { authStore } from './store'
import { authRecoveryCopy } from './entry-copy'

interface IdentityServices {
  initialize(input: { client_id: string; nonce: string; callback: (response: { credential?: string }) => void }): void
  renderButton(target: HTMLElement, options: { theme: 'outline'; text: 'continue_with'; width?: number }): void
}

function identityServices() {
  return (window as Window & { google?: { accounts?: { id?: IdentityServices } } }).google?.accounts?.id
}

let script: Promise<IdentityServices> | undefined
function loadGoogle() {
  if (identityServices()) return Promise.resolve(identityServices()!)
  script ??= new Promise<IdentityServices>((resolve, reject) => {
    const tag = document.createElement('script')
    tag.src = 'https://accounts.google.com/gsi/client'
    tag.async = true
    tag.onload = () => {
      const api = identityServices()
      if (api) resolve(api)
      else reject(new Error('Google Identity Services unavailable'))
    }
    tag.onerror = () => { tag.remove(); reject(new Error('Google Identity Services unavailable')) }
    document.head.append(tag)
  }).catch(error => { script = undefined; throw error })
  return script
}

const nativeGoogle = registerPlugin<{
  cancel(input: { nonce: string }): Promise<void>
  choose(input: { clientId: string; nonce: string }): Promise<{ idToken: string }>
}>('OrbisGoogleIdentity')


const linkNotice={
  bn:'এই Google অ্যাকাউন্ট আগে যুক্ত না থাকলে, পুরোনো ORBIS ID-তে পাসওয়ার্ড দিয়ে ঢুকে Google যুক্ত করুন। নতুন ID তৈরি করবেন না।',
  en:'If this Google account is not linked, sign in with your existing ORBIS ID and link Google there. Do not create another ID.',
  hi:'यदि यह Google खाता जुड़ा नहीं है, अपनी पुरानी ORBIS ID से साइन इन करके Google जोड़ें। नई ID न बनाएं।',
}
const labels = {
  en:['Continue with Google','Link Google to this account','Google linked','Cancel'],
  bn:['Google দিয়ে এগিয়ে যান','এই অ্যাকাউন্টে Google যুক্ত করুন','Google যুক্ত হয়েছে','বাতিল'],
  hi:['Google से आगे बढ़ें','इस खाते से Google जोड़ें','Google जुड़ गया','रद्द करें'],
}

type GoogleChoice=Readonly<{clientId:string;nonceDigest:string}>
type ResolveProof=(value:string)=>void
type RejectProof=(reason:unknown)=>void
function nativePickerFailure(error:unknown){
  const message=typeof error==='object'&&error!==null&&'message' in error?error.message:null
  switch(message){
    case 'AUTH-GOOGLE-CANCELLED': return new CentralAuthIssue('AUTH-GOOGLE-CANCELLED')
    case 'AUTH-GOOGLE-CONFIG': return new CentralAuthIssue('AUTH-GOOGLE-CONFIG')
    case 'AUTH-GOOGLE-NO-ACCOUNT': return new CentralAuthIssue('AUTH-GOOGLE-NO-ACCOUNT')
    default: return new CentralAuthIssue('AUTH-PICKER')
  }
}
function chooseNativeProof(choice:GoogleChoice,signal:AbortSignal,onAbort:()=>void,resolve:ResolveProof,reject:RejectProof){
  nativeGoogle.choose({clientId:choice.clientId,nonce:choice.nonceDigest})
    .then(value=>resolve(value.idToken)).catch(error=>reject(nativePickerFailure(error))).finally(()=>signal.removeEventListener('abort',onAbort))
}
function chooseWebProof(container:HTMLElement,choice:GoogleChoice,signal:AbortSignal,resolve:ResolveProof,reject:RejectProof){
  loadGoogle().then(api=>{
    signal.throwIfAborted()
    api.initialize({client_id:choice.clientId,nonce:choice.nonceDigest,callback:response=>resolve(response.credential??'')})
    api.renderButton(container,{theme:'outline',text:'continue_with'})
  }).catch(reject)
}
function chooseGoogleProof(container:HTMLElement,choice:GoogleChoice,signal:AbortSignal){
  return new Promise<string>((resolve,reject)=>{
    signal.throwIfAborted()
    const abort=()=>{
      if(android)void nativeGoogle.cancel({nonce:choice.nonceDigest}).catch(()=>undefined)
      reject(new Error('Cancelled'))
    }
    signal.addEventListener('abort',abort,{once:true})
    if(android)chooseNativeProof(choice,signal,abort,resolve,reject)
    else chooseWebProof(container,choice,signal,resolve,reject)
  })
}
export function GoogleAccountButton({linkId,onLinked}:Readonly<{linkId?:string;onLinked?:()=>void}>) {
  const locale = useLocale()
  const target = useRef<HTMLDivElement>(null)
  const active = useRef<AbortController | null>(null)
  const [status,setStatus] = useState<'idle'|'busy'|'done'|'failed'|'link-required'>('idle')
  const [failure,setFailure]=useState<AuthIssueCode>('AUTH-LOCAL')
  useEffect(()=>()=>active.current?.abort(),[linkId])
  if (!centralConfigured()) return null

  async function start() {
    const container = target.current!
    const controller = new AbortController()
    active.current = controller
    setStatus('busy')
    const result = await authStore.authenticate({mode:'google',linkId,
      choose:(choice,signal)=>chooseGoogleProof(container,choice,signal)},controller.signal)
    container.replaceChildren()
    if(result==='failed')setFailure(authStore.getLastFailure())
    active.current = null
    setStatus(controller.signal.aborted?'idle':result)
    if(!controller.signal.aborted && result==='done')onLinked?.()
  }

  let labelIndex=0
  if(status==='busy')labelIndex=3
  else if(linkId)labelIndex=1
  return <>
    <button type="button" onClick={()=>active.current?active.current.abort():void start()}>
      {labels[locale][labelIndex]}
    </button>
    <div ref={target}/>
    {status==='link-required'&&<output>{linkNotice[locale]}</output>}
    {status==='failed'&&<output>{isServiceIssue(failure)?authRecoveryCopy(locale).busy:text(locale,'authFailed')} <small>({failure})</small></output>}
    {linkId&&status==='done'&&!onLinked&&<output>{labels[locale][2]}</output>}
  </>
}
