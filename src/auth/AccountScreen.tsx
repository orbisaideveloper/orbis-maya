import PrivacyAccountLogin from "./PrivacyAccountLogin"
import AccountEntryForm from "./AccountEntryForm"
import { GoogleLinkAccount } from "./GoogleLinkAccount"
import {useAstroDeviceFenced} from "../privacy/use-device-account-fence"
import Safety from "../Safety"
import DeletionPanel from "../privacy/DeletionPanel"
import {deletionEnabled} from "../privacy/deletion-api"
import { OrbisIdentity } from './OrbisIdentity'
import { CommonAccountProfile } from '../profile/CommonAccountProfile'
import { useState } from 'react'
import { text, useLocale } from '../i18n'
import { authStore, useAuth } from './store'
import { isServiceIssue } from './central'
import { ui } from '../design/copy'
import Icon from '../design/Icon'
import { authRecoveryCopy, entryCopy } from './entry-copy'
import { requestRecovery,resetPassword } from './recovery'

function formText(value: FormDataEntryValue | null) {
  return typeof value === 'string' ? value : ''
}

function clearCredentials(form:HTMLFormElement,failed:boolean){
  if(!failed){form.reset();return}
  for(const input of form.querySelectorAll<HTMLInputElement>('input[name=password],input[name=confirmation]'))input.value=''
}

type EntryMessage='authFailed'|'confirmEmail'|'validation'|null
function EntryStatus({message}:Readonly<{message:EntryMessage}>) {
  const locale=useLocale()
  if(!message)return null
  if(message==='confirmEmail')return <output>{text(locale,message)}</output>
  if(message==='validation')return <p role="alert">{text(locale,message)}</p>
  const issue=authStore.getLastFailure()
  const service=isServiceIssue(issue)
  return <p role="alert">{service?authRecoveryCopy(locale).busy:text(locale,message)} <small>({issue})</small></p>
}

