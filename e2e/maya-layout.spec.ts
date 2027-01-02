import {expect,test} from '@playwright/test'
import {readFile} from 'node:fs/promises'
for(const height of [620,780]){
 test(`keeps header and navigation inside a ${height}px mobile viewport`,async({page})=>{
  await page.setViewportSize({width:360,height});await page.goto('/?maya-design=1#/');
  const top=page.locator('.dashboard-topbar'),nav=page.locator('.dashboard-bottom-nav');await expect(top).toBeVisible();await expect(page.locator('.dashboard-card')).toHaveCount(6);
  for(const target of [top,nav]){const box=await target.boundingBox();expect(box).not.toBeNull();expect(box!.y).toBeGreaterThanOrEqual(0);expect(box!.y+box!.height).toBeLessThanOrEqual(height+1)}
  expect(await page.evaluate(()=>document.documentElement.scrollHeight<=window.innerHeight+1)).toBe(true);
  await page.goto('/?maya-design=1#/astro');await expect(page.locator('.crystal-header')).toBeVisible();await page.locator('#maya-content').evaluate(el=>{el.scrollTop=el.scrollHeight});
  for(const target of [page.locator('.crystal-header'),nav]){const box=await target.boundingBox();expect(box!.y).toBeGreaterThanOrEqual(0);expect(box!.y+box!.height).toBeLessThanOrEqual(height+1)}
 })
}

