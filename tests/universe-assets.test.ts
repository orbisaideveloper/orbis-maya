import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { expect, it } from 'vitest'
// These digests originate from the exact owner-approved HTML V2 embedded artwork.
const assets = {
  'public/art/welcome-universe.webp':'bcb3404cf5755c0a2d7c95e2408c94e98f4ae4d5a5b35d9f06c5428b5f712ece',
  'public/art/welcome-zodiac.svg':'0f4ebfdd551e34a70b87eb1fbb4fb883cd382269bf6058726ccf45baad3ebfb4',
  'public/art/universe/account.webp':'0e4f6c5a50e4ca16a82b2ffad25cb4462efe32564a38c59d57cacb884e0083f6',
  'public/art/universe/astro.webp':'f00aab4a7e95225a165e5cabb9f9e7418a2897b4e41f2a155c071029c660f483',
  'public/art/universe/dream.webp':'ff4bb4cd2b0f66e847227075fe0d2acbb62822e254eb4f7b91cfb33d42eaa629',
  'public/art/universe/hero.webp':'d6c916577f1326533a32a108e278373c9d381ad2c0d794e1e326c22824a35e79',
  'public/art/universe/maya.webp':'9f43997ee74fc20b2b604f7c06771130ffc5d2b5d53361df08d583b1a6d3f955',
  'public/art/universe/palm.webp':'6d5c44492440aa2457ed11aaa918afddfef9d96978fafdc11415cd15f9afadcb',
  'public/art/universe/saved.webp':'beb6d663a5fd3a7caa07aedf34c76dd29b58f6da66df4a0c53582f1c1f83cc05',
  'public/art/universe/today.webp':'0f99573d9a60970edd6b4a9a0aed94e286eb0b08f176ba1f9be5351ad11e7b0f',
} as const
it('keeps every approved Universe art asset byte-identical',()=>{
  for(const [path,digest] of Object.entries(assets))expect(createHash('sha256').update(readFileSync(path)).digest('hex'),path).toBe(digest)
})

it('ships only the approved Universe artwork and a compact 512px install icon',()=>{
  const retired=['public/art/astral-blue.png','public/art/astral-gold.png','public/art/maya-features.png','public/brand/orbis-maya.png','public/favicon.svg','public/icons.svg','public/maya-astral.svg']
  for(const path of retired)expect(existsSync(path),path).toBe(false)
  const source=readdirSync('src',{recursive:true,withFileTypes:true})
    .filter(entry=>entry.isFile()).map(entry=>readFileSync(entry.parentPath+'/'+entry.name,'utf8')).join('\n')
  for(const path of retired)expect(source).not.toContain(path.replace('public',''))
  const image=readFileSync('public/brand/astro-kundli-icon.png')
  expect([image.readUInt32BE(16),image.readUInt32BE(20)]).toEqual([512,512])
  expect(statSync('public/brand/astro-kundli-icon.png').size).toBeLessThan(300_000)
  expect(readFileSync('index.html','utf8')).toContain('/brand/astro-kundli-icon.png')
  expect(readFileSync('vite.config.ts','utf8')).toContain("sizes: '512x512'")
  expect(Object.keys(assets).reduce((size,path)=>size+statSync(path).size,0)).toBeLessThan(750_000)
})
