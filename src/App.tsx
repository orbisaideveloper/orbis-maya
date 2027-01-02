import { lazy, Suspense, useEffect, useRef, useSyncExternalStore } from 'react'
import RouteBoundary from './RouteBoundary'
import ScreenState from './ScreenState'
import { destinations, readLocation, subscribeToLocation, readLastPage, rememberLastPage } from './navigation'
import { text, useLocale,type Locale } from './i18n'
import { useAuth } from './auth/store'
import {useAstroDeviceFenced} from './privacy/use-device-account-fence'
import {useAstroAssociation} from './auth/use-astro-association'
import AccountScreen from './auth/AccountScreen'
import WelcomeScreen from './auth/WelcomeScreen'
import ProfilePanel from './profile/ProfilePanel'
import FeatureScreen from './FeatureScreen'
import HomeScreen from './design/HomeScreen'
import currentCopy from './astro/currentCopy.json'
import GuestScreen from './design/GuestScreen'
import DesignScreen from './design/DesignScreen'
import BottomNav from './design/BottomNav'
import Icon from './design/Icon'
import LanguagePicker from './LanguagePicker'
import ChatTools from './chat/ChatTools'
import { useTheme } from './design/theme'
import {syncStatusBar} from './design/statusBar'
import { ui, features } from './design/copy'
import './App.css'
import './design/universe/welcome.css'
import './design/universe/language.css'
import './design/universe/home.css'
import './design/universe/account.css'
const DreamScreen=lazy(()=>import('./DreamScreen'))
const ChatScreen=lazy(()=>import('./ChatScreen'))
const HistoryScreen=lazy(()=>import('./HistoryScreen'))
const PersonalToday=lazy(()=>import('./astro/DailyScreens'))
const DailyPanchangaScreen=lazy(()=>import('./astro/DailyScreens').then(m=>({default:m.DailyPanchangaScreen})))
const Workspace=lazy(()=>import('./design/Workspace'))

type ScreenAuth=ReturnType<typeof useAuth>
type ScreenCopy=ReturnType<typeof ui>
const authenticatedPaths=new Set(['/dream','/astro','/chat','/history','/profile','/current','/today'])
function routeTitle(path:string,locale:Locale,copy:ScreenCopy){
 const destination=destinations.find(item=>item.path===path)
 if(destination)return text(locale,`${destination.key}Title`)
 switch(path){
  case '/profile':return copy.profile
  case '/today':return currentCopy[locale].panchang
  case '/current':return currentCopy[locale].today
  case '/notifications':return copy.notifications
  case '/workspace':return copy.workspace
  case '/welcome':return copy.title
  case '/guest':return copy.title
  case '/reset-password':return text(locale,'accountTitle')
  default:return text(locale,'notFound')
 }
}
function headerLabel(path:string,locale:Locale,copy:ScreenCopy){
 if(path==='/profile')return copy.profile
 const feature=features.find(item=>item.path===path)
 if(feature)return copy[feature.key]
 if(path==='/notifications')return copy.notifications
 if(path==='/workspace')return copy.workspace
 return text(locale,'account')
}
function homeScreen(auth:ScreenAuth,preview:boolean){
 if(preview||auth.phase==='signed-in')return <HomeScreen/>
 if(auth.phase==='error')return <AccountScreen/>
 return <WelcomeScreen/>
}
function dailyScreen(path:string,auth:ScreenAuth){
 if(path==='/today')return <DailyPanchangaScreen key={auth.user?.id??'preview'}/>
 return <PersonalToday key={auth.user?.id??'preview'}/>
}
function routeScreen(path:string,preview:boolean,auth:ScreenAuth){
 if(preview&&['/dream','/astro','/chat','/history'].includes(path))return <DesignScreen path={path} preview/>
 if(authenticatedPaths.has(path)&&auth.phase!=='signed-in'&&!preview)return <AccountScreen/>
 switch(path){
  case '/':return homeScreen(auth,preview)
  case '/welcome':return <WelcomeScreen/>
  case '/guest':return <GuestScreen/>
  case '/dream':return <DreamScreen key={auth.user!.id} userId={auth.user!.id}/>
  case '/history':return <HistoryScreen key={auth.user!.id} userId={auth.user!.id}/>
  case '/chat':return <ChatScreen key={auth.user!.id} userId={auth.user!.id}/>
  case '/astro':case '/settings':return <FeatureScreen path={path}/>
  case '/profile':return <ProfilePanel/>
  case '/today':case '/current':return dailyScreen(path,auth)
  case '/notifications':return <DesignScreen path={path}/>
  case '/delete-account':return <AccountScreen key={path} privacyOnly/>
  case '/account':return <AccountScreen key={path}/>
  case '/reset-password':return <AccountScreen key={path} reset/>
  case '/workspace':return <Workspace/>
  default:return <ScreenState kind="not-found"/>
 }
}

