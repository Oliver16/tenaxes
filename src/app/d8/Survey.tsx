'use client'

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import SaveGuest from '@/components/SaveGuest'
import D8Account from '@/components/D8Account'
import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { choicesFor, route, validateAnswers, type Answer, type Answers, type Route } from '@/lib/d8/bank'
import { GENOME_MAP, ladder, surveyChoices, whereIs } from './genome-map'
import './survey.css'
import { surveyQuestions, caseQuestions, caseEdits } from '@/lib/d8/survey-questions'
import originalEdits from '@/lib/d8/survey-copy.json'

const VERSION = '08.9'
const AGREEMENT = ['sd', 'd', 'n', 'a', 'sa']
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)

/** How long a new question must be on screen before it takes an answer, and the least time between two answers. */
const SETTLE = 400, BETWEEN = 700
const SAVE_DELAY = 400, SAVE_TIMEOUT = 20000, SUBMIT_TIMEOUT = 45000

type Save = 'idle' | 'pending' | 'saving' | 'saved'
type Trouble = null | 'offline' | 'error'
/** Saving has stopped until the person decides: the survey changed version, or the draft on the server is gone. */
type Blocked = null | 'version' | 'gone'
type Draft = { edition?: string; answers: Answers; revision: number }
type Change = { slot: string; to: Answer; from?: Answer }
type Clash = { slot: string; kept: Answer; dropped: Answer }
type Notice = { text: string; clashes?: Clash[] }

/** Stems mark emphasis as **word**. Render it as bold without touching HTML. */
function Rich({ text }: { text: string }) {
  return <>{text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>))}</>
}

const plain = (text: string) => text.split('**').join('')
const plural = (n: number, one: string, many = one + 's') => n + ' ' + (n === 1 ? one : many)
const passed = (v: Answer | undefined) => v === 'unsure' || v === 'skip'

/** Number keys reach the first nine answers; the few longer lists go on with letters. */
const keyFor = (i: number) => (i < 9 ? String(i + 1) : String.fromCharCode(65 + i - 9))

function same(a: Answer | undefined, b: Answer | undefined): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every(x => b.includes(x))
  return a === b
}

/** What has been answered here that the server has not confirmed. */
function changes(from: Answers, to: Answers): Change[] {
  if (from === to) return []
  return Object.keys(to).filter(k => !same(from[k], to[k])).map(k => ({ slot: k, to: to[k], from: from[k] }))
}

/** Put unsent changes on top of the server's answers. If both sides changed one question, the saved answer stays. */
function merge(server: Answers, mine: Change[]): { answers: Answers; clashes: Clash[] } {
  const answers = { ...server }, clashes: Clash[] = []
  for (const { slot, to, from } of mine) {
    const theirs = server[slot]
    if (same(theirs, to)) continue
    if (theirs !== undefined && !same(theirs, from)) clashes.push({ slot, kept: theirs, dropped: to })
    else answers[slot] = to
  }
  return { answers, clashes }
}

/* Unsent answers are also kept in this browser until the server confirms them, so a reload or a crash cannot lose them.
   Each open page writes its own entry. An entry holds only the unsent changes, and is removed once they are saved. */
const BACKUP = 'polyaxis-d8-unsent:', PACE = 'polyaxis-d8-pace'
const BACKUP_AGE = 30 * 24 * 3600 * 1000
type Backup = { edition?: string; v: string; rev: number; at: number; mine: Change[]; check: [string, Answer][] }

function readBackups(server: Draft, prefix: string): { key: string; raw: string; mine: Change[] }[] {
  const found: { key: string; raw: string; at: number; mine: Change[] }[] = []
  try {
    for (const key of Object.keys(window.localStorage).filter(k => k.startsWith(prefix))) {
      const raw = window.localStorage.getItem(key) ?? ''
      let b: Backup | null = null
      try { b = JSON.parse(raw) as Backup } catch { /* unreadable: drop it below */ }
      if (!b || b.v !== VERSION || !Array.isArray(b.mine) || !Array.isArray(b.check) || !(Date.now() - b.at < BACKUP_AGE)) {
        window.localStorage.removeItem(key); continue
      }
      // Only for the draft it was made from: a draft that has since been submitted, or someone else's, must not receive it.
      const fits = b.check.filter(([slot, v]) => same(server.answers[slot], v)).length
      if (!server.revision && b.rev === 0 && !found.length) server.edition = b.edition
      if (b.edition !== server.edition) continue
      if (b.rev > server.revision || fits < b.check.length * 0.6) continue
      const mine = b.mine.filter(c => c && typeof c.slot === 'string' && validateAnswers({ [c.slot]: c.to }))
      found.push({ key, raw, at: b.at, mine })
    }
  } catch { /* storage is blocked */ }
  return found.sort((a, b) => a.at - b.at)
}

function writeBackup(key: string, stored: Draft, latest: Answers): boolean {
  try {
    const mine = changes(stored.answers, latest)
    if (!mine.length) { window.localStorage.removeItem(key); return true }
    const check = Object.entries(stored.answers).slice(-10)
    const b: Backup = { v: VERSION, edition: stored.edition, rev: stored.revision, at: Date.now(), mine, check }
    window.localStorage.setItem(key, JSON.stringify(b))
    return true
  } catch { return false }
}

function dropBackup(key: string, raw?: string) {
  try { if (raw === undefined || window.localStorage.getItem(key) === raw) window.localStorage.removeItem(key) } catch { /* blocked */ }
}

/** Fetch that gives up, so a hung connection turns into a retry. */
async function timed(url: string, init: RequestInit, ms: number): Promise<Response> {
  const stop = new AbortController()
  const t = setTimeout(() => stop.abort(), ms)
  try { return await fetch(url, { ...init, signal: stop.signal }) } finally { clearTimeout(t) }
}

