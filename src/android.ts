import { Capacitor, registerPlugin } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Network } from '@capacitor/network'
import { Share } from '@capacitor/share'
import type { SupabaseClient } from '@supabase/supabase-js'

export const android = Capacitor.getPlatform() === 'android'
const vault = registerPlugin<{
  access(options: {op: string; key: string; value?: string}): Promise<{value?: string;locked?: boolean}>
}>('SessionVault')

const mainSessionKey='orbis-maya-auth-v1'
let vaultLocked=false
export function savedSessionLocked(){return vaultLocked}

export const sessionStorageAdapter = {
  async getItem(key: string) {
    const result = await vault.access({op:'get', key})
    if(key===mainSessionKey) vaultLocked=result.locked===true
    if(result.locked===true) throw new Error('SESSION_DEVICE_LOCKED')
    return result.value ?? null
  },
  async setItem(key: string, value: string) {
    await vault.access({op:'set', key, value})
    if(key===mainSessionKey) vaultLocked=false
  },
  async removeItem(key: string) {
    await vault.access({op:'remove', key})
    if(key===mainSessionKey) vaultLocked=false
  },
}

export function customerOrigin(configured = import.meta.env.VITE_ORBIS_CUSTOMER_API_URL) {
  const value = configured || (android ? '' : 'https://orbis-admin-staging.onrender.com')
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?\/?$/i.test(value)) throw new Error('PROFILE_ENDPOINT_INVALID')
  return new URL(value).origin
}

function callback() {
  const host = import.meta.env.VITE_ASTRO_LINK_HOST
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host)) throw new Error('App Links unavailable')
  return 'https://' + host + '/auth/astro'
}

export function redirectFor(path: string) {
  return android ? callback() : window.location.origin + '/#/' + path
}

function codeFromLink(raw: string) {
  const prefix = callback() + '?code='
  const code = raw.slice(prefix.length)
  if (!raw.startsWith(prefix) || !/^[A-Za-z0-9_-]{16,256}$/.test(code)) throw new Error('Invalid return')
  return code
}

let exchanging = false
async function acceptLink(raw: string, client: SupabaseClient | null) {
  if (!client || exchanging) return
  exchanging = true
  try {
    const code = codeFromLink(raw)
    const current = await client.auth.getSession()
    if (current.error || current.data.session) throw new Error('Session conflict')
    const result = await client.auth.exchangeCodeForSession(code)
    if (result.error) throw result.error
    window.location.hash = 'redirectType' in result.data && result.data.redirectType === 'recovery' ? '/reset-password' : '/account'
  } catch {
    window.location.hash = '/account'
    window.dispatchEvent(new Event('astro-link-failed'))
  } finally {
    exchanging = false
  }
}

function back({canGoBack}: {canGoBack: boolean}) {
  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')
  if (dialog) dialog.close()
  else if (canGoBack) history.back()
  else if (window.location.hash && window.location.hash !== '#/') window.location.hash = '/'
  else void App.minimizeApp()
}

export async function connectAndroid(client: SupabaseClient | null, verify: (resuming: boolean) => Promise<void>) {
  if (!android) return
  const banner = document.createElement('output')
  banner.className = 'astro-banner'
  document.body.append(banner)
  const update = ({connected}: {connected: boolean}) => {
    banner.textContent = connected ? '' : 'Offline · Network features unavailable'
  }
  window.addEventListener('astro-link-failed', () => {
    banner.textContent = 'Sign-in link failed. Request a fresh link on this device.'
  })
  // A process started by ACTION_VIEW exposes the URI through getLaunchUrl;
  // appUrlOpen is for new intents. Reconcile the two without exchanging it twice.
  let launchUrl: string | undefined
  let latestEventUrl: string | undefined
  await App.addListener('appUrlOpen', async ({url}) => {
    latestEventUrl = url
    if (url !== launchUrl) await acceptLink(url, client)
  })
  await App.addListener('backButton', back)
  await App.addListener('appStateChange', ({isActive}) => {
    if (isActive) void verify(true)
  })
  await Network.addListener('networkStatusChange', update)
  update(await Network.getStatus())
  const launch = await App.getLaunchUrl()
  if (launch?.url) {
    launchUrl = launch.url
    if (launchUrl !== latestEventUrl) await acceptLink(launchUrl, client)
  }
}

export async function shareAndroid(text: string) {
  await Share.share({title:'Ask Maya', text})
}
