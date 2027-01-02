import { useEffect, useRef, useState } from 'react'
import { text, useLocale } from './i18n'
import { createLocalHistory } from './storage/history'
import HistoryContent from './HistoryContent'
import {useFamily,selectPerson} from './profile/family'
import {readSavedChart} from './astro/savedChart'

type History = ReturnType<typeof createLocalHistory>
type Entry = Awaited<ReturnType<History['list']>>[number]

function SavedBirthCharts({userId}:Readonly<{userId:string}>){
 const locale=useLocale(),scope=`user:${userId}`,family=useFamily(scope)
 const c={bn:{title:'সংরক্ষিত জন্মকুণ্ডলী',empty:'এখনও কোনো জন্মকুণ্ডলী সংরক্ষণ করা হয়নি।',open:'জন্মকুণ্ডলী দেখুন',current:'বর্তমান বিশ্লেষণ'},en:{title:'Saved birth charts',empty:'No saved birth charts yet.',open:'Open birth chart',current:'Current analysis'},hi:{title:'सहेजी गई जन्मकुंडली',empty:'अभी कोई जन्मकुंडली सहेजी नहीं गई है।',open:'जन्मकुंडली देखें',current:'वर्तमान विश्लेषण'}}[locale]
 const people=family.people.filter(person=>readSavedChart(scope,person.id,person.profile))
 return <section className="saved-birth-charts"><h2>{c.title}</h2>{people.length===0?<p>{c.empty}</p>:people.map(person=><article className="journey-card" key={person.id}><h3>{person.profile.name}</h3><p>{person.profile.birthDate} · {person.profile.birthTime} · {person.profile.birthPlace}</p><div className="saved-chart-actions"><a href="#/astro" onClick={()=>selectPerson(scope,person.id)}>{c.open}</a><a href="#/current" onClick={()=>selectPerson(scope,person.id)}>{c.current}</a></div></article>)}</section>
}
export default function HistoryScreen({ userId }: Readonly<{ userId: string }>) {
  const locale = useLocale()
  const [history] = useState(() => createLocalHistory(userId))
  const [entries, setEntries] = useState<Entry[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmation, setConfirmation] = useState<Entry | 'all' | null>(null)
  const [attempt, setAttempt] = useState(0)
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    let active = true
    history.list().then((saved) => {
      if (active) { setEntries(saved); setLoading(false); setFailed(false) }
    }).catch(() => {
      if (active) { setLoading(false); setFailed(true) }
    })
    return () => { active = false; mounted.current = false }
  }, [history, attempt])

  async function confirm() {
    setBusy(true); setFailed(false)
    try {
      if (confirmation === 'all') await history.clear()
      else await history.repository(confirmation!.kind).remove(confirmation!.id)
      const saved = await history.list()
      if (mounted.current) { setEntries(saved); setConfirmation(null) }
    } catch {
      if (mounted.current) setFailed(true)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  return <section className="feature-screen history-screen glass inner-panel" aria-labelledby="history-title" aria-busy={loading || busy}>
    <p className="hero-kicker">{text(locale, 'historyEyebrow')}</p>
    <h1 id="history-title">{({bn:'সংরক্ষিত বিশ্লেষণ',en:'Saved analyses',hi:'सहेजे गए विश्लेषण'})[locale]}</h1>
    <SavedBirthCharts userId={userId}/>
    <h2>{({bn:"স্বপ্ন ও Maya কথোপকথন",en:"Dreams and Maya conversations",hi:"सपने और Maya बातचीत"})[locale]}</h2>
    <p className="hero-copy">{text(locale, 'localOnly')}</p>
    {loading && <output>{text(locale, 'loading')}</output>}
    {failed && <div role="alert"><p>{text(locale, 'historyFailed')}</p>
      <button type="button" disabled={busy} onClick={() => { setLoading(true); setFailed(false); setAttempt((value) => value + 1) }}>{text(locale, 'retry')}</button>
    </div>}
    {!loading && !failed && entries.length === 0 && <output>{text(locale, 'historyEmpty')}</output>}
    <ul className="history-list">
      {entries.map((entry) => <li className="journey-card" key={`${entry.kind}:${entry.id}`}>
        <p className="card-eyebrow">{text(locale, entry.kind)} · <time dateTime={new Date(entry.createdAt).toISOString()}>{new Date(entry.createdAt).toLocaleDateString(locale)}</time></p>
        <details><summary>{entry.title}</summary><HistoryContent kind={entry.kind} content={entry.content} /></details>
        <button type="button" disabled={busy || loading} aria-label={`${text(locale, 'deleteRecord')} ${entry.title}`} onClick={() => setConfirmation(entry)}>{text(locale, 'deleteRecord')}</button>
      </li>)}
    </ul>
    {entries.length > 0 && <button type="button" disabled={busy || loading} onClick={() => setConfirmation('all')}>{text(locale, 'clearHistory')}</button>}
    {confirmation && <fieldset className="journey-card history-confirm"><legend>{text(locale, 'confirmDelete')}</legend>
      <p>{confirmation === 'all' ? text(locale, 'clearConfirm') : `${text(locale, 'deleteConfirm')} ${confirmation.title}`}</p>
      <button type="button" disabled={busy} onClick={() => { void confirm() }}>{text(locale, busy ? 'busy' : 'confirmDelete')}</button>
      <button type="button" disabled={busy} onClick={() => setConfirmation(null)}>{text(locale, 'cancel')}</button>
    </fieldset>}
    <a className="journey-action" href="#/">{text(locale, 'back')}</a>
  </section>
}
