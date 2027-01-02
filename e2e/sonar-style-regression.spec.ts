import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import cascadeBaseline from './fixtures/cascade-baseline.spec'
const legacyBaseline=JSON.parse(readFileSync(resolve('e2e/fixtures/sonar-style-baseline.json'),'utf8')) as Record<string,string>
// AA-D089 replaces the remaining legacy artwork with the same Universe asset.
// Compare legacy layout/typography exactly, translating only the explicitly approved asset URLs;
// the independent new art contract checks the actual rendered paths and dimensions.
for(const legacy of [true,false])test(legacy?'CSS consolidation preserves mobile geometry, theme colours and typography on all preview pages':'Cascade layers preserve the published layout and styling without priority flags',async({page})=>{
 const baseline:Record<string,string>=legacy?legacyBaseline:cascadeBaseline
 test.setTimeout(600000)
 await page.goto('/?maya-design=1#/')
 await expect(page.locator('.maya-shell')).toBeVisible()
 for(const [width,height] of (legacy?[[360,780],[412,780]]:[[360,620],[412,780],[1280,900]]))for(const theme of ['astral-blue','astral-gold','plain-light'])for(const path of ['/workspace','/account']){
  await page.setViewportSize({width,height})
  const previousTitle=await page.title()
  const previousPath=new URL(page.url()).hash
  await page.evaluate((value)=>{
   localStorage.setItem('orbis-maya-theme-v1',value)
   window.dispatchEvent(new Event('maya-theme'))
  },theme)
  await page.goto('/?maya-design=1#'+path)
  if(previousPath!=='#'+path)await expect.poll(()=>page.title()).not.toBe(previousTitle)
  await expect(page.locator('.maya-shell')).toHaveClass(new RegExp('theme-'+theme))
  await page.locator('.maya-shell').waitFor()
  // The shell mounts before lazy routes. Compare only fully rendered content,
  // never a Suspense fallback replaced while the iframes load their fonts.
  await expect(page.locator('#maya-content > :not(.screen-state)').first()).toBeVisible()
  const differences=await page.evaluate(async({baseline,width,height,legacy})=>{
   await document.fonts.ready
   const styles=Array.from(document.querySelectorAll<HTMLStyleElement>('style[data-vite-dev-id]'))
   const app=styles.find(style=>style.dataset.viteDevId?.endsWith('/src/App.css'))
   if(!app)throw new Error('CSS comparison requires the isolated Vite development server')
   if(!legacy)for(const details of document.querySelectorAll('details'))details.open=true
   const rendered=document.querySelector('#root')!.cloneNode(true) as HTMLElement
   // A workspace iframe's own document is covered by the Home gate. Its outer
   // element and all computed styles still participate in both comparisons.
   for(const embedded of rendered.querySelectorAll('iframe'))embedded.src='about:blank'
   const snapshot=rendered.outerHTML
   const copy=rendered.cloneNode(true) as HTMLElement
   function retag(node:Element,tag:string,role?:string){
    const replacement=document.createElement(tag)
    for(const attribute of node.attributes)replacement.setAttribute(attribute.name,attribute.value)
    if(role)replacement.setAttribute('role',role)
    replacement.classList.remove('status-message')
    replacement.append(...Array.from(node.childNodes));node.replaceWith(replacement)
   }
   for(const node of (legacy?copy.querySelectorAll('output.status-message'):[]))retag(node,'p','status')
   for(const node of (legacy?copy.querySelectorAll('output.maya-thinking'):[]))retag(node,'div','status')
   for(const node of (legacy?copy.querySelectorAll('.message-actions output'):[]))retag(node,'span','status')
   for(const node of (legacy?copy.querySelectorAll('fieldset.kundli-chart,fieldset.workspace-tabs'):[]))retag(node,'div','group')
   const frames:HTMLIFrameElement[]=[]
   async function frame(html:string,old:boolean){
    const node=document.createElement('iframe')
    node.style.cssText=`position:fixed;left:-10000px;top:0;border:0;width:${width}px;height:${height}px;visibility:hidden`
    document.body.append(node);frames.push(node)
    const doc=node.contentDocument!
    doc.open();doc.write('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>');doc.close()
    const base=doc.createElement('base');base.href=location.href;doc.head.append(base)
    for(const original of styles){
     const id=original.dataset.viteDevId??''
     const key=Object.keys(baseline).find(key=>id.endsWith('/'+key))
     const style=doc.createElement('style');style.textContent=old&&key?baseline[key].replaceAll('/art/astral-blue.png','/art/universe/hero.webp').replaceAll('/art/astral-gold.png','/art/universe/hero.webp'):original.textContent;doc.head.append(style)
    }
    if(old){
     // New account fallback intentionally uses the same full-width entry frame
     // as sign-in. Historical priority CSS otherwise forces obsolete 12px gutters and a 520px cap.
     const approvedEntry=doc.createElement('style');approvedEntry.textContent='.maya-shell.entry-shell:has(.universe-account-fallback){padding-inline:0!important;width:min(100%,540px)!important}';doc.head.append(approvedEntry)
    }
    doc.body.innerHTML=html
    await doc.fonts.ready
    return doc
   }
   try{
    const before=await frame(copy.outerHTML,true),after=await frame(snapshot,false)
    const oldNodes=before.querySelectorAll<HTMLElement>('#root, #root *'),newNodes=after.querySelectorAll<HTMLElement>('#root, #root *')
    if(oldNodes.length!==newNodes.length)throw new Error('Native semantic conversion changed the element count')
    const properties=['display','position','background-color','background-image','color','font-size','font-weight','line-height','padding-top','padding-right','padding-bottom','padding-left','margin-top','margin-right','margin-bottom','margin-left','border-top-width','border-radius','gap','grid-template-columns','overflow-x','overflow-y',...legacy?[]:['box-sizing','width','min-width','max-width','height','min-height','max-height','left','right','top','bottom','transform','text-shadow']]
    const errors:string[]=[]
    for(let index=0;index<oldNodes.length;index++){
     const oldNode=oldNodes[index],newNode=newNodes[index]
     const previous=before.defaultView!.getComputedStyle(oldNode),current=after.defaultView!.getComputedStyle(newNode)
     for(const property of properties){
      // Grid outlines intentionally receive a darker, accessible brown.
      if(legacy&&property==='color'&&(newNode.matches('.kundli-chart')||newNode.matches('.kundli-chart svg,.kundli-chart svg *')))continue
      const a=previous.getPropertyValue(property),b=current.getPropertyValue(property)
      if(a!==b)errors.push(`${newNode.tagName}.${newNode.getAttribute('class')??''}: ${property}: ${a} -> ${b}`)
     }
     if(!legacy||!newNode.matches('.kundli-chart svg,.kundli-chart svg *')){
      const a=oldNode.getBoundingClientRect(),b=newNode.getBoundingClientRect()
      for(const property of ['x','y','width','height'] as const)if(Math.abs(a[property]-b[property])>1)errors.push(`${newNode.tagName}.${newNode.getAttribute('class')??''}: box ${property}: ${a[property]} -> ${b[property]}`)
     }
    }
    return errors.slice(0,25)
   }finally{for(const frame of frames)frame.remove()}
  },{baseline,width,height,legacy})
  expect(differences,`${path}, ${theme}, ${width}px`).toEqual([])
 }
})
