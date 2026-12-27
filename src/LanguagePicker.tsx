import { useEffect, useId, useRef, useState } from 'react'
import { setLocale, text, useLocale, type Locale } from './i18n'

const labels: Record<Locale,string> = {bn:'বাংলা',en:'English',hi:'हिन्दी'}
const choices = Object.entries(labels) as [Locale,string][]

export default function LanguagePicker() {
  const locale=useLocale(), id=useId()
  const [open,setOpen]=useState(false)
  const root=useRef<HTMLDivElement>(null), trigger=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    // Capture this mounted element; cleanup removes this exact listener.
    const container=root.current!
    function outside(event: PointerEvent){if(!container.contains(event.target as Node))setOpen(false)}
    function closeOnEscape(event:KeyboardEvent){
      if(event.key==='Escape'){setOpen(false);trigger.current!.focus()}
    }
    document.addEventListener('pointerdown',outside)
    container.addEventListener('keydown',closeOnEscape)
    return ()=>{
      document.removeEventListener('pointerdown',outside)
      container.removeEventListener('keydown',closeOnEscape)
    }
  },[])
  function select(value:Locale){setLocale(value);setOpen(false);trigger.current!.focus()}
  return <div className="language-picker language-inline" ref={root}>
    <button type="button" ref={trigger} className="lang-toggle" aria-label={text(locale,'language')} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c6 5 6 13 0 18M12 3c-6 5-6 13 0 18"/></svg>
      <span>{labels[locale]}</span><span className="lang-chevron" aria-hidden="true"/>
    </button>
    <div className="lang-menu" id={id} hidden={!open} aria-label={text(locale,'language')}>
      {choices.map(([value,label])=><button type="button" key={value} lang={value} aria-pressed={value===locale} onClick={()=>select(value)}>{label}</button>)}
    </div>
  </div>
}
