import {requireAstroDeviceWritable} from './privacy/device-account-fence'
export const destinations = [
  { path: '/', key: 'home' },
  { path: '/dream', key: 'dream' },
  { path: '/astro', key: 'astro' },
  { path: '/chat', key: 'chat' },
  { path: '/history', key: 'history' },
  { path: '/settings', key: 'settings' },
  { path: '/account', key: 'account' },
] as const

export function subscribeToLocation(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function readLocation() {
  return window.location.hash.slice(1) || (window.location.pathname==='/delete-account'?'/delete-account':'/')
}

const resumablePaths = new Set(['/', '/dream', '/astro', '/chat', '/history', '/settings', '/profile', '/today', '/current', '/notifications'])
const routeKey = (userId:string) => 'orbis-maya-last-route-v1:' + encodeURIComponent(userId)

export function readLastPage(userId:string):string {
  try {
    requireAstroDeviceWritable(userId)
    const page=localStorage.getItem(routeKey(userId))
    return page && resumablePaths.has(page) ? page : '/'
  } catch { return '/' }
}

export function rememberLastPage(userId:string,path:string) {
  if(!resumablePaths.has(path))return
  try { requireAstroDeviceWritable(userId);localStorage.setItem(routeKey(userId),path) } catch { /* Navigation still works without local storage. */ }
}
