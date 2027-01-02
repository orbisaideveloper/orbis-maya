import { expect, test } from '@playwright/test'
test('five functional cards and disabled Palmistry, three themes and browser navigation work on mobile',async({page})=>{
  await page.goto('/?maya-design=1#/')
  const grid=page.getByRole('region',{name:'Maya experiences'})
  await expect(grid.getByRole('link')).toHaveCount(5);await expect(grid.getByRole('article')).toHaveAttribute('data-unavailable','true')
  for(const path of ['/dream','/astro','/chat','/history','/today']){
    await grid.locator(`a[href="#${path}"]`).click()
    await expect(page.getByRole('navigation',{name:'Maya bottom navigation'})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.goBack();await expect(grid).toBeVisible()
  }
  await page.goto('/?maya-design=1#/settings')
  for(const [name,theme] of [['Astral Blue','astral-blue'],['Astral Gold','astral-gold'],['Plain Light','plain-light']]){
    await page.getByRole('button',{name,exact:true}).click()
    await expect(page.locator('.maya-shell')).toHaveClass(new RegExp(`theme-${theme}`))
    await page.reload();await expect(page.locator('.maya-shell')).toHaveClass(new RegExp(`theme-${theme}`))
  }
})
test('Home stays 2×3 and its navigation fits supported portrait phone sizes',async({page})=>{
  for(const size of [{width:320,height:740},{width:390,height:780},{width:412,height:915},{width:800,height:1024},{width:1366,height:768}]){
    await page.setViewportSize(size);await page.goto('/?maya-design=1#/')
    const cards=page.locator('.dashboard-card');await expect(cards).toHaveCount(6)
    const boxes=await cards.evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return {x:b.x,y:b.y}}))
    expect(boxes[0].y).toBe(boxes[1].y);expect(boxes[2].y).toBe(boxes[3].y);expect(boxes[4].y).toBe(boxes[5].y)
    expect(boxes[1].x).toBeGreaterThan(boxes[0].x)
    await expect(page.getByRole('navigation',{name:'Maya bottom navigation'})).toBeInViewport()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  }
})
test('normal Dream still requires login, not a design-only bypass',async({page})=>{
  await page.goto('/#/dream');await expect(page.getByRole('heading',{name:'ORBIS account',level:1})).toBeVisible()
  await page.goto('/#/unknown');await expect(page.getByRole('status')).toContainText('পৃষ্ঠাটি পাওয়া যায়নি')
})


test('Astro Kundli welcome and account fit mobile without product navigation',async({page})=>{
  for(const size of [{width:320,height:740},{width:390,height:780},{width:412,height:915},{width:800,height:1024},{width:1366,height:768}]){
    await page.setViewportSize(size);await page.goto('/#/welcome')
    await expect(page.getByRole('heading',{name:'Astro Kundli'})).toBeVisible()
    await expect(page.getByText('Ask Maya',{exact:true})).toBeVisible()
    await expect(page.getByRole('img',{name:'কুণ্ডলী ও রাশি'})).toBeVisible()
    await expect(page.locator('.universe-symbols img')).toHaveCount(1)
    await expect(page.getByRole('link',{name:'সাইন ইন'})).toHaveAttribute('href','?account-mode=login#/account')
    await expect(page.getByRole('link',{name:'সাইন আপ'})).toHaveAttribute('href','?account-mode=signup#/account')
    expect(await page.locator('.universe-actions a').evaluateAll(links=>links.every(link=>link.getBoundingClientRect().height>=44))).toBe(true)
    await expect(page.getByRole('link',{name:'গেস্ট হিসেবে দেখুন'})).toHaveAttribute('href','#/guest')
    await expect(page.getByRole('navigation')).toHaveCount(0)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.goto('/#/account')
    await expect(page.locator('.universe-account-hero')).toHaveCount(1)
    await expect(page.locator('.entry-brand img')).toHaveCount(0)
    expect(await page.locator('.maya-shell').evaluate(shell=>Math.round(shell.getBoundingClientRect().width))).toBe(Math.min(size.width,540))
    await expect(page.getByRole('navigation')).toHaveCount(0)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  }
})

test('guest examples stay distinct from signed-in routes and do not make AI requests',async({page})=>{
 const external:string[]=[]
 page.on('request',request=>{if(!request.url().startsWith('http://127.0.0.1:'))external.push(request.url())})
 await page.goto('/#/welcome')
 await page.getByRole('link',{name:'গেস্ট হিসেবে দেখুন'}).click()
 await expect(page.getByRole('heading',{name:'গেস্ট হিসেবে দেখুন'})).toBeVisible()
 await page.getByText('স্বপ্ন বিশ্লেষণ',{exact:true}).click()
 await expect(page.getByText(/নদী পরিবর্তন/)).toBeVisible()
 await expect(page.getByRole('navigation')).toHaveCount(0)
 await expect(page.locator('input,textarea')).toHaveCount(0)
 expect(external.filter(url=>/supabase|onrender|api\/maya|customer\//i.test(url))).toEqual([])
 await page.goto('/#/history')
 await expect(page.locator('.account-screen')).toBeVisible()
})

test('Universe artwork replaces every legacy theme and account route without old graphics requests',async({page})=>{
 const retired:string[]=[]
 page.on('request',request=>{if(/astral-(blue|gold)\.png|maya-features\.png|orbis-maya\.png/.test(request.url()))retired.push(request.url())})
 await page.goto('/?maya-design=1#/settings')
 for(const name of ['Astral Blue','Astral Gold','Plain Light']){
  await page.getByRole('button',{name,exact:true}).click()
  await expect(page.locator('.astro-universe-header')).toHaveCSS('background-image',/art\/universe\/hero\.webp/)
 }
 await page.goto('/#/account')
 await expect(page.locator('.universe-account-hero')).toHaveCSS('background-image',/art\/universe\/account\.webp/)
 await expect(page.locator('.maya-shell')).toHaveCSS('padding-left','0px')
 await expect(page.locator('.maya-shell')).toHaveCSS('padding-right','0px')
 await expect(page.locator('.entry-brand img')).toHaveCount(0)
 await expect(page.getByRole('heading',{name:'ORBIS account',level:1})).toBeVisible()
 expect(retired).toEqual([])
})
