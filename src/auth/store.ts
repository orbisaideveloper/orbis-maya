import { android, savedSessionLocked, sessionStorageAdapter } from '../android'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { authClient } from './client'

import { CentralAuthIssue, CentralGoogleLinkRequired, exchange, type AuthIssueCode, CENTRAL_REQUEST_TIMEOUT } from './central'

type AuthState = { phase: 'checking' | 'signed-out' | 'signed-in' | 'error' | 'unconfigured'; user: User | null }
type AuthOutcome = 'done' | 'confirm' | 'failed'

async function bounded<T>(operation: PromiseLike<T>,timeout=10000): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const deadline = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('AUTH_TIMEOUT')), timeout) })
  try { return await Promise.race([operation, deadline]) } finally { clearTimeout(timer!) }
}

async function evictSession() {
  const keys = ['', '-user', '-code-verifier'].map(suffix=>'orbis-maya-auth-v1'+suffix)
  await Promise.allSettled(keys.map(async key=>{
    if (android) await sessionStorageAdapter.removeItem(key)
    else localStorage.removeItem(key)
  }))
}

async function installVerifiedSession(client:SupabaseClient,id:string,tokens:{access_token:string;refresh_token:string},signal:AbortSignal){
  const {data,error}=await client.auth.setSession(tokens)
  if(error||data.user?.id!==id||data.session?.access_token!==tokens.access_token||signal.aborted)throw new Error('SESSION_REJECTED')
  const verified=await bounded(client.auth.getUser(),CENTRAL_REQUEST_TIMEOUT)
  if(verified.error||verified.data.user?.id!==id||signal.aborted)throw new Error('SESSION_REJECTED')
  return verified.data.user
}

async function verifiedAuthState(client:SupabaseClient):Promise<AuthState>{
  const {data,error}=await bounded(client.auth.getUser(),30_000)
  if(savedSessionLocked())return {phase:'error',user:null}
  if(error&&error.name!=='AuthSessionMissingError'&&error.status!==401&&error.status!==403)return {phase:'error',user:null}
  const user=error?null:data.user
  return {phase:user?'signed-in':'signed-out',user}
}

function failureCode(error:unknown,installing:boolean):AuthIssueCode {
  if(installing)return 'AUTH-STORE'
  return error instanceof CentralAuthIssue ? error.code : 'AUTH-LOCAL'
}

async function discardInstalledSession(client:SupabaseClient) {
  try {
    if ((await bounded(client.auth.signOut({scope:'local'}))).error) await evictSession()
  } catch { await evictSession() }
}

export function createAuthStore(client: SupabaseClient | null) {
  let state: AuthState = { phase: client ? 'checking' : 'unconfigured', user: null }
  let revision = 0
  let pending: AbortController | undefined
  let installing = false
  let lastFailure:AuthIssueCode = 'AUTH-LOCAL'
  let loggingOut = false
  const listeners = new Set<() => void>()
  let stop: (() => void) | undefined
  let scheduled: ReturnType<typeof setTimeout> | undefined
  const publish = (next: AuthState) => { state = next; listeners.forEach((listener) => listener()) }

  async function verify(resuming = false) {
    if (!client || pending || installing || loggingOut) return
    const current = ++revision
    // A picker or share sheet also pauses Android. Keep the composer mounted
    // while the existing session is checked. Failure still closes protected routes.
    if (!resuming) publish({ phase: 'checking', user: null })
    let next: AuthState
    try {
      next=await verifiedAuthState(client)
    } catch { next = { phase: 'error', user: null } }
    if (current === revision) publish(next)
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    if (client && !stop) {
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        if (installing || loggingOut) return
        ++revision
        clearTimeout(scheduled)
        if (!session) publish({ phase: savedSessionLocked()?'error':'signed-out', user: null })
        else {
          const sameAccount=state.phase==='signed-in'&&session.user?.id===state.user?.id
          if(!sameAccount)publish({ phase: 'checking', user: null })
          scheduled = setTimeout(() => { void verify(sameAccount) }, 0)
        }
      })
      stop = () => data.subscription.unsubscribe()
      void verify()
    }
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) {
        ++revision
        clearTimeout(scheduled)
        stop?.()
        stop = undefined
      }
    }
  }

  function authenticate(input:Extract<Parameters<typeof exchange>[1],{mode:'login'|'signup'}>,cancel?:AbortSignal):Promise<'done'|'failed'>
  function authenticate(input:Extract<Parameters<typeof exchange>[1],{mode:'google'}>,cancel?:AbortSignal):Promise<'done'|'failed'|'link-required'>
  async function authenticate(input:Parameters<typeof exchange>[1],cancel?:AbortSignal): Promise<'done'|'failed'|'link-required'> {
    if (!client || pending || loggingOut) return 'failed'
    const controller = new AbortController()
    pending = controller
    const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(180000),...(cancel?[cancel]:[])])
    try {
      const {id,...tokens} = await exchange(client,input,signal)
      signal.throwIfAborted()
      ++revision
      clearTimeout(scheduled)
      installing = true
      const user = await installVerifiedSession(client,id,tokens,signal)
      publish({phase:'signed-in',user})
      return 'done'
    } catch (error) {
      if (!installing&&error instanceof CentralGoogleLinkRequired) return 'link-required'
      lastFailure = failureCode(error,installing)
      if (installing) { await discardInstalledSession(client); publish({phase:'error',user:null}) }
      return 'failed'
    } finally {
      installing = false
      pending = undefined
    }
  }

  function submit(mode: 'login' | 'signup', email: string, password: string, name: string): Promise<AuthOutcome> {
    return authenticate({mode,identifier:email,password,name})
  }

  async function logout(): Promise<AuthOutcome> {
    if (!client || loggingOut) return 'failed'
    pending?.abort()
    if (installing) return 'failed'
    loggingOut = true
    ++revision
    clearTimeout(scheduled)
    publish({ phase: 'checking', user: null })
    try {
      const { error } = await bounded(client.auth.signOut({ scope: 'local' }))
      if (error) throw error
      publish({ phase: 'signed-out', user: null })
      return 'done'
    } catch {
      // Remote revocation failed. Never claim success. Evict only this install's
      // auth records, preserving saved conversations, charts and profiles.
      await evictSession()
      publish({ phase: 'error', user: null })
      return 'failed'
    } finally { loggingOut = false }
  }

  return { authenticate, subscribe, getSnapshot: () => state, getLastFailure:()=>lastFailure, verify, submit, logout }
}

export const authStore = createAuthStore(authClient)
export function useAuth() { return useSyncExternalStore(authStore.subscribe, authStore.getSnapshot) }
