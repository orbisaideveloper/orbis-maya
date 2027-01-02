import { pathToFileURL } from 'node:url'
export function validLiveAuthConfig(env){
 const exact=env.ORBIS_ASTRO_LIVE_AUTH_CANDIDATE==='enabled'&&env.VITE_SUPABASE_URL==='https://aqcwhqdzniruvoqwfsij.supabase.co'&&env.VITE_ORBIS_CUSTOMER_API_URL==='https://orbis-admin-staging.onrender.com'&&env.VITE_MAYA_DELETION==='enabled'&&env.VITE_MAYA_GATEWAY_URL==='https://orbis-foundation.onrender.com/api/maya/request'
 const denied=['VITE_MAYA_RESPONSE_REPORTS','VITE_ASTRO_LINK_HOST','VITE_MAYA_DESIGN_WORKSPACE','VITE_MAYA_PUBLISHED_URL','VITE_MAYA_PUBLISHED_REVISION']
 if(!exact||denied.some(key=>env[key]))return false
 const key=env.VITE_SUPABASE_ANON_KEY??''
 if(/^sb_publishable_[A-Za-z0-9_-]+$/u.test(key))return true
 try{
  const parts=key.split('.')
  return parts.length===3&&JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8')).role==='anon'
 }catch{return false}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(!validLiveAuthConfig(process.env))throw new Error('Live Astro candidate requires exact Central public configuration; no privileged credentials')
 console.log('Live identity candidate policy: PASS')
}