export default function AccountScreen({reset=false,privacyOnly=false}:Readonly<{reset?:boolean;privacyOnly?:boolean}>) {
  const locale = useLocale()
  const auth = useAuth()
  const fenced=useAstroDeviceFenced(auth.user?.id)
  const [mode, setMode] = useState<'login' | 'signup'>(()=>!privacyOnly&&new URLSearchParams(window.location.search).get('account-mode')==='signup'?'signup':'login')
  const [visible,setVisible]=useState(false)
  const [recover,setRecover]=useState(false)
  const [recoveryMessage,setRecoveryMessage]=useState('')
  const entry=entryCopy(locale),copy=ui(locale)
  const [busy, setBusy] = useState(false)
  const [logoutFailed,setLogoutFailed]=useState(false)
  const [message, setMessage] = useState<'authFailed' | 'confirmEmail' | 'validation' | null>(null)
  const t = (key: Parameters<typeof text>[1]) => text(locale, key)

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const element = event.currentTarget
    const values = new FormData(element)
    const email = formText(values.get('email')).trim()
    const password = formText(values.get('password'))
    const name = formText(values.get('name')).trim()
    if (!/^[^\s@]+@[^\s@.]+\.[^\s@]+$/.test(email) || !password ||
      (mode === 'signup' && (!name || password.length < 8 || password !== values.get('confirmation')))) {
      setMessage('validation')
      return
    }
    setBusy(true)
    setMessage(null)
    setLogoutFailed(false)
    const outcome = await authStore.submit(mode, email, password, name)
    clearCredentials(element,outcome==='failed')
    setBusy(false)
    const failureMessage=outcome === 'confirm'?'confirmEmail':'authFailed'
    setMessage(outcome === 'done'?null:failureMessage)
  }

  async function logout() {
    setLogoutFailed(false)
    setBusy(true)
    const outcome = await authStore.logout()
    setBusy(false)
    setLogoutFailed(outcome === 'failed')
    setMessage(null)
  }

  async function submitRecovery(event:React.SubmitEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy)return
    const element=event.currentTarget,values=new FormData(element)
    const email=formText(values.get('email')).trim(),password=formText(values.get('password'))
    if(reset?(password.length<8||password!==values.get('confirmation')):!/^[^\s@]+@[^\s@.]+\.[^\s@]+$/.test(email)){setMessage('validation');return}
    setBusy(true);setMessage(null);setRecoveryMessage('')
    const done=await (reset?resetPassword(password):requestRecovery(email))
    element.reset();setBusy(false)
    if(done)setRecoveryMessage(reset?entry.passwordSaved:entry.sent)
    else setMessage('authFailed')
  }

  function recoveryContent(){
    const submitLabel=reset?entry.savePassword:entry.send
    return <>
      <p>{reset?entry.newPassword:entry.recover}</p>
      {reset&&auth.phase!=='signed-in'?<output>{entry.resetLogin}</output>:<form noValidate onSubmit={event=>{void submitRecovery(event)}}>
        {reset?<><label>{entry.newPassword}<input name="password" type="password" autoComplete="new-password" maxLength={256} disabled={busy}/></label><label>{t('confirmPassword')}<input name="confirmation" type="password" autoComplete="new-password" maxLength={256} disabled={busy}/></label></>:<label>{t('email')}<input name="email" type="email" autoComplete="email" maxLength={254} disabled={busy}/></label>}
        <button type="submit" className="primary-action" disabled={busy}>{busy?t('busy'):submitLabel}</button>
      </form>}
      <button type="button" disabled={busy} onClick={()=>{setRecover(false);setMessage(null);setRecoveryMessage('');window.location.hash='/account'}}>{t('login')}</button>
    </>
  }

  function accountContent() {
    if (auth.phase === 'unconfigured') return <output>{t('unconfigured')}</output>
    if (auth.phase === 'checking') return <output>{t('checking')}</output>
    if (auth.phase === 'error') return <div role="alert"><p>{authRecoveryCopy(locale).restore}</p><button type="button" onClick={() => { void authStore.verify() }}>{t('retry')}</button></div>
    if(reset||recover)return recoveryContent()
    if (auth.phase === 'signed-in') return <>
      <p>{t('signedIn')}</p><p className="account-email">{auth.user!.email}</p>
      {!fenced&&!privacyOnly&&<><GoogleLinkAccount userId={auth.user!.id}/><OrbisIdentity key={auth.user!.id} userId={auth.user!.id} />
      <CommonAccountProfile key={`profile:${auth.user!.id}`} userId={auth.user!.id} language={locale} /></>}
      <button type="button" disabled={busy} onClick={() => { void logout() }}>{busy ? t('busy') : t('logout')}</button>
    </>
    return <PrivacyAccountLogin busy={busy} visible={visible} onToggle={()=>setVisible(!visible)} onSubmit={event=>{void submit(event)}} onRecover={()=>{setMessage(null);setRecover(true);setVisible(false)}}/>
  }

  if(auth.phase==='signed-out'&&!privacyOnly&&!reset&&!recover) return <AccountEntryForm
    mode={mode} busy={busy} onSubmit={event=>{void submit(event)}} onMode={value=>{setMode(value);setMessage(null)}}
    onRecover={()=>{setMessage(null);setRecover(true);setVisible(false)}}
    status={<EntryStatus message={message}/>}/>
  return <section className="account-screen universe-account universe-account-fallback" aria-labelledby="account-title">
    <div className="universe-account-hero" aria-hidden="true"/>
    <a className="entry-back universe-account-back" href="#/welcome" aria-label={t('back')}><Icon name="back"/></a>
    <div className="universe-account-title"><strong>{copy.title}</strong></div>
    <p className="entry-welcome">{entry.again}</p>
    <div className="glass account-crystal">
    <h1 id="account-title">{t('accountTitle')}</h1>
    {accountContent()}
    {logoutFailed&&<p role="alert">{t('authFailed')}</p>}
    {recoveryMessage&&<output className="status-message">{recoveryMessage}</output>}
    {message === 'confirmEmail' && <output>{t(message)}</output>}
    {message && message !== 'confirmEmail' && (auth.phase!=='signed-in'||recover||reset) && <p role="alert">{t(message)}</p>}
    <p className="account-boundary">{entry.identity}</p>
    <Safety/>
    {deletionEnabled()&&auth.phase==='signed-in'&&<DeletionPanel key={auth.user!.id} userId={auth.user!.id}/>}
    <a className="journey-action" href="#/">{t('back')}</a>
    </div>
  </section>
}
