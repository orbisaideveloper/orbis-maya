import { useState,useMemo } from 'react'
import { usePhoto } from '../profile/photo'
import { text, useLocale } from '../i18n'
import { useAuth } from '../auth/store'
import { ui } from './copy'
import Icon from './Icon'
import { useProfile } from '../profile/store'
import LanguagePicker from '../LanguagePicker'
import { localizeDisplayName } from './universe/display-name'
import { homeCopy } from './universe/home-copy'
import HomeCard from './universe/HomeCard'
import {useFamily} from '../profile/family'
import {readSavedChart} from '../astro/savedChart'
import {useEvaluationTime,useCurrentReading} from '../astro/useCurrentReading'
import {planetName} from '../astro/chartReport'
import {extraCopy} from '../astro/extraCopy'
import currentCopy from '../astro/currentCopy.json'

function HomeInsight({scope}:Readonly<{scope:string|null}>){
 const locale=useLocale(),copy=ui(locale),home=homeCopy(locale)
  const family=useFamily(scope),person=family.people.find(p=>p.id===family.active)!
  const natal=useMemo(()=>readSavedChart(scope,person.id,person.profile),[scope,person.id,person.profile])
  const reading=useCurrentReading(natal,person.profile.birthLocation,useEvaluationTime())
 const topics=reading?.houses.filter(h=>h.periodLinks.some(p=>p.level===0)&&h.transitLinks.length>0).map(h=>currentCopy[locale].topics[h.house-1]).slice(0,2).join(' · ')
 let status=home.waitingBody
 if(natal)status=reading===null?extraCopy[locale].unavailable:extraCopy[locale].loading
 return <section className="dashboard-insight universe-guidance" aria-labelledby="insight-title">
  <div><h2>{home.today}</h2>{reading?<><h3 id="insight-title">{localizeDisplayName(person.profile.name,locale)} · {planetName(reading.periods.maha.lord,locale)} {extraCopy[locale].maha}</h3><p>{topics||planetName(reading.periods.antara.lord,locale)+' · '+extraCopy[locale].antara}</p></>:<><h3 id="insight-title">{home.waiting}</h3><p>{status}</p></>}<a href="#/current">{copy.analysis}</a></div>
 </section>
}
export default function HomeScreen() {
  const locale=useLocale(), auth=useAuth(), copy=ui(locale), home=homeCopy(locale)
  const {profile,scope}=useProfile()
  const localPhoto=usePhoto(scope)
  const [avatarFailed,setAvatarFailed]=useState(false)
  const metadata=auth.user?.user_metadata
  const rawAvatar=metadata?.avatar_url??metadata?.picture
  const avatar=localPhoto|| (typeof rawAvatar==='string'&&rawAvatar.startsWith('https://')&&!avatarFailed?rawAvatar:null)
  const fullName=typeof metadata?.full_name==='string'?metadata.full_name:''
  const preferredName=typeof metadata?.display_name==='string'?metadata.display_name:fullName
  const displayName=profile.name||preferredName||'ORBIS'
  const name=displayName==='ORBIS'?displayName:localizeDisplayName(displayName,locale)
  const now=new Date(), hour=now.getHours()
  let greeting=copy.evening
  if(hour<12)greeting=copy.morning
  else if(hour<17)greeting=copy.afternoon
  const date=new Intl.DateTimeFormat(`${locale}-IN`,{day:'numeric',month:'long',year:'numeric'}).format(now)
  return <section className="dashboard-home universe-home" aria-labelledby="maya-title">
    <header className="universe-hero">
      <div className="dashboard-topbar universe-topbar">
        {avatar&&<img className="dashboard-avatar universe-avatar" src={avatar} alt="" onError={()=>setAvatarFailed(true)}/>}
        <div className="universe-greeting"><span>{greeting}</span><strong title={displayName}>{name}</strong><small>{date}</small></div>
        <LanguagePicker/>
        <a href="#/notifications" className="universe-bell" aria-label={copy.notifications}><Icon name="bell"/></a>
      </div>
      <div className="universe-home-brand"><h1 id="maya-title">{copy.title}</h1><p>{home.subtitle}</p></div>
    </header>
    <HomeInsight scope={scope}/>
    <h2 className="universe-heading">{home.heading}</h2>
    <section className="dashboard-grid universe-grid" aria-label={text(locale,'experiences')}>
      <HomeCard kind="dream" title={home.dream} body={home.dreamBody} path="/dream"/>
      <HomeCard kind="astro" title={home.astro} body={home.astroBody} path="/astro"/>
      <HomeCard kind="maya" title={home.maya} body={home.mayaBody} path="/chat"/>
      <HomeCard kind="saved" title={home.saved} body={home.savedBody} path="/history"/>
      <HomeCard kind="today" title={home.daily} body={home.dailyBody} path="/today"/>
      <HomeCard kind="palm" title={home.palm} body={home.palmBody}/>
    </section>
    <p className="universe-home-note">{home.note}</p>
  </section>
}
