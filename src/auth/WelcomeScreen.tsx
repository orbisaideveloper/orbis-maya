import { useLocale } from '../i18n'
import { ui } from '../design/copy'
import LanguagePicker from '../LanguagePicker'
import { useAuth } from './store'
import { entryCopy } from './entry-copy'

const introCopy = {
 bn: { title: 'নিজেকে নতুনভাবে জানুন', kundli: 'কুণ্ডলী ও রাশি', chart: 'জন্মছক', identity: 'একই ORBIS ID · সব অ্যাপে', signin: 'সাইন ইন', signup: 'সাইন আপ', guest: 'গেস্ট হিসেবে দেখুন' },
 en: { title: 'Discover yourself anew', kundli: 'Kundli & zodiac', chart: 'Birth chart', identity: 'One ORBIS ID · across all apps', signin: 'Sign in', signup: 'Sign up', guest: 'Explore as a guest' },
 hi: { title: 'खुद को नए ढंग से जानें', kundli: 'कुंडली और राशि', chart: 'जन्मकुंडली', identity: 'एक ORBIS ID · सभी ऐप में', signin: 'साइन इन', signup: 'साइन अप', guest: 'अतिथि के रूप में देखें' },
}

export default function WelcomeScreen(){
 const locale=useLocale(),copy=ui(locale),entry=entryCopy(locale),auth=useAuth(),intro=introCopy[locale]
 return <section className="welcome-screen welcome-universe" aria-labelledby="welcome-title">
  <div className="universe-language"><LanguagePicker/></div>
  <div className="universe-content">
   <div className="universe-symbols">
    <img src="/art/welcome-zodiac.svg" alt={intro.kundli}/>
   </div>
   <div className="universe-brand">
    <p className="universe-eyebrow">ASTROLOGY · DREAMS</p>
    <h1 id="welcome-title">{copy.title}</h1>
    <p className="universe-tagline">{intro.title}</p>
   </div>
   <p className="universe-features"><span>{intro.chart}</span><span aria-hidden="true">·</span><span>{copy.dream}</span><span aria-hidden="true">·</span><span>{copy.chat}</span></p>
   <div className="universe-actions">
    <a className="universe-signin" href={auth.phase==='signed-in'?'#/':'?account-mode=login#/account'} aria-label={auth.phase==='signed-in'?entry.home:intro.signin}>{auth.phase==='signed-in'?entry.home:'Sign in'}</a>
    <a className="universe-signup" href="?account-mode=signup#/account" aria-label={intro.signup}>Sign up</a>
   </div>
   <a className="universe-guest" href="#/guest">{intro.guest} <span aria-hidden="true">›</span></a>
   <small className="universe-identity">{intro.identity}</small>
   {(import.meta.env.DEV||import.meta.env.VITE_MAYA_DESIGN_WORKSPACE==='1')&&<small className="universe-preview entry-preview">{entry.preview}</small>}
  </div>
 </section>
}