function frameClasses(path:string,theme:string,account:boolean,welcome:boolean){
 return ['maya-shell',`theme-${theme}`,path==='/workspace'?'workspace-shell':'',account||welcome?'entry-shell':'',(path==='/chat'||path==='/dream')&&!account?'conversation-shell':''].join(' ')
}
function useAuthRedirect(phase:ScreenAuth['phase'],path:string){
  const previousPhase=useRef(phase)
  useEffect(()=>{
    const loggedOut=previousPhase.current==='signed-in'&&phase==='signed-out'
    const loggedIn=phase==='signed-in'&&(path==='/welcome'||(path==='/account'&&previousPhase.current==='signed-out'))
    if(phase==='signed-in'||phase==='signed-out')previousPhase.current=phase
    if(!loggedOut&&!loggedIn)return
    const url=new URL(window.location.href)
    url.searchParams.delete('account-mode')
    if(loggedOut){url.searchParams.delete('maya-design');url.hash='/account'}
    else url.hash='/'
    window.history.replaceState(null,'',url)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  },[phase,path])
 }
function associationScreen(association:ReturnType<typeof useAstroAssociation>,auth:ScreenAuth,path:string,preview:boolean,fenced:boolean,locale:Locale){
 if(association.value==='closed')return <AccountScreen key={auth.user?.id} privacyOnly/>
 if(association.value==='checking')return <ScreenState kind="loading"/>
 if(association.value==='error'){
  const notice={bn:'Astro অ্যাকাউন্ট যাচাই করা যায়নি। আবার চেষ্টা করুন।',en:'Astro account association could not be verified. Try again.',hi:'Astro खाता संबंध सत्यापित नहीं हुआ। फिर प्रयास करें।'}[locale]
  return <div role="alert"><p>{notice}</p><button type="button" onClick={association.retry}>{text(locale,'retry')}</button><a href="#/delete-account">{text(locale,'account')}</a></div>
 }
 if(fenced&&!preview&&!['/account','/delete-account'].includes(path))return <AccountScreen key={auth.user?.id}/>
 return routeScreen(path,preview,auth)
}
function frameViews(path:string,auth:ScreenAuth,preview:boolean,associationBlocked:boolean,fenced:boolean){
  const accountView=associationBlocked||fenced||path==='/delete-account'||path==='/account'||path==='/reset-password'||(!preview&&authenticatedPaths.has(path)&&auth.phase!=='signed-in')
  const welcomeView=path==='/welcome'||path==='/guest'||(path==='/'&&!preview&&auth.phase!=='signed-in')
  return {accountView,welcomeView}
}
function useLastPage(auth:ScreenAuth,path:string,preview:boolean,blocked:boolean){
 const bareLaunch=useRef(window.location.pathname==='/'&&!window.location.hash&&!window.location.search)
 useEffect(()=>{
  if(preview||auth.phase==='signed-out'||auth.phase==='unconfigured'){bareLaunch.current=false;return}
  if(auth.phase!=='signed-in'||!auth.user||blocked)return
  if(bareLaunch.current){
   bareLaunch.current=false
   // Only a bare launch may resume; explicit links and recovery routes take priority.
   if(path==='/'&&!window.location.hash){
    const next=readLastPage(auth.user.id)
    if(next!=='/'){
     window.history.replaceState(null,'','#'+next)
     window.dispatchEvent(new HashChangeEvent('hashchange'))
     return
    }
   }
  }
  rememberLastPage(auth.user.id,path)
 },[auth.phase,auth.user,path,preview,blocked])
}
function universeTitle(path:string,locale:Locale,copy:ScreenCopy,pageLabel:string){
 if(path==='/astro')return ({bn:'জ্যোতিষ ও জন্মকুণ্ডলী',hi:'ज्योतिष और जन्मकुंडली',en:'Astrology & Kundli'})[locale]
 if(path==='/today'||path==='/current')return routeTitle(path,locale,copy)
 if(path==='/history')return ({bn:'সংরক্ষিত বিশ্লেষণ',en:'Saved analyses',hi:'सहेजे गए विश्लेषण'})[locale]
 return pageLabel
}
function ShellHeader({path,auth,preview,hidden,pageLabel,locale,copy}:Readonly<{path:string;auth:ScreenAuth;preview:boolean;hidden:boolean;pageLabel:string;locale:Locale;copy:ScreenCopy}>){
 if(hidden||path==='/')return null
 if(path==='/workspace')return <header className="app-header crystal-header"><a href="#/" className="icon-button" aria-label={text(locale,'back')}><Icon name="back"/></a><img src="/art/welcome-zodiac.svg" alt=""/><div className="header-brand"><strong>{copy.title}</strong><small>{pageLabel}</small></div><a href="#/notifications" className="icon-button" aria-label={copy.notifications}><Icon name="bell"/></a></header>
 const title=universeTitle(path,locale,copy,pageLabel)
 return <header className={`crystal-header astro-universe-header ${['/chat','/dream'].includes(path)?'astro-universe-compact':'astro-universe-hero'}`}><a href="#/" className="astro-header-back" aria-label={text(locale,'back')}><Icon name="back"/></a><strong>{title}</strong><LanguagePicker/>
 {path==='/chat'&&auth.phase==='signed-in'&&!preview?<ChatTools key={auth.user!.id} userId={auth.user!.id}/>:['/dream','/history','/settings','/profile','/notifications'].includes(path)&&<a href="#/notifications" className="astro-header-back" aria-label={copy.notifications}><Icon name="bell"/></a>}</header>
}
function sessionChecking(auth:ScreenAuth,preview:boolean,path:string){
 return !preview&&auth.phase==='checking'&&!['/reset-password','/delete-account','/account'].includes(path)
}
function astroFrame(path:string,theme:string,account:boolean,welcome:boolean){
 const classes=frameClasses(path,theme,account,welcome)
 return path!=='/'&&path!=='/workspace'&&!account&&!welcome?classes+' astro-universe-shell':classes
}
export default function App() {
  const locale=useLocale(),auth=useAuth(),theme=useTheme(),copy=ui(locale)
  const path=useSyncExternalStore(subscribeToLocation,readLocation)
  const main=useRef<HTMLElement>(null)
  useAuthRedirect(auth.phase,path)
  const workspaceEnabled=import.meta.env.DEV || import.meta.env.VITE_MAYA_DESIGN_WORKSPACE==='1'
  const preview=workspaceEnabled&&new URLSearchParams(window.location.search).get('maya-design')==='1'
  useEffect(()=>{
    const title=routeTitle(path,locale,copy)
    document.title=`Astro Kundli · ${title}`
    document.documentElement.lang=locale
    document.documentElement.dataset.theme=theme
    document.documentElement.scrollTop=0
    document.body.scrollTop=0
    main.current?.focus()
  },[path,locale,theme,copy])
  const pageLabel=headerLabel(path,locale,copy)
  const fenced=useAstroDeviceFenced(auth.user?.id)
  const association=useAstroAssociation(auth.phase==='signed-in'?auth.user?.id:undefined,fenced||preview||path==='/delete-account')
  const associationBlocked=association.value!=='associated'
  useLastPage(auth,path,preview,fenced||associationBlocked)
 const verifying=sessionChecking(auth,preview,path)
 const screen=verifying?<ScreenState kind="loading"/>:associationScreen(association,auth,path,preview,fenced,locale)
  const {accountView,welcomeView}=frameViews(path,auth,preview,associationBlocked||verifying,fenced)
  useEffect(()=>{void syncStatusBar(theme)},[path,theme,accountView,welcomeView,auth.phase])
  return <div className={astroFrame(path,theme,accountView,welcomeView)}>
    <button className="skip-link" type="button" onClick={()=>main.current!.focus()}>{text(locale,'skip')}</button>
    <ShellHeader path={path} auth={auth} preview={preview} hidden={accountView||welcomeView} pageLabel={pageLabel} locale={locale} copy={copy}/>
    <main id="maya-content" ref={main} tabIndex={-1}><RouteBoundary key={path}><Suspense fallback={<ScreenState kind="loading"/>}>{screen}</Suspense></RouteBoundary></main>
    {path!=='/workspace'&&!accountView&&!welcomeView&&<BottomNav path={path}/>}
  </div>
}