for(const width of [320,360,393,412,720]){
 test(`centers the complete home frame at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:780});await page.goto('/?maya-design=1#/');
  await expect(page.locator('.dashboard-card')).toHaveCount(6);
  for(const selector of ['.maya-shell','.dashboard-topbar','.dashboard-insight','.dashboard-grid','.dashboard-bottom-nav']){
   const box=await page.locator(selector).boundingBox();expect(box).not.toBeNull();
   expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(width+1);
   expect(Math.abs(box!.x-(width-box!.x-box!.width))).toBeLessThanOrEqual(2);
  }
  for(const card of await page.locator('.dashboard-card').all()){
   const box=await card.boundingBox();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(width);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 })
}

for (const [width,height] of [[780,360],[800,1280],[1280,800],[1440,900]]) {
  test(`Astro navigation and safety controls fit ${width}×${height}`,async({page})=>{
    await page.setViewportSize({width,height})
    for (const path of ['/','/astro','/chat','/account']) {
      await page.goto('/?maya-design=1#'+path)
      await expect(page.locator('.maya-shell')).toBeVisible()
      if (path==='/account') {
        await page.locator('.account-screen details summary').click()
        await expect(page.locator('.account-screen details p').last()).toBeVisible()
      } else {
        await expect(page.locator('.dashboard-bottom-nav')).toBeVisible()
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path).toBe(true)
    }
  })
}

// Owner-approved V2 replaces the old Home visual baseline. Deliberate new
// geometry/tokens are tested separately, never accepted as an arbitrary diff.
test('approved Universe home: exact visual tokens, 2×3 layout and borderless navigation',async({page})=>{
  await page.setViewportSize({width:393,height:852});await page.goto('/?maya-design=1#/')
  await expect(page.locator('.universe-home')).toBeVisible()
  const hero=page.locator('.universe-hero'),card=page.locator('.universe-card'),nav=page.locator('.dashboard-bottom-nav')
  await expect(card).toHaveCount(6)
  await expect(card.last()).toHaveAttribute('data-unavailable','true')
  await expect(card.last().locator('a,button,[tabindex]')).toHaveCount(0)
  expect(await hero.evaluate(el=>getComputedStyle(el,'::before').backgroundImage)).toContain('/art/universe/hero.webp')
  const box=await hero.boundingBox();expect(box!.height).toBeGreaterThanOrEqual(250);expect(box!.height).toBeLessThanOrEqual(258)
  const grid=await page.locator('.universe-grid').boundingBox();expect(grid!.x).toBeGreaterThanOrEqual(13);expect(grid!.x).toBeLessThanOrEqual(15)
  expect(grid!.y).toBeGreaterThanOrEqual(380);expect(grid!.y).toBeLessThanOrEqual(411)
  expect(grid!.y+grid!.height).toBeLessThanOrEqual(770)
  const navStyles=await nav.locator('a').evaluateAll(links=>links.map(link=>({active:link.getAttribute('aria-current'),color:getComputedStyle(link).color,background:getComputedStyle(link).backgroundColor,border:getComputedStyle(link).borderTopWidth})))
  expect(navStyles.filter(item=>item.active==='page')).toHaveLength(1)
  expect(navStyles[0].color).toBe('rgb(25, 59, 118)')
  // Sonar S7924: 4.70:1 contrast against white, not the prior 3.11:1.
  expect(navStyles.filter(item=>!item.active).every(item=>item.color==='rgb(98, 117, 144)')).toBe(true)
  expect(navStyles.every(item=>item.background==='rgba(0, 0, 0, 0)'&&item.border==='0px')).toBe(true)
  const picker=page.locator('.universe-home .lang-toggle')
  await picker.click()
  await expect(picker).toHaveAttribute('aria-expanded','true')
  const menu=page.locator('.universe-home .lang-menu')
  expect(await menu.evaluate(el=>({boxShadow:getComputedStyle(el).boxShadow,border:getComputedStyle(el).borderTopWidth,background:getComputedStyle(el).backgroundColor}))).toEqual({boxShadow:'none',border:'0px',background:'rgba(0, 0, 0, 0)'})
  for(const language of ['English','हिन्दी','বাংলা']){
    await menu.getByRole('button',{name:language,exact:true}).click()
    await expect(picker).toContainText(language)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    if(language!=='বাংলা')await picker.click()
  }
})

// Owner-approved B hero only on the landing result; shared Universe art on compact report headers.
test('Kundli result, eight menus and detailed reports remain usable in three languages',async({page})=>{
 await page.setViewportSize({width:393,height:852})
 await page.addInitScript(()=>{
  localStorage.setItem('orbis-maya-profile-v1:preview-device-draft',JSON.stringify({name:'Sample profile',birthDate:'2000-01-01',birthTime:'09:30',birthPlace:'Kolkata',birthLocation:{label:'Kolkata',latitude:22.57,longitude:88.36,timezone:'Asia/Kolkata'}}))
 })
 await page.goto('/?maya-design=1#/astro')
 const hero=page.locator('.astro-universe-hero')
 await expect(hero).toBeVisible()
 expect(await hero.evaluate(el=>getComputedStyle(el).backgroundImage)).toContain('/art/universe/hero.webp')
 expect(await hero.evaluate(el=>el.getBoundingClientRect().height)).toBe(178)
 await page.locator('.astro-panel button[type=submit]').click()
 await expect(page.locator('.astro-result-profile')).toContainText('Sample profile')
 await expect(page.locator('.report-heading-list button')).toHaveCount(8)
 await expect(page.locator('.kundli-house')).toHaveCount(12)
 const picker=hero.locator('.lang-toggle')
 for(const lang of ['English','हिन्दी','বাংলা']){
  await picker.click();await hero.getByRole('button',{name:lang,exact:true}).click()
  await expect(picker).toContainText(lang)
  const menu=page.locator('.report-heading-list button').nth(2)
  await menu.scrollIntoViewIfNeeded();await menu.click()
  const report=page.locator('.astro-report-screen')
  await expect(report).toBeVisible();await expect(report.locator('.astro-period-list').first()).toBeVisible()
  expect(await report.locator('header').evaluate(el=>getComputedStyle(el).backgroundImage)).toContain('/art/universe/hero.webp')
  expect(await report.locator('header').evaluate(el=>el.getBoundingClientRect().height)).toBeLessThan(178)
  expect(await report.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)')
  const periodLists=report.locator('.astro-period-list')
  await expect(periodLists).toHaveCount(3)
  for(let level=0;level<3;level++){
   const button=periodLists.nth(level).locator('button').nth(2)
   await button.click();await expect(button).toHaveAttribute('aria-pressed','true')
   await expect(periodLists.nth(level).locator('.astro-period-reading')).toContainText(await button.locator('strong').innerText())
  }
  const positive=lang==='English'?'Possible supportive expression':lang==='हिन्दी'?'अनुकूल संभावनाएँ':'ভালো সম্ভাবনা'
  const challenge=lang==='English'?'Possible challenges':lang==='हिन्दी'?'संभावित चुनौतियाँ':'সম্ভাব্য অসুবিধা'
  const selected=periodLists.nth(2).locator('.astro-period-reading')
  await expect(selected.getByText(positive,{exact:true}).first()).toBeVisible()
  await expect(selected.getByText(challenge,{exact:true}).first()).toBeVisible()
  expect(await selected.evaluate(el=>getComputedStyle(el).borderInlineStartWidth)).toBe('0px')
  expect(await report.locator('article').evaluate(el=>getComputedStyle(el).borderTopWidth)).toBe('0px')
  const actions=report.locator('.report-popup-footer button')
  await expect(actions).toHaveCount(6)
  await expect(report.locator('.report-popup-footer svg')).toHaveCount(6)
  expect(await actions.first().evaluate(el=>getComputedStyle(el).borderTopWidth)).toBe('0px')
  await expect(report.locator('input[type=file]')).toHaveCount(0)
  await expect(report.locator('.astro-reading-footer')).toBeVisible()
  expect(await report.evaluate(el=>el.scrollWidth<=innerWidth+1)).toBe(true)

  await report.locator('header button').click();await expect(report).toHaveCount(0)
  await page.locator('.report-heading-list button').nth(6).click()
  await expect(report).toBeVisible()
  await report.locator('.report-chat-content details summary').first().click()
  await expect(report.getByText(positive,{exact:true}).first()).toBeVisible()
  await expect(report.getByText(challenge,{exact:true}).first()).toBeVisible()
  await report.locator('header button').click();await expect(report).toHaveCount(0)
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

// AA-D078 owner-approved new daily screen design: no arbitrary CSS delta.
// Exact same Universe art, foreground/background and responsive frame contract.
test('personal guidance and Panchanga use the approved full Kundli Universe hero in all locales',async({page})=>{
 for(const width of [320,393,720]){
  await page.setViewportSize({width,height:780})
  for(const path of ['/today','/current']){
   await page.goto('/?maya-design=1#'+path)
   const header=page.locator('.astro-universe-hero')
   await expect(header).toBeVisible()
   expect(await header.evaluate(el=>Math.round(el.getBoundingClientRect().height))).toBe(178)
   await expect(page.locator('.astro-daily-screen')).toBeVisible()
   expect(await header.evaluate(el=>getComputedStyle(el).backgroundImage)).toContain('/art/universe/hero.webp')
   expect(await header.evaluate(el=>getComputedStyle(el).color)).toBe('rgb(255, 255, 255)')
   expect(await page.locator('.astro-universe-shell').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)')
   for(const [language,bn,en,hi] of [['English','দৈনিক পঞ্চাঙ্গ','Daily Panchanga','दैनिक पंचांग'],['हिन्दी','দৈনিক পঞ্চাঙ্গ','Daily Panchanga','दैनिक पंचांग'],['বাংলা','দৈনিক পঞ্চাঙ্গ','Daily Panchanga','दैनिक पंचांग']]){
    const picker=header.locator('.lang-toggle');await picker.click();await header.getByRole('button',{name:language,exact:true}).click()
    const expected=path==='/today'?(language==='English'?en:language==='हिन्दी'?hi:bn):(language==='English'?"Today's personal guidance":language==='हिन्दी'?'आज की व्यक्तिगत दिशा':'আজকের ব্যক্তিগত দিশা')
    await expect(header.locator('strong')).toHaveText(expected)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
    const box=await header.boundingBox();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(width+1)
   }
  }
 }
})

test('Universe header and white surface replace the legacy public shell in every language and mobile size',async({page})=>{
 test.setTimeout(120000)
 for(const width of [320,360,393,412]){
  await page.setViewportSize({width,height:780})
  for(const path of ['/dream','/chat','/history','/settings','/profile','/notifications']){
   await page.goto('/?maya-design=1#'+path)
   const header=page.locator('.astro-universe-header'),shell=page.locator('.astro-universe-shell')
   await expect(header).toBeVisible()
   if(['/chat','/dream'].includes(path))await expect(header).toHaveClass(/astro-universe-compact/)
   else {await expect(header).toHaveClass(/astro-universe-hero/);expect(await header.evaluate(el=>Math.round(el.getBoundingClientRect().height))).toBe(178)}
   expect(await header.evaluate(el=>getComputedStyle(el).backgroundImage)).toContain('/art/universe/hero.webp')
   expect(await header.evaluate(el=>getComputedStyle(el).color)).toBe('rgb(255, 255, 255)')
   expect(await header.evaluate(el=>parseFloat(getComputedStyle(el).paddingTop))).toBeGreaterThanOrEqual(30)
   expect(await shell.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)')
   expect(await shell.evaluate(el=>getComputedStyle(el,'::before').display)).toBe('none')
   await expect(page.locator('.lang-toggle')).toHaveCount(1)
   for(const language of ['English','हिन्दी','বাংলা']){
    await header.locator('.lang-toggle').click()
    await header.getByRole('button',{name:language,exact:true}).click()
    await expect(page.locator('.dashboard-bottom-nav')).toBeVisible()
    const box=await header.boundingBox();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(width+1)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
   }
  }
 }
})

test('downloads the current transit report rather than natal data',async({page})=>{
 await page.setViewportSize({width:393,height:852})
 await page.addInitScript(()=>{
  localStorage.setItem('orbis-maya-profile-v1:preview-device-draft',JSON.stringify({name:'Transit fixture',birthDate:'2000-01-01',birthTime:'09:30',birthPlace:'Kolkata',birthLocation:{label:'Kolkata',latitude:22.57,longitude:88.36,timezone:'Asia/Kolkata'}}))
 })
 await page.goto('/?maya-design=1#/astro')
 const hero=page.locator('.astro-universe-hero')
 await expect(hero).toBeVisible()
 await page.locator('.astro-panel button[type=submit]').click()
 await expect(page.locator('.astro-result-profile')).toContainText('Transit fixture')
 await expect(page.locator('.report-heading-list button')).toHaveCount(8)
 const picker=hero.locator('.lang-toggle')
 await picker.click();await hero.getByRole('button',{name:'English',exact:true}).click()
 await expect(picker).toContainText('English')
 await page.locator('.report-heading-list button').nth(5).click()
 const report=page.getByRole('dialog',{name:'Transits & Sade Sati'})
 const time=report.getByText(/Transit time \(UTC\):/)
 await expect(time).toBeVisible({timeout:15000})
 const downloadPromise=page.waitForEvent('download')
 await report.getByRole('button',{name:'Save report',exact:true}).click()
 const download=await downloadPromise
 expect(download.suggestedFilename()).toBe('Astro-Kundli-transits.txt')
 const file=await download.path()
 const text=await readFile(file!,'utf8')
 expect(text).toContain(await time.innerText())
 const cells=await report.locator('table tbody tr').first().locator('th,td').allTextContents()
 expect(text).toContain(cells.join(' | '))
 expect(text).not.toContain('Full birth-chart report')
})
