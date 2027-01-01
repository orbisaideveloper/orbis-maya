import { describe, expect, it } from 'vitest'
import { planAstroDeviceAccount } from '../src/privacy/device-account-plan'
const own = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const another = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const profile = (user: string) => 'orbis-maya-profile-v1:' + encodeURIComponent('user:' + user)
const family = (user: string) => 'orbis-maya-family-v1:' + encodeURIComponent('user:' + user)
const photo = (user: string) => 'orbis-maya-photo-v1:' + encodeURIComponent('user:' + user)
const chat = (user: string, key: string) => 'orbis-maya-chat-v1:' + user + ':' + key
const chart = (user: string, key: string) => 'orbis-maya-chart-v1:' + encodeURIComponent('user:' + user) + ':' + key
describe('Astro account device inventory, read-only', () => {
  it('includes only exact owned Astro records and namespaces, including family and saved charts', () => {
    const ownKeys = ['orbis-maya-last-route-v1:'+own, profile(own), family(own), photo(own), chat(own,'self'), chat(own,'conversation'), chart(own,'self'), chart(own,'cloud-birth-slot-1')]
    const preserved = ['orbis-maya-last-route-v1:'+another,profile(another), family(another), photo(another), chat(another,'self'), chart(another,'self'), 'orbis-maya-theme-v1', 'orbis-maya-language-v1', 'orbis-maya-auth-v1', 'orbis-maya-auth-v1-code-verifier', 'orbis-khata-ledger:' + own, profile(own)+'-foreign', chat(own+'extra','self'), chart(own+'extra','self'), 'orbis-maya-profile-v1:preview-device-draft']
    expect(planAstroDeviceAccount(own, [...ownKeys, ...preserved, profile(own)])).toEqual({
      localStorageKeys: [...ownKeys].sort(), indexedDbNames: ['orbis-maya-history-' + own, 'orbis-maya-dream-draft-' + own],
    })
  })
  it.each(['','user:'+own,'*','../'+own,own+':other'])('rejects invalid identity %s without planning deletion', (invalid) => {
    expect(() => planAstroDeviceAccount(invalid,[profile(own)])).toThrow('ASTRO_ACCOUNT_SCOPE_INVALID')
  })
  it('handles empty local storage without claiming anything was deleted', () => {
    expect(planAstroDeviceAccount(own, []).localStorageKeys).toEqual([])
  })
})