async function readDraft(owner:string): Promise<Draft> {
  const res = await timed('/api/d8/progress', { cache: 'no-store', headers:{'x-d8-owner':owner} }, SAVE_TIMEOUT)
  if (res.status === 404 || res.status === 204) return { answers: {}, revision: 0, edition: 'cases-1' }
  if (!res.ok) throw new Error(String(res.status))
  const b = (await res.json()) as { answers?: unknown; revision?: unknown; edition?: string } | null
  const raw = b && b.answers && typeof b.answers === 'object' ? (b.answers as Record<string, unknown>) : {}
  // One answer that no longer fits the survey must not cost the person all the others.
  const answers = (validateAnswers(raw) ? raw : Object.fromEntries(Object.entries(raw).filter(([k, v]) => validateAnswers({ [k]: v })))) as Answers
  return { answers, edition: b?.revision ? b.edition : 'cases-1', revision: b && typeof b.revision === 'number' ? b.revision : 0 }
}

/** Rough time left, from this person's own pace. Rounded coarsely because it is only an estimate. */
function timeLeft(paces: number[], remaining: number): string | null {
  if (paces.length < 20 || !remaining) return null
  const min = (paces.reduce((a, b) => a + b, 0) / paces.length) * remaining / 60000
  if (min < 3) return 'a few minutes'
  if (min < 10) return Math.round(min) + ' minutes'
  if (min < 57.5) return Math.round(min / 5) * 5 + ' minutes'
  const ten = Math.round(min / 10) * 10, h = Math.floor(ten / 60), m = ten % 60
  return h + (h === 1 ? ' hour' : ' hours') + (m ? ' ' + m + ' min' : '')
}

async function errorText(res: Response): Promise<string> {
  const body = (await res.clone().json().catch(() => null)) as { error?: unknown } | null
  return body && typeof body.error === 'string' ? body.error : ''
}

function tryRoute(answers: Answers): Route | null {
  try { return route(answers) } catch { return null }
}

function answerLabel(questions: typeof surveyQuestions, slot: string, v: Answer): string {
  if (v === 'unsure') return 'Not sure'
  if (v === 'skip') return 'Skipped'
  const q = questions[slot]
  return (Array.isArray(v) ? v : [v]).map(c => q.options[c] ?? c).join(' · ')
}

/** The next question without an answer after this one, or the first one anywhere. */
function nextOpen(r: Route, slot: string | null): string | null {
  const open = new Set(r.remaining)
  return r.active.slice(slot ? r.active.indexOf(slot) + 1 : 0).find(s => open.has(s)) ?? r.remaining[0] ?? null
}

const SECTION: Record<string, string> = {}
const sectionOf = (slot: string) => (SECTION[slot] ??= whereIs(slot)?.chromosome ?? 'Other questions')
const SECTIONS = [...GENOME_MAP.map(c => c.name), 'Other questions']

/** Every answer so far, by section. A section's rows are drawn only once it is opened or a search asks for them. */
const ReviewList = memo(function ReviewList({ r, onOpen, revised, toggleRevised, questions }: { questions: typeof surveyQuestions; revised: boolean; toggleRevised: () => void; r: Route; onOpen: (slot: string) => void }) {
  const revisions = questions === caseQuestions ? caseEdits : originalEdits
  const [find, setFind] = useState('')
  const [only, setOnly] = useState(false)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const rows = useMemo(() => r.active.filter(s => own(r.used, s)).map(slot => {
    const label = answerLabel(questions, slot, r.used[slot])
    return { slot, label, pass: passed(r.used[slot]), text: (plain(questions[slot].stem) + ' ' + plain(questions[slot].lead ?? '') + ' ' + label).toLowerCase() }
  }), [r, questions])
  const words = find.trim().toLowerCase()
  const filtering = revised || only || words !== ''
  const shown = rows.filter(x => (!revised || own(revisions, x.slot)) && (!only || x.pass) && x.text.includes(words))
  const passes = rows.filter(x => x.pass).length
  const list = (items: typeof rows) => (
    <ol>
      {items.map(x => (
        <li key={x.slot}>
          <button type="button" onClick={() => onOpen(x.slot)}>
            <span>
              {x.slot.startsWith('CU-09/Repair/') && questions[x.slot].lead && <>{questions[x.slot].lead} </>}
              <Rich text={questions[x.slot].stem} />
            </span>
            <small>{x.label}</small>
          </button>
        </li>
      ))}
    </ol>
  )
  return (
    <div className="d8s-list">
      <div className="d8s-find">
        <label><span className="d8s-sr">Search your answers</span>
          <input type="search" value={find} onChange={e => setFind(e.target.value)} placeholder="Search your answers" autoComplete="off" /></label>
        <button type="button" className="d8s-quiet" aria-pressed={revised} onClick={toggleRevised}>Rewritten questions ({rows.filter(x => own(revisions, x.slot)).length})</button>
        <button type="button" className="d8s-quiet" aria-pressed={only} onClick={() => setOnly(v => !v)}>Not sure or skipped ({passes})</button>
      </div>
      <p className="d8s-note" role="status">{filtering ? (shown.length ? plural(shown.length, 'answer') + ' found' : 'No answers match.') : 'Open a section, then choose an answer to change it.'}</p>
      {SECTIONS.map(name => {
        const items = shown.filter(x => sectionOf(x.slot) === name)
        if (!items.length) return null
        const isOpen = filtering || !!open[name]
        return (
          <details key={name} className="d8s-group" open={isOpen}>
            <summary onClick={e => { e.preventDefault(); if (!filtering) setOpen(o => ({ ...o, [name]: !o[name] })) }}><span>{name}</span><small>{items.length}</small></summary>
            {isOpen && list(items)}
          </details>
        )
      })}
    </div>
  )
})

