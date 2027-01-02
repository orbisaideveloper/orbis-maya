import test from 'node:test'
import assert from 'node:assert/strict'
import { validLiveAuthConfig } from '../validate-live-auth-config.mjs'
const base={ORBIS_ASTRO_LIVE_AUTH_CANDIDATE:'enabled',VITE_SUPABASE_URL:'https://aqcwhqdzniruvoqwfsij.supabase.co',VITE_ORBIS_CUSTOMER_API_URL:'https://orbis-admin-staging.onrender.com',VITE_MAYA_DELETION:'enabled',VITE_MAYA_GATEWAY_URL:'https://orbis-foundation.onrender.com/api/maya/request',VITE_SUPABASE_ANON_KEY:'sb_publishable_fixture'}
const jwt=role=>'fixture.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.fixture'
test('permit only explicit auth candidate and public credentials',()=>{
 assert.equal(validLiveAuthConfig(base),true)
 assert.equal(validLiveAuthConfig({...base,VITE_SUPABASE_ANON_KEY:jwt('anon')}),true)
 for(const value of [{}, {...base,VITE_MAYA_GATEWAY_URL:''},{...base,VITE_MAYA_GATEWAY_URL:'https://invalid.test'}, {...base,VITE_SUPABASE_URL:'https://wrong.test'}, {...base,VITE_SUPABASE_ANON_KEY:jwt('service_role')},{...base,VITE_SUPABASE_ANON_KEY:'invalid.bad.data'}, {...base,ORBIS_ASTRO_LIVE_AUTH_CANDIDATE:''}])assert.equal(validLiveAuthConfig(value),false)
})
