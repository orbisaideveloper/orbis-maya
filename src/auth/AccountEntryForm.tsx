import { useRef, useState, type SubmitEvent, type ReactNode } from 'react'
import { text, useLocale } from '../i18n'
import LanguagePicker from '../LanguagePicker'
import Safety from '../Safety'
import Icon from '../design/Icon'
import { GoogleAccountButton } from './GoogleAccountButton'
import { entryCopy } from './entry-copy'

const copy={
  bn:{namePlaceholder:'আপনার সম্পূর্ণ নাম',passwordPlaceholder:'আপনার পাসওয়ার্ড',newPasswordPlaceholder:'অন্তত ৮টি অক্ষর',confirmPlaceholder:'পাসওয়ার্ড নিশ্চিত করুন',login:'একই ORBIS ID দিয়ে এগিয়ে যান',signup:'একটি ORBIS ID তৈরি করুন',or:'অথবা',newUser:'নতুন ব্যবহারকারী?',existing:'আগেই অ্যাকাউন্ট আছে?',confirmShow:'দ্বিতীয় পাসওয়ার্ড দেখান',confirmHide:'দ্বিতীয় পাসওয়ার্ড লুকোন'},
  en:{namePlaceholder:'Your full name',passwordPlaceholder:'Your password',newPasswordPlaceholder:'At least 8 characters',confirmPlaceholder:'Confirm password',login:'Continue with your ORBIS ID',signup:'Create one ORBIS ID',or:'or',newUser:'New user?',existing:'Already have an account?',confirmShow:'Show confirmation password',confirmHide:'Hide confirmation password'},
  hi:{namePlaceholder:'आपका पूरा नाम',passwordPlaceholder:'आपका पासवर्ड',newPasswordPlaceholder:'कम से कम 8 अक्षर',confirmPlaceholder:'पासवर्ड की पुष्टि करें',login:'एक ही ORBIS ID से आगे बढ़ें',signup:'एक ORBIS ID बनाएं',or:'या',newUser:'नए उपयोगकर्ता?',existing:'पहले से खाता है?',confirmShow:'दूसरा पासवर्ड दिखाएं',confirmHide:'दूसरा पासवर्ड छिपाएं'},
}
type Mode='login'|'signup'
type Props=Readonly<{mode:Mode;busy:boolean;onSubmit:(event:SubmitEvent<HTMLFormElement>)=>void;onMode:(mode:Mode)=>void;onRecover:()=>void;status:ReactNode}>
type FieldProps=Readonly<{name:'password'|'confirmation';label:string;placeholder:string;busy:boolean;signup:boolean;show:string;hide:string}>
function PasswordField({name,label,placeholder,busy,signup,show,hide}:FieldProps){
  const [visible,setVisible]=useState(false)
  return <div className="password-field universe-password">
    <label>{label}<input name={name} placeholder={placeholder} type={visible?'text':'password'} autoComplete={signup?'new-password':'current-password'} maxLength={256} required disabled={busy}/></label>
    <button type="button" className="password-toggle" aria-label={visible?hide:show} aria-pressed={visible} disabled={busy} onClick={()=>setVisible(!visible)}><Icon name={visible?'eyeOff':'eye'}/></button>
  </div>
}
export default function AccountEntryForm({mode,busy,onSubmit,onMode,onRecover,status}:Props){
  const locale=useLocale(),words=copy[locale],entry=entryCopy(locale),signup=mode==='signup'
  const form=useRef<HTMLFormElement>(null),t=(key:Parameters<typeof text>[1])=>text(locale,key)
  const alternate=signup?'login':'signup'
  const submitLabel=signup?'Sign up':'Sign in'
  return <section className={`account-screen universe-account universe-account-${mode}`} aria-labelledby="account-title">
    <div className="universe-account-hero" aria-hidden="true"/>
    <a className="entry-back universe-account-back" href="#/welcome" aria-label={t('back')}><Icon name="back"/></a>
    <div className="universe-account-language"><LanguagePicker/></div>
    <div className="universe-account-title">
      <strong>Astro Kundli</strong><h1 id="account-title">{signup?'Sign up':'Sign in'}</h1><p>{words[mode]}</p>
    </div>
    <div className="universe-account-content">
      <form ref={form} key={mode} noValidate onSubmit={onSubmit}>
        {signup&&<label>{t('name')}<input name="name" placeholder={words.namePlaceholder} autoComplete="name" maxLength={120} required disabled={busy}/></label>}
        <label>{t('email')}<input name="email" placeholder="name@example.com" type="email" autoComplete={signup?'email':'username'} inputMode="email" maxLength={254} required disabled={busy}/></label>
        <PasswordField name="password" placeholder={signup?words.newPasswordPlaceholder:words.passwordPlaceholder} label={t('password')} busy={busy} signup={signup} show={entry.show} hide={entry.hide}/>
        {signup&&<PasswordField name="confirmation" placeholder={words.confirmPlaceholder} label={t('confirmPassword')} busy={busy} signup show={words.confirmShow} hide={words.confirmHide}/>}
        {!signup&&<button type="button" className="universe-forgot" disabled={busy} onClick={onRecover}>{entry.forgot}</button>}
        <button type="submit" className="primary-action" aria-label={busy?t('busy'):t(mode)} disabled={busy}>{busy?t('busy'):submitLabel}</button>
      </form>
      {status}
      <div className="universe-divider">{words.or}</div>
      <div className="universe-google"><GoogleAccountButton/></div>
      <p className="universe-cross">{signup?words.existing:words.newUser} <button type="button" aria-label={t(alternate)} disabled={busy} onClick={()=>{form.current?.reset();onMode(alternate)}}>{signup?'Sign in':'Sign up'}</button></p>
    </div>
    <footer className="universe-auth-footer"><Safety/></footer>
  </section>
}
