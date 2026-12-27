import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { readLocale, setLocale, text } from '../src/i18n'
import LanguagePicker from '../src/LanguagePicker'
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); setLocale('bn') })
it('defaults to Bengali and ignores invalid stored languages', () => {
  localStorage.clear(); expect(readLocale()).toBe('bn')
  localStorage.setItem('orbis-maya-language-v1', 'unsupported'); expect(readLocale()).toBe('bn')
})
it('persists and displays all three languages, including external storage updates', () => {
  render(<LanguagePicker />)
  for (const [language, name, label] of [['en','English','Language'],['hi','हिन्दी','भाषा'],['bn','বাংলা','ভাষা']]) {
    fireEvent.click(screen.getByRole('button',{expanded:false}))
    fireEvent.click(screen.getByRole('button',{name,exact:true}))
    expect(readLocale()).toBe(language)
    expect(screen.getByRole('button',{name:label})).toHaveTextContent(name)
  }
  localStorage.setItem('orbis-maya-language-v1', 'hi')
  fireEvent(window, new StorageEvent('storage'))
  expect(screen.getByRole('button',{name:'भाषा'})).toHaveTextContent('हिन्दी')
  expect(text('en', 'privacy')).toContain('not scientific certainty')
})
it('keeps language selection usable when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
  setLocale('hi'); expect(readLocale()).toBe('hi')
})

it('closes the inline language menu by Escape or outside tap',()=>{render(<LanguagePicker/>);const trigger=screen.getByRole('button',{expanded:false});fireEvent.click(trigger);expect(trigger).toHaveAttribute('aria-expanded','true');fireEvent.pointerDown(trigger);fireEvent.keyDown(trigger,{key:'Tab'});expect(trigger).toHaveAttribute('aria-expanded','true');fireEvent.keyDown(trigger,{key:'Escape'});expect(trigger).toHaveAttribute('aria-expanded','false');expect(trigger).toHaveFocus();fireEvent.click(trigger);fireEvent.pointerDown(document.body);expect(trigger).toHaveAttribute('aria-expanded','false')})
