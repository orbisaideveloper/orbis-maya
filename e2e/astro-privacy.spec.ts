import {expect,test,type Page} from '@playwright/test'

const origin='http://127.0.0.1:4176'
const user={id:'12345678-1234-4234-8234-123456789abc',aud:'authenticated',role:'authenticated',email:'astro@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{provider:'email'},user_metadata:{},identities:[],created_at:'2026-01-01T00:00:00Z'}
const receiptId='01234567-1234-4123-8123-123456789abc'
const customer={orbisIdentityId:'11111111-1111-7111-8111-111111111111',displayId:'ORB-U-23456789'}
const authHeaders={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type, apikey, x-client-info, x-supabase-api-version','Cache-Control':'no-store'}
function syntheticSession(){
 const payload=Buffer.from(JSON.stringify({sub:user.id,aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')
 return {access_token:`eyJhbGciOiJIUzI1NiJ9.${payload}.c2ln`,refresh_token:'fixture-refresh',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user}
}
async function fixture(page:Page){
 let association=0, posts=0, status:'pending'|'completed'|null=null
 await page.addInitScript(({session})=>{
  localStorage.setItem('orbis-maya-language-v1','en')
  if(!localStorage.getItem('orbis-maya-auth-v1'))localStorage.setItem('orbis-maya-auth-v1',JSON.stringify(session))
  localStorage.setItem('orbis-khata-fixture','must-survive')
 },{session:syntheticSession()})
 // Block every off-origin request except the exact fixture hosts.
 await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.origin===origin)return route.continue()
  return route.abort()
 })
 await page.route('https://maya-auth.invalid/**',route=>{
  const method=route.request().method(),pathname=new URL(route.request().url()).pathname
  if(method==='OPTIONS')return route.fulfill({status:204,headers:authHeaders,body:''})
  if(pathname.endsWith('/user'))return route.fulfill({headers:authHeaders,json:user})
  if(pathname.endsWith('/token'))return route.fulfill({headers:authHeaders,json:syntheticSession()})
  return route.abort()
 })
 await page.route('https://astro-admin.invalid/api/v1/customer/**',route=>{
  const method=route.request().method(),pathname=new URL(route.request().url()).pathname
  if(method==='OPTIONS')return route.fulfill({status:204,headers:authHeaders,body:''})
  if(pathname.endsWith('/login')){
   const {access_token,refresh_token,expires_in}=syntheticSession()
   return route.fulfill({headers:authHeaders,json:{version:'orbis.customer.v1',customer,session:{accessToken:access_token,refreshToken:refresh_token,expiresIn:expires_in}}})
  }
  expect(route.request().headers().authorization).toMatch(/^Bearer /)
  if(pathname.endsWith('/session'))return route.fulfill({headers:authHeaders,json:{version:'orbis.customer.v1',customer}})
  if(pathname.endsWith('/maya/association')){
   expect(route.request().postDataJSON()).toEqual({version:'orbis.maya.association.v1',scope:'orbis-maya'})
   association++;return route.fulfill({headers:authHeaders,json:{version:'orbis.maya.association.v1',scope:'orbis-maya',state:'associated'}})
  }
  if(pathname.endsWith('/maya/privacy/deletion-requests')){
   if(method==='POST'){
    expect(route.request().postDataJSON()).toMatchObject({version:'orbis.maya.deletion.v1',scope:'orbis-maya',confirm:true})
    posts++;status='pending'
   }
   return route.fulfill({status:method==='POST'?202:200,headers:authHeaders,json:{version:'orbis.maya.deletion.v1',scope:'orbis-maya',request:status?{id:receiptId,state:status,clearLocalData:status==='completed'}:null}})
  }
  return route.abort()
 })
 return {association:()=>association,posts:()=>posts,complete:()=>{status='completed'}}
}
test('normal authenticated entry associates only Astro before rendering private Dream',async({page})=>{
 const f=await fixture(page)
 await page.goto('/#/dream')
 await expect(page.getByRole('heading',{name:'Dream Analysis',exact:true})).toBeVisible()
 expect(f.association()).toBe(1)
 expect(f.posts()).toBe(0)
})
test('deletion-only entry avoids enrollment; pending and completed receipt never erase other-product browser data',async({page})=>{
 const f=await fixture(page)
 await page.goto('/delete-account')
 await expect(page.getByRole('heading',{name:'Delete your Astro Kundli account'})).toBeVisible()
 expect(f.association()).toBe(0)
 const button=page.getByRole('button',{name:'Request account deletion'})
 await expect(button).toBeDisabled()
 await page.getByLabel('I understand and request deletion of Astro data.').check()
 await button.click()
 await expect(page.getByText(/Request accepted; deletion pending/)).toBeVisible()
 expect(f.posts()).toBe(1)
 expect(await page.evaluate(()=>localStorage.getItem('orbis-khata-fixture'))).toBe('must-survive')
 expect(await page.evaluate(id=>localStorage.getItem('orbis-maya-closed-v1:'+id),user.id)).toBe(receiptId)
 f.complete()
 await page.getByRole('button',{name:'Check request status'}).click()
 await expect(page.getByText(/Server deletion completed/)).toBeVisible()
 await expect(page.getByRole('button',{name:'Remove Astro data from this device'})).toHaveCount(0)
 expect(await page.evaluate(()=>localStorage.getItem('orbis-khata-fixture'))).toBe('must-survive')
 expect(f.association()).toBe(0)
})
