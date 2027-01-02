'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Answers } from '@/lib/d8/bank'
import { KindChoice } from './ShareLinks'
import type { LinkKind, ShareLink } from '@/lib/d8/link-model'
import { buildStory, cardsFor, defaultPicks, MAX_PICKS, pickMatches, type StoryCard } from './story'

const names: Record<StoryCard, string> = { genome: 'Genome', matches: 'Matches', tension: 'Tension', chromosome: 'Chromosome' }
type Drawn = { url: string; file: File; key: string }
type Props = {
  id: string
  result: { answers: Answers; scores: Record<string, unknown>; edition?: string }
  /** Whether links can be made here at all, and whether one already stands behind this person's posts. */
  links: boolean; live: boolean
  onPosted: (link: ShareLink) => void
}

/** The share cards, with the matches they name, and one button for each place to put them. */
export function ShareStory({ id, result, links, live, onPosted }: Props) {
  const story = useMemo(() => buildStory(result), [result])
  const [picks, setPicks] = useState(() => defaultPicks(story.matches))
  const [turn, setTurn] = useState({ tension: 0, chromosome: 0 })
  const [card, setCard] = useState<StoryCard>('genome')
  const [drawn, setDrawn] = useState<Partial<Record<StoryCard, Drawn>>>({})
  const [failed, setFailed] = useState<string[]>([])
  const [asking, setAsking] = useState<'facebook' | 'x' | null>(null)
  const [kind, setKind] = useState<LinkKind>('results')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const cards = useMemo(() => cardsFor(story, picks.length), [story, picks])
  const shown = cards.includes(card) ? card : 'genome'
  const kept = useRef(drawn)
  kept.current = drawn

  // A card is drawn again only when something on it changes, and it is ready before a button asks for it: a phone opens
  // its share sheet only straight after a tap.
  const keys = useMemo(() => ({ genome: pickMatches(story.matches, picks).slice(0, 3).map(m => m.id).join(), matches: pickMatches(story.matches, picks).map(m => m.id).join(), tension: String(turn.tension), chromosome: String(turn.chromosome) }), [story, picks, turn])
  useEffect(() => {
    const stop = new AbortController()
    const wait = setTimeout(() => cards.forEach(async name => {
      const key = keys[name]
      if (kept.current[name]?.key === key) return
      try {
        const r = await fetch('/api/d8/card/' + encodeURIComponent(id) + '/story', { method: 'POST', signal: stop.signal, cache: 'no-store',
          referrerPolicy: 'strict-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ card: name, picks, ...turn }) })
        if (!r.ok) throw Error()
        const file = new File([await r.blob()], 'Polyaxis-' + name + '.png', { type: 'image/png' })
        if (stop.signal.aborted) return
        const url = URL.createObjectURL(file), before = kept.current[name]
        setDrawn(all => ({ ...all, [name]: { url, file, key } }))
        setFailed(all => all.filter(x => x !== name))
        if (before) setTimeout(() => URL.revokeObjectURL(before.url), 1000)
      } catch { if (!stop.signal.aborted) setFailed(all => [...all.filter(x => x !== name), name]) }
    }), Object.keys(kept.current).length ? 350 : 0)
    return () => { clearTimeout(wait); stop.abort() }
  }, [id, cards, keys, picks, turn])
  useEffect(() => () => Object.values(kept.current).forEach(d => d && URL.revokeObjectURL(d.url)), [])

  const current = drawn[shown], ready = current?.key === keys[shown] ? current : undefined
  const chosen = pickMatches(story.matches, picks)
  const toggle = (match: string) => setPicks(all => all.includes(match) ? all.filter(x => x !== match) : all.length < MAX_PICKS ? [...all, match] : all)
  const others = shown === 'tension' ? story.tensions.length : shown === 'chromosome' ? story.chromosomes.length : 0

  function save(file: File, url: string) {
    const a = document.createElement('a')
    a.href = url; a.download = file.name
    document.body.append(a); a.click(); a.remove()
  }
  async function saveWide() {
    setBusy(true)
    try {
      const r = await fetch('/api/d8/card/' + encodeURIComponent(id) + '/wide', { method: 'POST', cache: 'no-store', referrerPolicy: 'strict-origin',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ card: 'genome', picks }) })
      if (!r.ok) throw Error()
      const file = new File([await r.blob()], 'Polyaxis-wide.png', { type: 'image/png' }), url = URL.createObjectURL(file)
      save(file, url)
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      setMessage('')
    } catch { setMessage('Could not draw the wide image. Try again.') }
    finally { setBusy(false) }
  }
  async function instagram() {
    if (!ready) return
    // The file alone. With a title or text beside it, Instagram can leave Stories off its list.
    const data = { files: [ready.file] }
    if (navigator.canShare?.(data)) {
      try { await navigator.share(data); setMessage(''); return }
      catch (error) { if (error instanceof DOMException && error.name === 'AbortError') return }
    }
    save(ready.file, ready.url)
    setMessage('Image saved. Add it to your story or a post in the Instagram app.')
  }
  async function post(to: 'facebook' | 'x') {
    const confirmed = asking === to
    if (!live && !confirmed) { setAsking(to); setMessage(''); return }
    // Opened straight from the tap, so it isn't blocked as a pop-up, and pointed at the post once the link is ready.
    const page = window.open('', '_blank')
    if (page) page.opener = null
    setBusy(true)
    try {
      const r = await fetch('/api/d8/sharing/' + encodeURIComponent(id), { method: 'POST', referrerPolicy: 'strict-origin', mode: 'same-origin', redirect: 'error',
        headers: { 'content-type': 'application/json', 'x-d8-consent': 'post' }, body: JSON.stringify({ picks, confirmed, kind }) })
      const data = await r.json().catch(() => null)
      // The link this page knew about is gone, so ask before making another.
      if (data?.confirm) { page?.close(); setAsking(to); setMessage(''); return }
      if (!r.ok) throw Error(data?.error || '')
      onPosted(data.link)
      const url = encodeURIComponent(location.origin + data.path)
      const text = (chosen.length ? 'My political genome. Some of my matches: ' + chosen.slice(0, 3).map(m => m.name).join(', ') + '. ' : 'My political genome. ') + 'Where do we agree?'
      const href = to === 'x' ? 'https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + url : 'https://www.facebook.com/sharer/sharer.php?u=' + url
      if (page) page.location.replace(href)
      else location.assign(href)
      setAsking(null)
      setMessage('Your post’s link is listed under Links. You can set an end date or revoke it there.')
    } catch (error) {
      page?.close()
      setMessage(error instanceof Error && error.message ? error.message : 'Could not prepare the post. Try again.')
    } finally { setBusy(false) }
  }

  return <div className="d8g-story">
    <h2>Your story</h2>
    <p className="note">Choose a card for Instagram or to save. Facebook and X show a wide preview with your genome and the matches you chose.</p>
    <div className="d8g-cards" role="group" aria-label="Story cards">
      {cards.map(name => <button key={name} type="button" aria-pressed={shown === name} onClick={() => setCard(name)}>
        <span className="d8g-shot" data-stale={drawn[name]?.key !== keys[name] || undefined}>
          {/* A blob made in this page, so there is nothing for next/image to optimize. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {drawn[name] ? <img src={drawn[name]!.url} alt="" width={1080} height={1920}/> : <span>{failed.includes(name) ? 'Could not draw this card' : 'Drawing…'}</span>}
        </span>
        {names[name]}
      </button>)}
    </div>
    {others > 1 && <button type="button" className="d8g-pillbtn" onClick={() => setTurn(t => shown === 'tension' ? { ...t, tension: (t.tension + 1) % others } : { ...t, chromosome: (t.chromosome + 1) % others })}>
      Show a different {shown === 'tension' ? 'tension' : 'chromosome'}</button>}
    {story.matches.length > 0 && <details className="d8g-picks">
      <summary>Choose which matches to show ({picks.length} of up to {MAX_PICKS})</summary>
      <div className="tfil">{story.matches.map(m => <button key={m.id} type="button" aria-pressed={picks.includes(m.id)} disabled={!picks.includes(m.id) && picks.length >= MAX_PICKS} onClick={() => toggle(m.id)}>{m.name}</button>)}</div>
    </details>}
    <div className="d8g-send">
      <button type="button" className="d8g-pillbtn" disabled={!ready} onClick={() => void instagram()}>Instagram</button>
      {links && <>
        <button type="button" className="d8g-pillbtn" disabled={busy} aria-expanded={live ? undefined : asking === 'facebook'} onClick={() => void post('facebook')}>Facebook</button>
        <button type="button" className="d8g-pillbtn" disabled={busy} aria-expanded={live ? undefined : asking === 'x'} onClick={() => void post('x')}>X</button>
      </>}
      <button type="button" className="d8g-pillbtn" disabled={!ready} onClick={() => ready && save(ready.file, ready.url)}>Save image</button>
      <button type="button" className="d8g-pillbtn" disabled={busy} onClick={() => void saveWide()}>Save wide image</button>
    </div>
    {asking && <div className="d8g-ask">
      <p className="note">Your post will carry a link. Its preview shows your genome and the matches you chose. Later posts use the same link, and you can revoke it at any time.</p>
      <KindChoice name="post-kind" value={kind} onChange={setKind}/>
      <button type="button" className="d8g-pillbtn" disabled={busy} onClick={() => void post(asking)}>Create link and open {asking === 'x' ? 'X' : 'Facebook'}</button>{' '}
      <button type="button" className="d8g-pillbtn" disabled={busy} onClick={() => setAsking(null)}>Cancel</button>
    </div>}
    <p role="status" className="note">{message}</p>
  </div>
}
