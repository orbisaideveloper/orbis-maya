import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const assets = 'android/app/src/main/assets/public'
function hashes(dir) {
  return readdirSync(dir,{recursive:true,withFileTypes:true})
    .filter(file=>file.isFile())
    .map(file=>{
      const path=join(file.parentPath,file.name)
      return path.slice(dir.length)+':'+createHash('sha256').update(readFileSync(path)).digest('hex')
    }).sort((a,b)=>a.localeCompare(b,'en'))
}
if (process.argv.includes('--check')) {
  const expected = hashes('dist')
  const actual = hashes(assets).filter(item=>!/^\/cordova(_plugins)?\.js:/.test(item))
  assert.deepEqual(actual,expected)
  assert.ok(expected.some(file=>file.startsWith('/index.html:')))
  console.log(expected.length+' packaged assets matched SHA-256')
} else {
  for (const file of ['orbis-connection-check.html','orbis-layout-refresh.html']) unlinkSync('dist/'+file)
  assert.ok(!readdirSync('dist').some(name=>/^(sw|registerSW)\.js$/.test(name)))
  const origins=['https://geocoding-api.open-meteo.com']
  for(const key of ['VITE_SUPABASE_URL','VITE_ORBIS_CUSTOMER_API_URL','VITE_MAYA_GATEWAY_URL']){
    if(!process.env[key])continue
    const u=new URL(process.env[key])
    assert.ok(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash)
    assert.equal(u.pathname,key==='VITE_MAYA_GATEWAY_URL'?'/api/maya/request':'/')
    origins.push(u.origin)
  }
  const policy="default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob: "+origins.join(' ')
  const html=readFileSync('dist/index.html','utf8')
  writeFileSync('dist/index.html',html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="'+policy+'">'))
}
