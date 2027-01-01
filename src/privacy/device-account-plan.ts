/** Non-mutating inventory for an already authenticated Astro user.
 *  Account execution must separately verify the server completion receipt and
 *  quiesce the relevant user's sessions before performing any removal.
 *  Never enumerate or read other users' values, and never clear all storage.
 */
export function planAstroDeviceAccount(userId: string, storageKeys: readonly string[]) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error('ASTRO_ACCOUNT_SCOPE_INVALID')
  }
  const user = encodeURIComponent(userId)
  const scope = encodeURIComponent('user:' + userId)
  const exact = new Set([
    'orbis-maya-profile-v1:' + scope,
    'orbis-maya-family-v1:' + scope,
    'orbis-maya-photo-v1:' + scope,
    'orbis-maya-last-route-v1:' + user,
  ])
  const prefixed = ['orbis-maya-chat-v1:' + user + ':', 'orbis-maya-chart-v1:' + scope + ':']
  const localStorageKeys = Array.from(new Set(storageKeys.filter(
    key => exact.has(key) || prefixed.some(prefix => key.startsWith(prefix)),
  ))).sort((a,b)=>a.localeCompare(b,'en'))
  return {
    localStorageKeys,
    indexedDbNames: ['orbis-maya-history-' + userId, 'orbis-maya-dream-draft-' + userId],
  }
}