/** Long lists of definitions fold away on a phone, so the answers are not two screens down. */
function Help({ text, fold }: { text: string; fold: boolean }) {
  const [open, setOpen] = useState(false)
  const parts = text.split('. ').map((x, i, all) => (i < all.length - 1 ? x + '.' : x))
  const at = fold ? parts.findIndex(x => /\bmeans\b/.test(x)) : -1
  if (at < 1) return <p className="d8s-help"><Rich text={text} /></p>
  return (
    <p className={'d8s-help d8s-fold' + (open ? ' d8s-open' : '')}>
      <Rich text={parts.slice(0, at).join(' ')} />{' '}
      <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? 'Hide what these mean' : 'What do these mean?'}</button>
      <span className="d8s-more"><Rich text={parts.slice(at).join(' ')} /></span>
    </p>
  )
}

export default function Survey({showFirstQuestion}: {showFirstQuestion:boolean}) {
  const {user,loading}=useAuth()
  const owner=user?.id ?? 'guest'
  const survey = <SurveySession key={owner} owner={owner} initializing={loading} showFirstQuestion={!user && showFirstQuestion}/>
  return user ? <D8Account key={owner}>{survey}</D8Account> : survey
}

function SurveySession({owner,initializing,showFirstQuestion}:{owner:string;initializing:boolean;showFirstQuestion:boolean}) {
  const prefix = BACKUP + owner + ':'
  const [edition, setEdition] = useState<string | undefined>('cases-1')
  const questions = edition === 'cases-1' ? caseQuestions : surveyQuestions
  const paceKey = PACE + ':' + owner
  const [completed,setCompleted] = useState('')
  const [initialized,setInitialized] = useState(false)
  useEffect(()=>{ if(!initializing)setInitialized(true) },[initializing])
  const router = useRouter()
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [answers, setAnswers] = useState<Answers>({})
  const [cursor, setCursor] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [save, setSave] = useState<Save>('idle')
  const [trouble, setTrouble] = useState<Trouble>(null)
  const [blocked, setBlocked] = useState<Blocked>(null)
  const [backedUp, setBackedUp] = useState(true)
  const [spoken, setSpoken] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [showClashes, setShowClashes] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [failure, setFailure] = useState<null | 'server' | 'offline' | 'unsaved'>(null)
  const [updating, setUpdating] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [revised, setRevised] = useState(false)
  useEffect(() => {
    setUpdating(window.location.hash === '#update')
    if (window.location.hash === '#revised') {
      setRevised(true)
      setReviewing(true)
    }
  }, [])
  const [showMap, setShowMap] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [paces, setPaces] = useState<number[]>([])

  // What the server last confirmed, and the newest answers here. They are the same object once everything is saved.
  const stored = useRef<Draft>({ edition: 'cases-1', answers: {}, revision: 0 })
  const latest = useRef<Answers>(stored.current.answers)
  const running = useRef<Promise<boolean> | null>(null)
  const halted = useRef<Blocked>(null)
  const troubled = useRef(false)
  const refreshing = useRef(false)
  const fails = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const retry = useRef<ReturnType<typeof setTimeout>>()
  const backupKey = useRef('')
  const backupOk = useRef(true)
  const adopted = useRef<{ key: string; raw: string }[]>([])
  const cursorNow = useRef<string | null>(null)
  const dirty = () => stored.current.answers !== latest.current

  const backup = useCallback(() => {
    backupKey.current ||= prefix + Math.random().toString(36).slice(2)
    backupOk.current = writeBackup(backupKey.current, stored.current, latest.current)
    setBackedUp(backupOk.current)
  }, [prefix])

  /** Take the server's draft and put unsent changes back on top of it. */
  const absorb = useCallback((server: Draft, mine: Change[], fresh: boolean): Clash[] => {
    const merged = merge(server.answers, mine)
    const clean = !changes(server.answers, merged.answers).length
    stored.current = server
    latest.current = clean ? server.answers : merged.answers
    setAnswers(latest.current)
    if (fresh) setCursor(null)
    else {
      // If another page has just answered the question on screen, go on to one that is still open.
      const r = tryRoute(latest.current), at = cursorNow.current
      if (r && (!at || !r.active.includes(at) || (own(r.used, at) && !mine.some(c => c.slot === at)))) { moved.current = true; setCursor(nextOpen(r, at)) }
    }
    return merged.clashes
  }, [])

  const clashNotice = (clashes: Clash[]): Notice => ({
    text: 'You answered this survey in another tab or on another device too. We combined the answers. '
      + (clashes.length === 1 ? 'One question had two different answers, so we kept the one that was saved first.'
        : clashes.length + ' questions had two different answers, so we kept the ones that were saved first.'),
    clashes,
  })

  const run = useCallback(async (): Promise<boolean> => {
    let tries = 0
    const clashes: Clash[] = []
    let merged = false
    try {
      while (stored.current.answers !== latest.current) {
        const sending = latest.current
        setSave('saving')
        const body = JSON.stringify({ answers: sending, edition: stored.current.edition, revision: stored.current.revision, version: VERSION })
        // keepalive lets a save finish after the page has closed. Browsers cap it at 64 KB; a full survey is about 17 KB.
        const res = await timed('/api/d8/progress', {
          method: 'PUT', headers: { 'Content-Type': 'application/json', 'x-d8-owner': owner }, body, keepalive: body.length < 60000,
        }, SAVE_TIMEOUT)
        if (res.status === 409) {
          if (/refresh/i.test(await errorText(res))) { halted.current = 'version'; break }
          if (++tries > 5) throw new Error('409')
          const server = await readDraft(owner)
          if (server.revision < stored.current.revision) { halted.current = 'gone'; break }
          if (server.edition !== stored.current.edition) { halted.current = 'version'; break }
          clashes.push(...absorb(server, changes(stored.current.answers, latest.current), false))
          merged = true
          backup()
          continue
        }
        if (!res.ok) throw new Error(String(res.status))
        const saved = (await res.json().catch(() => null)) as { revision?: unknown } | null
        if (!saved || typeof saved.revision !== 'number') throw new Error('revision')
        stored.current = { edition: stored.current.edition, answers: sending, revision: saved.revision }
        backup()
      }
      if (clashes.length) setNotice(clashNotice(clashes))
      else if (merged) setNotice({ text: 'Answers from another tab or device were added here. Nothing was lost.' })
      if (halted.current) { setBlocked(halted.current); setSave('pending'); return false }
      adopted.current.forEach(b => dropBackup(b.key, b.raw)); adopted.current = []
      fails.current = 0
      if (troubled.current) setSpoken('Connection restored. All your answers are saved.')
      troubled.current = false
      setTrouble(null); setSave('saved')
      return true
    } catch {
      if (clashes.length) setNotice(clashNotice(clashes))
      const offline = navigator.onLine === false
      if (!troubled.current) setSpoken((offline ? 'You are offline. ' : 'Your answers cannot be saved right now. ')
        + (backupOk.current ? 'They are kept in this browser and will be sent automatically.' : 'Keep this page open until they are sent.'))
      troubled.current = true
      setTrouble(offline ? 'offline' : 'error'); setSave('pending')
      retry.current = setTimeout(() => { void flushRef.current() }, Math.min(30000, 2000 * 2 ** fails.current++) * (0.8 + Math.random() * 0.4))
      return false
    }
  }, [absorb, backup, owner])

  /** Write the newest answers. Resolves true once the server holds them. One save runs at a time. */
  const flush = useCallback((): Promise<boolean> => {
    if (running.current) return running.current
    clearTimeout(timer.current); timer.current = undefined
    clearTimeout(retry.current)
    if (stored.current.answers === latest.current) return Promise.resolve(true)
    if (halted.current) return Promise.resolve(false)
    const p = run().finally(() => { running.current = null })
    running.current = p
    return p
  }, [run])
  const flushRef = useRef(flush)
  flushRef.current = flush

  const update = useCallback((next: Answers) => {
    latest.current = next
    setAnswers(next)
    setSave('pending')
    backup()
    if (!timer.current && !troubled.current) timer.current = setTimeout(() => { timer.current = undefined; void flush() }, SAVE_DELAY)
  }, [flush, backup])

  useEffect(() => {
    if (!initialized) return
    let live = true
    setPhase('loading')
    readDraft(owner).then(server => {
      if (!live) return
      const kept = readBackups(server, prefix)
      setEdition(server.edition)
      let mine: Change[] = []
      for (const b of kept) mine = [...mine.filter(c => !b.mine.some(d => d.slot === c.slot)), ...b.mine]
      adopted.current = kept.map(({ key, raw }) => ({ key, raw }))
      const clashes = absorb(server, mine, true)
      if (clashes.length) setNotice(clashNotice(clashes))
      if (dirty()) { backup(); setSave('pending'); void flush() }
      else {
        kept.forEach(b => dropBackup(b.key, b.raw)); adopted.current = []
        setSave(Object.keys(server.answers).length ? 'saved' : 'idle')
      }
      try {
        const p = JSON.parse(window.localStorage.getItem(paceKey) ?? '[]') as unknown
        if (Array.isArray(p) && Object.keys(server.answers).length) setPaces(p.filter(n => typeof n === 'number' && n > 0).slice(-60))
      } catch { /* no pace yet */ }
      setPhase('ready')
    }).catch(() => { if (live) setPhase('failed') })
    return () => { live = false }
  }, [attempt, absorb, backup, flush, prefix, paceKey, initialized, owner])

  // Send at once when the page is hidden or closed, and again as soon as the connection or the page comes back.
  useEffect(() => {
    const send = () => { if (dirty()) void flushRef.current() }
    const again = () => { fails.current = 0; send() }
    const seen = () => { away.current = true; if (document.visibilityState === 'hidden') send(); else again() }
    const leaving = (e: BeforeUnloadEvent) => {
      // An ordinary save in progress finishes on its own. Ask only when saving has failed or nothing backs it up.
      if (dirty() && !refreshing.current && (troubled.current || halted.current || !backupOk.current)) { e.preventDefault(); e.returnValue = '' }
    }
    window.addEventListener('pagehide', send)
    window.addEventListener('online', again)
    document.addEventListener('visibilitychange', seen)
    window.addEventListener('beforeunload', leaving)
    return () => {
      window.removeEventListener('pagehide', send)
      window.removeEventListener('online', again)
      document.removeEventListener('visibilitychange', seen)
      window.removeEventListener('beforeunload', leaving)
      send()
      clearTimeout(retry.current)
    }
  }, [])
  useEffect(() => {
    if (phase !== 'failed') return
    const again = () => setAttempt(n => n + 1)
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [phase])

  const r = useMemo(() => tryRoute(answers), [answers])
  const current = r ? (cursor && r.active.includes(cursor) ? cursor : r.remaining[0] ?? null) : null
  cursorNow.current = current
  const q = current ? questions[current] : null
  const choices = useMemo(() => (r && current ? surveyChoices(current, choicesFor(current, r.used)) : []), [r, current])
  const isScale = !!q && !q.multi && choices.length === 5 && AGREEMENT.every(c => choices.includes(c))
  // answers that run in order are drawn as one joined ladder, with any off-ladder answer set apart below it
  const rungs = useMemo(() => (q && current && !q.multi && !isScale ? ladder(current, choices) : null), [q, current, choices, isScale])

  // A multi-select starts from what was already chosen for this question.
  useEffect(() => {
    const v = current ? answers[current] : undefined
    setPicked(Array.isArray(v) ? v.filter(c => choices.includes(c)) : [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current])

  /* Moving between questions. The new question takes focus, so a screen reader reads it out, and its top is brought into view. */
  const card = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const noticeBox = useRef<HTMLDivElement | null>(null)
  const clashBox = useRef<HTMLDivElement | null>(null)
  const arrived = useRef(0), acted = useRef(-BETWEEN), openAt = useRef(0), away = useRef(false)
  const moved = useRef(false)
  const go = useCallback((slot: string | null) => { moved.current = true; setFailure(null); setCursor(slot) }, [])
  const place = useCallback(() => {
    const el = clashBox.current ?? card.current
    if (!el) return
    const box = el.getBoundingClientRect()
    if (box.top < 0 || (box.top > 16 && box.bottom > window.innerHeight)) window.scrollBy({ top: box.top - 12, behavior: 'instant' as ScrollBehavior })
  }, [])
  useLayoutEffect(() => {
    if (phase !== 'ready') return
    arrived.current = performance.now(); away.current = false
    if (!moved.current) return // the first question after loading: there was no earlier tap to guard against
    moved.current = false
    openAt.current = arrived.current + SETTLE
    if (document.activeElement?.tagName === 'INPUT') return // typing in the review search: a merge from another tab must not pull focus away
    heading.current?.focus({ preventScroll: true })
    place()
  }, [current, phase, place])
  useEffect(() => {
    const box = noticeBox.current?.getBoundingClientRect()
    if (box && (box.top < 0 || box.bottom > window.innerHeight)) window.scrollBy({ top: box.top - 12, behavior: 'instant' as ScrollBehavior })
  }, [notice, blocked])

  /* A second tap meant for the last question must not answer this one. Answers count only once the question has settled,
     and a press that began before then does not count even if it ends later. */
  const settled = () => performance.now() >= Math.max(openAt.current, acted.current + BETWEEN)
  const press = useRef<{ ok: boolean; at: number } | null>(null)
  useEffect(() => {
    const down = () => { press.current = { ok: settled(), at: performance.now() } }
    const cancel = () => { press.current = null }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointercancel', cancel, true)
    return () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('pointercancel', cancel, true) }
  }, [])
  const ready = useCallback((byKey = false) => {
    const p = press.current
    press.current = null
    return settled() && (byKey || !p || p.ok || performance.now() - p.at > 2000)
  }, [])

  /** Record an answer now; the move to the next question may follow a moment later. */
  const commit = useCallback((slot: string, value: Answer) => {
    const now = performance.now(), took = now - arrived.current
    if (!own(latest.current, slot) && !away.current && took < 180000) setPaces(p => {
      const next = [...p, Math.round(took + 340)].slice(-60)
      try { window.localStorage.setItem(paceKey, JSON.stringify(next)) } catch { /* blocked */ }
      return next
    })
    acted.current = now
    update({ ...latest.current, [slot]: value })
    setNotice(n => (n?.clashes ? n : null))
  }, [update, paceKey])
  const advance = useCallback((slot: string) => {
    const nr = tryRoute(latest.current)
    if (nr) go(nextOpen(nr, slot))
  }, [go])
  const give = useCallback((slot: string, value: Answer) => { commit(slot, value); advance(slot) }, [commit, advance])

  // A single-choice answer is one tap: the choice lights up for a moment so it is seen, then the next question arrives.
  const [pending, setPending] = useState<string | null>(null)
  const pendingTimer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(pendingTimer.current), [])
  const choose = useCallback((slot: string, value: Answer) => {
    if (pendingTimer.current) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setCursor(slot); setPicked([])
    setPending(slot)
    commit(slot, value)
    pendingTimer.current = setTimeout(() => {
      pendingTimer.current = undefined
      setPending(null)
      advance(slot)
    }, still ? 120 : 340)
  }, [commit, advance])

  const toggle = useCallback((code: string) => {
    if (!q) return
    setPicked(p => {
      if (p.includes(code)) return p.filter(c => c !== code)
      if (q.exclusive.includes(code)) return [code]
      return [...p.filter(c => !q.exclusive.includes(c)), code]
    })
  }, [q])

  const back = useCallback(() => {
    if (!r || !r.active.length || pendingTimer.current) return
    const at = current ? r.active.indexOf(current) : r.active.length
    if (at > 0) go(r.active[at - 1])
  }, [r, current, go])

  const submit = useCallback(async () => {
    if (submitting) return
    setSubmitting(true); setFailure(null)
    try {
      if (dirty() && !(await flush())) { if (!halted.current) setFailure('unsaved'); return }
      const res = await timed('/api/d8/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-d8-owner': owner },
        body: JSON.stringify({ version: VERSION, edition: stored.current.edition, answers: latest.current, revision: stored.current.revision }),
      }, SUBMIT_TIMEOUT)
      if (res.status === 409) {
        if (/refresh/i.test(await errorText(res))) { halted.current = 'version'; setBlocked('version'); return }
        const server = await readDraft(owner)
        if (server.revision < stored.current.revision) { halted.current = 'gone'; setBlocked('gone'); return }
        if (server.edition !== stored.current.edition) { halted.current = 'version'; setBlocked('version'); return }
        absorb(server, [], false); setSave('saved')
        setNotice({ text: 'Some answers were changed in another tab or on another device after this page loaded. The newest saved answers are now shown. Check them, then submit again.' })
        return
      }
      const body = (await res.json().catch(() => null)) as { sessionId?: unknown; remaining?: unknown } | null
      if (res.status === 422) {
        const open = Array.isArray(body?.remaining) ? body?.remaining.find(s => typeof s === 'string' && own(questions, s)) : undefined
        setNotice({ text: 'A question on your path still needs an answer before you can submit.' })
        go(open ?? null)
        return
      }
      if (!res.ok || !body || typeof body.sessionId !== 'string') { setFailure('server'); return }
      try { window.localStorage.removeItem(paceKey) } catch { /* blocked */ }
      try {
        const channel = new BroadcastChannel('polyaxis-finished-' + owner)
        channel.postMessage({revision:stored.current.revision,id:body.sessionId})
        channel.close()
      } catch { /* history remains available without browser messaging */ }
      router.push('/d8/results/' + encodeURIComponent(body.sessionId))
    } catch {
      setFailure(navigator.onLine === false ? 'offline' : 'server')
    } finally {
      setSubmitting(false)
    }
  }, [submitting, flush, absorb, router, go, paceKey, owner, questions])

  /** The draft on the server is gone. Either begin again, or save this page's answers as a new draft. */
  const resolveGone = useCallback((keep: boolean) => {
    setCompleted(''); halted.current = null; setBlocked(null); setFailure(null)
    stored.current = { edition: keep ? stored.current.edition : 'cases-1', answers: {}, revision: 0 }
    setEdition(stored.current.edition)
    if (keep) { latest.current = { ...latest.current }; backup(); setSave('pending'); void flush(); return }
    latest.current = stored.current.answers
    dropBackup(backupKey.current); fails.current = 0; troubled.current = false
    setTrouble(null); setSave('idle'); setAnswers(latest.current); go(null)
  }, [backup, flush, go])

  // Number keys choose an answer. Enter continues a multi-select, unless a button or link has the focus: then it presses that.
  useEffect(() => {
    if (phase !== 'ready' || !q || !current || reviewing || completed) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || t?.closest('dialog') || t?.isContentEditable || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      const i = choices.findIndex((_, n) => keyFor(n) === e.key.toUpperCase())
      if (i >= 0) {
        e.preventDefault()
        if (!ready(true)) return
        if (q.multi) toggle(choices[i]); else choose(current, choices[i])
      } else if (e.key === 'Enter' && q.multi && picked.length && !t?.closest('button,a,summary')) {
        e.preventDefault()
        if (ready(true)) give(current, picked)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, completed, q, current, choices, picked, reviewing, give, toggle, choose, ready])

  // Which bands have been answered so far, for the progress map. One band is decided by its own question.
  const map = useMemo(() => {
    const used = r ? r.used : {}
    return GENOME_MAP.map(c => ({
      id: c.id, name: c.name,
      bands: c.regions.flatMap(reg => reg.bands.map(b => ({ id: b.id, state: !own(used, b.slot) ? '' : passed(used[b.slot]) ? 'pass' : 'read' }))),
    }))
  }, [r])

  const openAnswer = useCallback((slot: string) => {
    if (pendingTimer.current) return
    setReviewing(revised); go(slot)
    // The list closes in the same update and the page gets shorter, so put the question in view once that has happened.
    requestAnimationFrame(() => requestAnimationFrame(place))
  }, [go, place, revised])

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel('polyaxis-finished-' + owner)
    channel.onmessage = ({data}) => {
      if (data?.revision && data.revision === stored.current.revision &&
          typeof data.id === 'string' && /^[a-f0-9-]{36}$/.test(data.id)) {
        halted.current = 'gone'
        setCompleted(data.id)
        setBlocked('gone')
      }
    }
    return () => channel.close()
  }, [owner])

  useEffect(() => {
    if (owner !== 'guest') return
    const prepare = async () => {
      if (phase !== 'ready' || submitting || blocked) return 'Wait for your survey to finish saving before signing in.'
      const answer = current ? answers[current] : undefined
      if (q?.multi && !same(picked, Array.isArray(answer) ? answer : []))
        return 'Close this window and press Continue to record your selections before signing in.'
      if (!await flush() || dirty()) return 'Your latest answers haven’t synced. Reconnect and try again before signing in.'
      return ''
    }
    const check = (e: Event) => { (e as CustomEvent).detail.ready = prepare() }
    window.addEventListener('d8-before-auth', check)
    return () => window.removeEventListener('d8-before-auth', check)
  }, [owner, phase, submitting, blocked, current, answers, picked, q, flush])

  const checkingProgress = phase === 'loading'
  if (checkingProgress && !showFirstQuestion) return <main className="d8s"><div className="d8s-wrap"><p className="d8s-k">Survey</p><h1>Polyaxis</h1><div className="d8s-card" role="status">Loading your progress…</div></div></main>
  if (phase === 'failed' || !r) {
    return (
      <main className="d8s"><div className="d8s-wrap"><p className="d8s-k">Survey</p><h1>Polyaxis</h1>
        <div className="d8s-card" role="alert">
          <h2>{phase === 'failed' ? 'Your progress could not be loaded' : 'These saved answers could not be read'}</h2>
          <p className="d8s-note">Nothing has been changed or lost. Check your connection and try again.</p>
          <p className="d8s-actions"><button type="button" className="d8s-primary" onClick={() => setAttempt(n => n + 1)}>Try again</button></p>
        </div></div></main>
    )
  }

  const done = Object.keys(r.used).length
  const passes = Object.values(r.used).filter(passed).length
  const homeBand = current ? whereIs(current)?.band : undefined
  const bands = map.flatMap(c => c.bands)
  const readBands = bands.filter(b => b.state === 'read').length
  const flashing = pending !== null && pending === current
  const existing = current ? answers[current] : undefined
  // A ladder whose steps say "Also…" is cumulative: choosing a step takes in the steps before it, back to the base step.
  const steps = rungs ? choices.filter(c => rungs.has(c)) : []
  const firstAlso = q ? steps.findIndex(c => /^also\b/i.test(q.options[c] ?? '')) : -1
  const stacked = firstAlso > 0
  const chosenAt = typeof existing === 'string' ? steps.indexOf(existing) : -1
  const included = new Set(stacked && chosenAt >= firstAlso ? steps.slice(firstAlso - 1, chosenAt) : [])
  const position = current ? r.active.indexOf(current) + 1 : r.active.length
  const left = timeLeft(paces, r.remaining.length)
  const fresh = done === 0
  const unsent = trouble || blocked ? changes(stored.current.answers, answers).length : 0
  // Someone looking back at an answered question always has a way forward without answering it again.
  const onward = !flashing && existing !== undefined && !(q?.multi && picked.length > 0)
  const tick = <span className={'d8s-save d8s-save-' + (trouble || blocked ? 'error' : save)}>
    {checkingProgress ? 'Checking for saved progress…' : blocked || trouble ? 'Not saved yet' : save === 'saved' ? 'Saved' : save === 'idle' ? '' : 'Saving…'}
  </span>

  return (
    <main className={'d8s' + (fresh ? ' d8s-fresh' : '')}>
      <div className="d8s-wrap">
        <p className="d8s-k">Survey</p>
        <h1>Sequencing your worldview</h1>
        <p className="d8s-sr" role="status">{spoken}</p>

        {updating && <p className="d8s-note" role="status">Survey update · Your unchanged answers are included in the total. The question numbers follow the full survey, so they can jump. Your previous result stays separate.</p>}
        {fresh ? (
          <section className="d8s-intro" aria-label="Before you start">
            <p><b>Allow about 90 minutes.</b> Your time will depend on how long you spend on each question.</p>
            <p><b>Take it in parts.</b> Progress saves automatically. Wait for “Saved” before closing the page, then return in this browser or account.</p>
          </section>
        ) : (
          <section className="d8s-progress" aria-label="Progress">
            <div className="d8s-meter" role="progressbar" aria-valuemin={0} aria-valuemax={r.active.length} aria-valuenow={done}
              aria-label={done + ' of ' + r.active.length + ' questions done so far'}>
              <i style={{ width: (r.active.length ? (done / r.active.length) * 100 : 0) + '%' }} />
            </div>
            <p className="d8s-count">
              <span><b>{done - passes}</b> answered</span>
              {passes > 0 && <span><b>{passes}</b> not sure or skipped</span>}
              <span><b>{r.remaining.length}</b> to go</span>
              {left && <span>Roughly {left} left at your pace</span>}
              <button type="button" className="d8s-link" aria-expanded={showMap} onClick={() => setShowMap(v => !v)}>{showMap ? 'Hide map' : 'Show map'}</button>
            </p>
            {showMap && <div className="d8s-mapbox">
              <svg className="d8s-map" viewBox={'0 0 ' + (map.length * 22) + ' 104'} preserveAspectRatio="none" role="img"
                aria-label={readBands + ' of ' + bands.length + ' genome bands answered'}>
                {map.map((c, ci) => {
                  const h = 96 / Math.max(...map.map(m => m.bands.length))
                  return (
                    <g key={c.id}>
                      <title>{c.name}</title>
                      {c.bands.map((b, bi) => (
                        <rect key={b.id} x={ci * 22 + 4} y={4 + bi * h} width={14} height={Math.max(1, h - 0.6)} className={b.state} />
                      ))}
                      {c.bands.map((b, bi) => b.id === homeBand && <rect key="now" x={ci * 22 + 1} y={3.4 + bi * h} width={20} height={h + 0.8} className="now" />)}
                    </g>
                  )
                })}
              </svg>
              <p className="d8s-key-row"><span className="read">Answered</span><span className="pass">Not sure or skipped</span><span className="now">This question</span><span>Still to come</span></p>
              <p className="d8s-note">Each line is one band of the genome you will see at the end, and each column is one chromosome. Some answers open follow-up questions, so the number to go can rise.{r.limited ? ' This path has been shortened.' : ''}</p>
            </div>}
          </section>
        )}

        {blocked && (
          <div className="d8s-notice" role="alert" ref={noticeBox}>
            {blocked === 'version' ? <>
              <p><b>The survey was updated after you opened this page.</b> New answers can’t be saved from this older copy. Refresh to load the current one.{unsent > 0 && (unsent === 1 ? ' Your last answer' : ' Your last ' + unsent + ' answers') + ' could not be saved, and you may need to give ' + (unsent === 1 ? 'it' : 'them') + ' again.'}</p>
              <div className="d8s-row"><button type="button" className="d8s-primary" onClick={() => { refreshing.current = true; window.location.reload() }}>Refresh</button></div>
            </> : <>
              {completed ? <p><b>This survey was submitted in another tab.</b> <a href={'/d8/results/'+completed}>Open the finished result</a></p> : <p><b>This survey’s saved draft is no longer there.</b> That happens when it was submitted or cleared in another tab. If you submitted it, your result is under <a href="/d8/history">My genomes and saved drafts</a>.</p>}
              <p>This page still holds {plural(done, 'answer')}. You can save {done === 1 ? 'it' : 'them'} as a new draft, or start again.</p>
              <div className="d8s-row">
                <button type="button" className="d8s-primary" onClick={() => resolveGone(true)}>Keep these answers</button>
                <button type="button" className="d8s-quiet" onClick={() => resolveGone(false)}>Start a new survey</button>
              </div>
            </>}
          </div>
        )}
        {notice && !blocked && (
          <div className="d8s-notice" role="alert" ref={el => { noticeBox.current = el; clashBox.current = notice.clashes ? el : null }}>
            <p>{notice.text}</p>
            {notice.clashes && showClashes && <ul>
              {notice.clashes.map(c => (
                <li key={c.slot}>
                  <b><Rich text={questions[c.slot].stem} /></b>
                  <span>Kept: {answerLabel(questions, c.slot, c.kept)}</span>
                  <span>Not used: {answerLabel(questions, c.slot, c.dropped)}</span>
                  <button type="button" className="d8s-link" onClick={() => {
                    update({ ...latest.current, [c.slot]: c.dropped })
                    setNotice(n => { const rest = n?.clashes?.filter(x => x.slot !== c.slot) ?? []; return rest.length && n ? { ...n, clashes: rest } : null })
                  }}>Use this one instead</button>
                </li>
              ))}
            </ul>}
            <div className="d8s-row">
              {notice.clashes && <button type="button" className="d8s-quiet" aria-expanded={showClashes} onClick={() => setShowClashes(v => !v)}>{showClashes ? 'Hide' : notice.clashes.length === 1 ? 'See the question' : 'See the questions'}</button>}
              <button type="button" className="d8s-quiet" onClick={() => { setNotice(null); setShowClashes(false) }}>{notice.clashes ? 'Keep saved' : 'OK'}</button>
            </div>
          </div>
        )}

        {q && current ? (
          <section ref={card} className={'d8s-card' + (flashing ? ' d8s-busy' : '')} aria-label={'Question ' + position}>
            <div className="d8s-crumb"><span>{existing !== undefined && !flashing ? 'Reviewing question' : 'Question'} {position}</span>{tick}</div>
            <div className="d8s-in" key={current}>
              {existing !== undefined && !flashing && <p className="d8s-note">You already answered this question. {done} answers recorded. <button type="button" className="d8s-link" onClick={() => go(r.remaining[0] ?? null)}>{r.remaining.length ? 'Resume where you left off' : 'Return to finish'}</button></p>}
              {q.lead && <p className="d8s-lead"><Rich text={q.lead} /></p>}
              <fieldset disabled={checkingProgress}>
                <legend><h2 className="d8s-stem" ref={heading} tabIndex={-1}><Rich text={q.stem} /></h2></legend>
                {q.help && <Help text={q.help} fold={choices.length > 8} />}
                {q.multi && <p className="d8s-note">Select all that apply, then continue.</p>}
                {!q.multi && !isScale && !stacked && <p className="d8s-note">Choose one answer.</p>}
                {stacked && !q.help && <p className="d8s-note">Choose one step. Each “Also” step adds to the ones above it, starting from “{plain(q.options[steps[firstAlso - 1]] ?? '')}”.</p>}
                <div className={'d8s-options' + (isScale ? ' d8s-scale' : '') + (rungs ? ' d8s-ladder' : '')}>
                  {choices.map((code, i) => {
                    const on = q.multi ? picked.includes(code) : existing === code
                    return (
                      <button key={code} type="button" className={'d8s-option' + (rungs ? (rungs.has(code) ? ' d8s-rung' : ' d8s-off') : '') + (included.has(code) ? ' d8s-inc' : '')} aria-pressed={on}
                        onClick={() => { if (!ready()) return; if (q.multi) toggle(code); else choose(current, code) }}>
                        <span className="d8s-key" aria-hidden="true">{keyFor(i)}</span>
                        <span><Rich text={q.options[code] ?? code} />{included.has(code) && <small className="d8s-included">Included</small>}</span>
                      </button>
                    )
                  })}
                </div>
              </fieldset>
              <div className="d8s-actions">
                {q.multi && !onward && <button type="button" className="d8s-primary" disabled={checkingProgress || !picked.length} onClick={() => { if (ready()) give(current, picked) }}>Continue</button>}
                {onward && <button type="button" className="d8s-primary" onClick={() => go(r.remaining[0] ?? null)}>{r.remaining.length ? 'Next open question' : 'Back to the finish'}</button>}
                <button type="button" className="d8s-quiet d8s-back" onClick={back} disabled={checkingProgress || position <= 1}>← Back</button>
                <button type="button" className="d8s-quiet" disabled={checkingProgress} aria-pressed={existing === 'unsure'} onClick={() => { if (ready()) choose(current, 'unsure') }}>Not sure</button>
                <button type="button" className="d8s-quiet" disabled={checkingProgress} aria-pressed={existing === 'skip'} onClick={() => { if (ready()) choose(current, 'skip') }}>Skip</button>
              </div>
              <p className="d8s-hint">Keyboard: press {keyFor(0)} to {keyFor(choices.length - 1)} to choose{q.multi ? ', then Enter to continue' : ''}.</p>
            </div>
          </section>
        ) : (
          <section ref={card} className="d8s-card d8s-done" aria-label="Finish">
            <div className="d8s-crumb"><span>Finish</span>{tick}</div>
            <h2 ref={heading} tabIndex={-1}>Every question on your path is answered</h2>
            <p className="d8s-note">You answered {plural(done - passes, 'question')}{passes ? ' and marked ' + passes + ' as not sure or skipped' : ''}. You can still review or change any of them before you submit.</p>
            {failure && (
              <div className="d8s-notice d8s-fail" role="alert">
                {failure === 'server' && <p><b>Your genome can’t be made right now.</b> All {done} answers are saved. The problem is on our side, not with your answers. Try again in a few minutes. You can also close this page and come back later in this browser.</p>}
                {failure === 'offline' && <p><b>You’re offline.</b> All {done} answers are saved. Reconnect, then try again.</p>}
                {failure === 'unsaved' && <p><b>Your last answers haven’t reached us yet.</b> {backedUp ? 'They are kept in this browser, and we keep trying to send them.' : 'Keep this page open while we keep trying to send them.'} Try again once you’re connected.</p>}
                <div className="d8s-row"><button type="button" className="d8s-quiet" onClick={() => { void submit() }}>Try again</button></div>
              </div>
            )}
            <div className="d8s-actions">
              <button type="button" className="d8s-primary" onClick={() => { if (ready()) void submit() }} disabled={submitting || !!blocked}>{submitting ? 'Making your genome…' : 'See my genome'}</button>
              <button type="button" className="d8s-quiet d8s-back" onClick={back} disabled={submitting}>← Back</button>
            </div>
          </section>
        )}
        {trouble && !blocked && (
          <div className="d8s-trouble">
            <p><b>{trouble === 'offline' ? 'You’re offline.' : 'We can’t save right now.'}</b> {plural(unsent, 'answer')} {backedUp ? (unsent === 1 ? 'is' : 'are') + ' kept in this browser and will send ' + (trouble === 'offline' ? 'when you reconnect.' : 'as soon as we can.') : 'not saved yet. Keep this page open.'}</p>
            <button type="button" disabled={save === 'saving'} onClick={() => { fails.current = 0; void flush() }}>{save === 'saving' ? 'Trying…' : 'Try now'}</button>
          </div>
        )}
        {!fresh && !trouble && !blocked && <p className="d8s-note d8s-rest">{owner === 'guest' ? 'Your progress is private to this browser. Save it to an account to continue on another device.' : 'Your progress saves to your account as you go.'}</p>}
        {owner === 'guest' && !checkingProgress && !blocked && !submitting && <SaveGuest />}

        {done > 0 && <details className="d8s-review" open={reviewing}>
          <summary onClick={e => { e.preventDefault(); if (!submitting) setReviewing(v => !v) }}>Review your answers ({done})</summary>
          {reviewing && <ReviewList questions={questions} r={r} onOpen={openAnswer} revised={revised} toggleRevised={() => setRevised(v => !v)} />}
        </details>}
      </div>
    </main>
  )
}
