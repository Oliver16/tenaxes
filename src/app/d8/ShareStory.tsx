'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Answers } from '@/lib/d8/bank'
import type { ShareLink } from '@/lib/d8/link-model'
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
  const [asking, setAsking] = useState<'facebook' | 'x' | 'instagram' | null>(null)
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
  /** The link behind this person's posts. Null means there is none yet, and the page has to ask before making one. */
  const prepared = useRef<{ picks: string; link: string; until: number } | null>(null)
  useEffect(() => { if (!live) prepared.current = null }, [live])
  async function postLink(confirmed: boolean): Promise<string | null> {
    const now = Date.now(), known = prepared.current
    if (known && known.picks === picks.join() && known.until > now) return known.link
    const r = await fetch('/api/d8/sharing/' + encodeURIComponent(id), { method: 'POST', referrerPolicy: 'strict-origin', mode: 'same-origin', redirect: 'error',
      headers: { 'content-type': 'application/json', 'x-d8-consent': 'post' }, body: JSON.stringify({ picks, confirmed, kind: 'results' }) })
    const data = await r.json().catch(() => null)
    // The link this page knew about is gone, so ask before making another.
    if (data?.confirm) return null
    if (!r.ok) throw Error(data?.error || '')
    const link = location.origin + data.path
    prepared.current = { picks: picks.join(), link, until: Date.now() + 60000 }
    onPosted(data.link)
    return link
  }
  // A phone opens its share sheet only soon after a tap. If making the link took longer, it is ready for the next one.
  const late = (error: unknown) => error instanceof DOMException && error.name === 'NotAllowedError'
  const left = (error: unknown) => error instanceof DOMException && error.name === 'AbortError'
  const explain = (error: unknown) => setMessage(error instanceof Error && error.message ? error.message : 'Could not prepare the post. Try again.')

  // Some in-app browsers have no clipboard at all, and the image should still go.
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); return true } catch { return false } }

  // Instagram takes an image from a website but never a link, so the link goes on the clipboard for a Link sticker.
  async function instagram(results: boolean) {
    if (!ready) return
    setBusy(true)
    try {
      const link = results ? await postLink(true) : location.origin
      const copied = !!link && await copy(link)
      const sticker = copied ? 'Link copied. In your story, add a Link sticker and paste it.' : 'To add a link, copy it under “Share your results” and paste it into a Link sticker.'
      // The file alone. With a title or text beside it, Instagram can leave Stories off its list.
      const data = { files: [ready.file] }
      if (navigator.canShare?.(data)) {
        setMessage(sticker)
        try { await navigator.share(data); setAsking(null); return }
        catch (error) {
          if (left(error)) return
          if (late(error)) { setMessage('Your link is ready. Tap the button once more to open Instagram.'); return }
        }
      }
      setAsking(null)
      save(ready.file, ready.url)
      setMessage('Image saved. ' + sticker)
    } catch (error) { explain(error) } finally { setBusy(false) }
  }
  async function post(to: 'facebook' | 'x') {
    const confirmed = asking === to
    if (!live && !confirmed) { setAsking(to); setMessage(''); return }
    // On a phone, Facebook's web address is handed to its app, which can lose the link. The phone's own share sheet keeps it.
    const sheet = to === 'facebook' && typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches
    // Opened straight from the tap, so it isn't blocked as a pop-up, and pointed at the post once the link is ready.
    const page = sheet ? null : window.open('', '_blank')
    if (page) page.opener = null
    setBusy(true)
    try {
      const link = await postLink(confirmed)
      if (!link) { page?.close(); setAsking(to); setMessage(''); return }
      setAsking(null)
      setMessage('Your post’s link is listed under “Share your results”. You can set an end date or revoke it there.')
      const url = encodeURIComponent(link), facebook = 'https://www.facebook.com/sharer/sharer.php?u=' + url
      if (sheet) {
        // The address alone: Facebook builds the preview from it, and can ignore an address mixed in with text.
        try { await navigator.share({ url: link }) }
        catch (error) {
          if (late(error)) setMessage('Your link is ready. Tap Facebook once more.')
          else if (!left(error)) location.assign(facebook)
        }
        return
      }
      const text = (chosen.length ? 'My political genome. Some of my matches: ' + chosen.slice(0, 3).map(m => m.name).join(', ') + '. ' : 'My political genome. ') + 'Where do we agree?'
      const href = to === 'x' ? 'https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + url : facebook
      if (page) page.location.replace(href)
      else location.assign(href)
    } catch (error) {
      page?.close()
      explain(error)
    } finally { setBusy(false) }
  }

  return <div className="d8g-story">
    <h2>Your story</h2>
    <p className="note">Choose a card for Instagram or to save. Facebook and X posts carry a link to your results, with a wide picture of your genome and the matches you chose.</p>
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
      <button type="button" className="d8g-pillbtn" disabled={!ready || busy} aria-expanded={asking === 'instagram'} onClick={() => { if (links) { setAsking(asking === 'instagram' ? null : 'instagram'); setMessage(''); if (live) void postLink(false).catch(() => {}) } else void instagram(false) }}>Instagram</button>
      {links && <>
        <button type="button" className="d8g-pillbtn" disabled={busy} aria-expanded={live ? undefined : asking === 'facebook'} onClick={() => void post('facebook')}>Facebook</button>
        <button type="button" className="d8g-pillbtn" disabled={busy} aria-expanded={live ? undefined : asking === 'x'} onClick={() => void post('x')}>X</button>
      </>}
      <button type="button" className="d8g-pillbtn" disabled={!ready} onClick={() => ready && save(ready.file, ready.url)}>Save image</button>
      <button type="button" className="d8g-pillbtn" disabled={busy} onClick={() => void saveWide()}>Save wide image</button>
    </div>
    {asking === 'instagram' && <div className="d8g-ask">
      <p className="note">Instagram won’t take a link from a website, so we copy one for you. In your story, add a <b>Link sticker</b> and paste it. {live ? 'It opens your read-only results.' : 'A link to your results opens a read-only copy: your genome, matches, tensions and the answers behind them, including religion and personal beliefs. You can revoke it at any time.'}</p>
      <div className="d8g-send">
        <button type="button" className="d8g-pillbtn" disabled={busy || !ready} onClick={() => void instagram(true)}>{live ? 'Share with my results link' : 'Create link and share'}</button>
        <button type="button" className="d8g-pillbtn" disabled={busy || !ready} onClick={() => void instagram(false)}>Link to {location.host} instead</button>
      </div>
    </div>}
    {(asking === 'facebook' || asking === 'x') && <div className="d8g-ask">
      <p className="note">Your post will carry a link to a read-only copy of your results: your genome, matches, tensions and the answers behind them, including religion and personal beliefs. Its preview shows your genome and the matches you chose. Later posts use the same link, and you can revoke it at any time.</p>
      <button type="button" className="d8g-pillbtn" disabled={busy} onClick={() => void post(asking)}>Create link and {asking === 'x' ? 'open X' : 'share to Facebook'}</button>{' '}
      <button type="button" className="d8g-pillbtn" disabled={busy} onClick={() => setAsking(null)}>Cancel</button>
    </div>}
    <p role="status" className="note">{message}</p>
  </div>
}
