import type { SubmitEvent } from 'react'
import { text, useLocale } from '../i18n'
import Icon from '../design/Icon'
import { entryCopy } from './entry-copy'
type Props=Readonly<{busy:boolean;visible:boolean;onToggle:()=>void;onSubmit:(event:SubmitEvent<HTMLFormElement>)=>void;onRecover:()=>void}>
export default function PrivacyAccountLogin({busy,visible,onToggle,onSubmit,onRecover}:Props){
 const locale=useLocale(),entry=entryCopy(locale),t=(key:Parameters<typeof text>[1])=>text(locale,key)
 return <>
 <p className="entry-intro">{entry.intro}</p>
 <form noValidate onSubmit={onSubmit}>
  <label>{t('email')}<input name="email" type="email" autoComplete="username" inputMode="email" maxLength={254} required disabled={busy}/></label>
  <div className="password-field"><label>{t('password')}<input name="password" type={visible?'text':'password'} autoComplete="current-password" maxLength={256} required disabled={busy}/></label><button type="button" className="password-toggle" aria-label={visible?entry.hide:entry.show} aria-pressed={visible} disabled={busy} onClick={onToggle}><Icon name={visible?'eyeOff':'eye'}/></button></div>
  <button type="submit" className="primary-action" disabled={busy}>{busy?t('busy'):t('login')}</button>
 </form>
 <button type="button" className="recovery-link" disabled={busy} onClick={onRecover}>{entry.forgot}</button>
 </>
}
