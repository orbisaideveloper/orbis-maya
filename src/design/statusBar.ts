import {Capacitor,SystemBars,SystemBarsStyle,SystemBarType} from '@capacitor/core'
import type {Theme} from './theme'

/** Style only the native top bar, leaving navigation and IME insets to Capacitor. */
export async function syncStatusBar(theme:Theme){
 if(Capacitor.getPlatform()!=='android')return
 const universeHeader=document.querySelector('.astro-universe-header,.universe-home,.welcome-universe,.universe-account')
 const dark=Boolean(universeHeader)||theme!=='plain-light'
 try{
  await SystemBars.setStyle({bar:SystemBarType.StatusBar,style:dark?SystemBarsStyle.Dark:SystemBarsStyle.Light})
 }catch{
  // Cosmetic bridge failure must never interrupt navigation or sign-in.
 }
}
