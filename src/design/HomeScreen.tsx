import { useState } from 'react'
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
    <section className="dashboard-insight universe-guidance" aria-labelledby="insight-title">
      <div><h2>{home.today}</h2><h3 id="insight-title">{home.waiting}</h3><p>{home.waitingBody}</p></div>
    </section>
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
