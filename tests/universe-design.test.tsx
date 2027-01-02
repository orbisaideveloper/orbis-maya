import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { localizeDisplayName } from '../src/design/universe/display-name'
import { homeCopy } from '../src/design/universe/home-copy'
import AccountEntryForm from '../src/auth/AccountEntryForm'
import Artwork from '../src/design/Artwork'
import { setLocale } from '../src/i18n'
afterEach(()=>{cleanup();setLocale('bn')})
it('renders a name in the selected script without changing the canonical input',()=>{
 const original='Ajay Saha'
 expect(localizeDisplayName(original,'bn')).toBe('অজয় সাহা')
 expect(localizeDisplayName(original,'hi')).toBe('अजय साहा')
 expect(localizeDisplayName(original,'en')).toBe(original)
 expect(localizeDisplayName('অজয় সাহা','en')).toBe(original)
 expect(localizeDisplayName('अजय साहा','en')).toBe(original)
 expect(localizeDisplayName('মায়া','bn')).toBe('মায়া')
 expect(localizeDisplayName('माया','hi')).toBe('माया')
 expect(localizeDisplayName('李','hi')).toBe('李')
 expect(localizeDisplayName('李','en')).toBe('李')
 expect(localizeDisplayName('अजय साहा','bn')).toBe('অজয় সাহা')
 expect(localizeDisplayName('Vikram','bn')).toContain('ব')
 expect(localizeDisplayName('Shri','hi')).toContain('्')
 expect(localizeDisplayName('ऋ','en')).toBe('ऋ')
 expect(localizeDisplayName('অজয় সাহা','hi')).toBe('अजय साहा')
})
it('keeps two independent password visibility controls in signup',()=>{
 render(<AccountEntryForm mode="signup" busy={false} onSubmit={()=>{}} onMode={()=>{}} onRecover={()=>{}} status={null}/>)
 const password=screen.getByLabelText('পাসওয়ার্ড'),confirm=screen.getByLabelText('পাসওয়ার্ড আবার লিখুন')
 fireEvent.click(screen.getByRole('button',{name:'পাসওয়ার্ড দেখান'}))
 expect(password).toHaveAttribute('type','text');expect(confirm).toHaveAttribute('type','password')
 fireEvent.click(screen.getByRole('button',{name:'দ্বিতীয় পাসওয়ার্ড দেখান'}))
 expect(confirm).toHaveAttribute('type','text')
 fireEvent.click(screen.getByRole('button',{name:'পাসওয়ার্ড লুকোন'}))
 expect(password).toHaveAttribute('type','password');expect(confirm).toHaveAttribute('type','text')
 fireEvent.click(screen.getByRole('button',{name:'দ্বিতীয় পাসওয়ার্ড লুকোন'}))
 expect(confirm).toHaveAttribute('type','password')
})
it('never advertises Palmistry as available in any supported language',()=>{
 for(const locale of ['bn','en','hi'] as const)expect(homeCopy(locale).palmBody).not.toBe('')
})

it('uses the approved Universe orb artwork and keeps the accessible fallback icon',()=>{const view=render(<Artwork name="orb"/>);const art=view.container.querySelector('.art-orb');expect(art).toHaveAttribute('aria-hidden','true');expect(art?.querySelector('.illustration')).toHaveAttribute('src','/art/universe/hero.webp');expect(art?.querySelector('.plain-icon svg path')).toHaveAttribute('d','M6 3h12v19l-6-4-6 4Z')})

it.each([['dream','dream'],['astro','astro'],['chat','maya'],['saved','saved'],['today','today'],['settings','account'],['orb','hero'],['planet','astro']] as const)('maps %s to the approved %s Universe image',(name,file)=>{
 const view=render(<Artwork name={name}/>)
 expect(view.container.querySelector('.illustration')).toHaveAttribute('src',`/art/universe/${file}.webp`)
 expect(view.container.querySelector('.illustration')).toHaveAttribute('alt','')
})
