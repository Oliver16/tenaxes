'use client'

import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import SaveGuest from '@/components/SaveGuest'
import D8Account from '@/components/D8Account'
import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { choicesFor, route, ticked, type Answer, type Answers, type Route } from '@/lib/d8/bank'
import { GENOME_MAP, genomeMap, ladder, surveyChoices, whereIs } from './genome-map'
import './survey.css'
import { editsForEdition, questionsForEdition, surveyQuestions } from '@/lib/d8/survey-questions'
import { loadOpenEditions } from '@/lib/d8/cases-3'
import { plain } from '@/lib/d8/labels'
import { newest, drawOrder, editionOf, isModular } from '@/lib/d8/edition'
import { clearLocalSurvey, deviceKey, devicePreference, hadSurveyDraft, rememberSurveyDraft, unsentPlace, unsentPrefix } from '@/lib/d8/browser-storage'
import GroupedSurveyCard, { Given, Rich } from './GroupedSurveyCard'
import { splitHelp } from './card-help'
import { earlierAnswers, nextOpenScreen, previousVisit, reaskSecond, resumeTrail, surveyScreens } from './survey-path'
import { editEffect, same, settle, type Closed } from '@/lib/d8/closed'
import {
  VERSION, changes, dropBackup, interactionChanges, markEdit, optedIn, parseDraft, readBackups, readDeviceCopy, refusal, sameLayout,
  sessionEndedText, trueInteractions, writeBackup, writeDeviceCopy,
  type BackupRef, type Blocked, type Change, type Draft, type Interaction, type InteractionChanges, type Interactions,
} from './survey-recovery'

const AGREEMENT = ['sd', 'd', 'n', 'a', 'sa']
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)

/** How long a new question must be on screen before it takes an answer, and the least time between two answers. */
const SETTLE = 400, BETWEEN = 700
const SAVE_DELAY = 400, SAVE_TIMEOUT = 20000, SUBMIT_TIMEOUT = 45000

type Save = 'idle' | 'pending' | 'saving' | 'saved'
type Trouble = null | 'offline' | 'error'
type Clash = { slot: string; kept: Answer; dropped: Answer }
type Notice = { text: string; clashes?: Clash[] }
const PACE = 'polyaxis-d8-pace'
const HISTORY_FINISHED = 'polyaxisD8Finished'
const blank = (): Draft => ({ edition: newest, orderIndex: drawOrder(), answers: {}, revision: 0 })

const passed = (v: Answer | undefined) => v === 'unsure' || v === 'skip'

/** Number keys reach the first nine answers; the few longer lists go on with letters. */
const keyFor = (i: number) => (i < 9 ? String(i + 1) : String.fromCharCode(65 + i - 9))

/** Put unsent changes on top of the server's answers. If both sides changed one question, the saved answer stays. */
function merge(server: Answers, mine: Change[]): { answers: Answers; clashes: Clash[] } {
  const answers = { ...server }, clashes: Clash[] = []
  for (const { slot, to, from } of mine) {
    const theirs = server[slot]
    if (to === undefined) { if (same(theirs, from)) delete answers[slot]; continue }
    if (same(theirs, to)) continue
    if (theirs !== undefined && !same(theirs, from)) clashes.push({ slot, kept: theirs, dropped: to })
    else answers[slot] = to
  }
  return { answers, clashes }
}

/** Fetch that gives up, so a hung connection turns into a retry. */
async function timed(url: string, init: RequestInit, ms: number): Promise<Response> {
  const stop = new AbortController()
  const t = setTimeout(() => stop.abort(), ms)
  try { return await fetch(url, { ...init, signal: stop.signal }) } finally { clearTimeout(t) }
}

async function readDraft(owner: string): Promise<Draft | null> {
  const res = await timed('/api/d8/progress', { cache: 'no-store', headers: { 'x-d8-owner': owner } }, SAVE_TIMEOUT)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(String(res.status))
  return parseDraft(await res.json())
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

function tryRoute(answers: Answers, edition?: string, orderIndex?: number): Route | null {
  try { return route(answers, edition, orderIndex) } catch { return null }
}

function answerLabel(questions: typeof surveyQuestions, slot: string, v: Answer): string {
  if (v === 'unsure') return 'Not sure'
  if (v === 'skip') return 'Skipped'
  const q = questions[slot]
  return (Array.isArray(v) ? v : [v]).map(c => plain(q.options[c] ?? c)).join(' · ')
}

const SECTION: Record<string, string> = {}
const sectionOf = (slot: string) => (SECTION[slot] ??= whereIs(slot)?.chromosome ?? 'Other questions')
const SECTIONS = [...GENOME_MAP.map(c => c.name), 'Other questions']

/** Every answer so far, by section. A section's rows are drawn only once it is opened or a search asks for them. */
const ReviewList = memo(function ReviewList({ r, onOpen, revised, toggleRevised, questions, edition }:
  { questions: typeof surveyQuestions; revised: boolean; toggleRevised: () => void; r: Route; onOpen: (slot: string) => void; edition?: string }) {
  const revisions = editsForEdition(edition)
  const modules = useMemo(() => new Map(r.modules?.flatMap(module => module.slots.map(slot => [slot, module.id] as const))), [r])
  const sections = r.modules?.map(module => [module.id, module.lead] as const) ?? SECTIONS.map(name => [name, name] as const)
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
  const list = (items: typeof rows) => (
    <ol>
      {items.map(x => (
        <li key={x.slot}>
          <button type="button" onClick={() => onOpen(x.slot)}>
            <span>
              {questions[x.slot].lead && <><Rich text={questions[x.slot].lead!} />{' '}</>}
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
        <button type="button" className="d8s-quiet" aria-pressed={revised} onClick={toggleRevised}>Rewritten questions</button>
        <button type="button" className="d8s-quiet" aria-pressed={only} onClick={() => setOnly(v => !v)}>Not sure or skipped</button>
      </div>
      <p className="d8s-note" role="status">{filtering ? (shown.length ? 'Matching answers' : 'No answers match.') : 'Open a section, then choose an answer to change it.'}</p>
      {sections.map(([id, name]) => {
        const items = shown.filter(x => (modules.get(x.slot) ?? sectionOf(x.slot)) === id)
        if (!items.length) return null
        const isOpen = filtering || !!open[id]
        return (
          <details key={id} className="d8s-group" open={isOpen}>
            <summary onClick={e => { e.preventDefault(); if (!filtering) setOpen(o => ({ ...o, [id]: !o[id] })) }}><span>{name}</span></summary>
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

/** What a follow-up rests on, for someone who did not just answer it. Long questions and lists fold to a few lines. */
function EarlierAnswer({ id, slots, used, questions, disabled, onChange }: {
  id: string; slots: string[]; used: Answers; questions: typeof surveyQuestions; disabled: boolean; onChange: (slot: string) => void
}) {
  return (
    <aside className="d8s-earlier" aria-label={slots.length > 1 ? 'Your earlier answers' : 'Your earlier answer'}>
      <p className="d8s-group-label">{slots.length > 1 ? 'Your earlier answers' : 'Your earlier answer'}</p>
      {slots.map((slot, i) => (
        <EarlierItem key={slot} id={id + i} question={questions[slot]} answer={answerLabel(questions, slot, used[slot])}
          disabled={disabled} onChange={() => onChange(slot)} />
      ))}
    </aside>
  )
}

function EarlierItem({ id, question, answer, disabled, onChange }: {
  id: string; question: (typeof surveyQuestions)[string]; answer: string; disabled: boolean; onChange: () => void
}) {
  const text = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [long, setLong] = useState(false)
  useLayoutEffect(() => {
    const box = text.current
    if (!box || open) return
    const measure = () => setLong([...box.children].some(p => p.scrollHeight > p.clientHeight + 1))
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    return () => watch.disconnect()
  }, [open])
  return (
    <div className="d8s-earlier-item">
      <div id={id} ref={text} className={open ? undefined : 'd8s-earlier-cut'}>
        <p className="d8s-earlier-q">{question.lead && <><Rich text={question.lead} />{' '}</>}<Rich text={question.stem} /></p>
        <p className="d8s-earlier-a">{answer}</p>
      </div>
      <div className="d8s-earlier-do">
        <button type="button" className="d8s-link" disabled={disabled} aria-describedby={id} onClick={onChange}>Change this answer</button>
        {(long || open) && <button type="button" className="d8s-link" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? 'Show less' : 'Show more'}</button>}
      </div>
    </div>
  )
}

function signedOutText(owner: string, chosen: boolean) {
  if (chosen) return 'You signed out. Sign in again to resume your account survey.'
  return sessionEndedText(unsentPlace(owner))
}

export default function Survey() {
  const { user, session, loading } = useAuth()
  const owner = user?.id ?? 'guest'
  const previous = useRef(owner)
  const chosen = useRef(true)
  const signedOut = owner === 'guest' && previous.current !== 'guest' ? signedOutText(previous.current, chosen.current) : ''
  useEffect(() => { previous.current = owner }, [owner])
  useEffect(() => {
    const left = (e: Event) => { chosen.current = (e as CustomEvent).detail.chosen }
    window.addEventListener('d8-owner-signed-out', left)
    return () => window.removeEventListener('d8-owner-signed-out', left)
  }, [])
  const findSaved = useRef(false)
  const survey = <SurveySession key={owner} owner={owner} initializing={loading} signedOut={signedOut} findSaved={findSaved} session={session} />
  return user ? <D8Account key={owner} findSaved={findSaved.current}>{survey}</D8Account> : survey
}

function SurveySession({ owner, initializing, signedOut, findSaved, session }: {
  session: unknown; owner: string; initializing: boolean; signedOut: string; findSaved: MutableRefObject<boolean>
}) {
  const prefix = unsentPrefix(owner)
  const [layout, setLayout] = useState<Pick<Draft, 'edition' | 'orderIndex'>>({})
  const { edition, orderIndex } = layout
  const modern = isModular(edition), { selfContained } = editionOf(edition)
  const questions = questionsForEdition(edition)
  const paceKey = PACE + ':' + owner
  const [completed,setCompleted] = useState('')
  const [signedOutNotice] = useState(signedOut)
  const [initialized,setInitialized] = useState(false)
  useEffect(()=>{ if(!initializing)setInitialized(true) },[initializing])
  const router = useRouter()
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed' | 'missing'>('loading')
  const [deviceCopy, setDeviceCopy] = useState(false)
  const [localDraft, setLocalDraft] = useState<Draft | null>(null)
  const [deviceMessage, setDeviceMessage] = useState('')
  const [rechecking, setRechecking] = useState(false)
  const [answers, setAnswers] = useState<Answers>({})
  const [trail, setTrail] = useState<string[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  // The screen the person just left since this page loaded, whichever way they left it: forward, Back, or from the review list.
  // The Back trail cannot say this, because going back shortens it first.
  const [cameFrom, setCameFrom] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [save, setSave] = useState<Save>('idle')
  const [trouble, setTrouble] = useState<Trouble>(null)
  const [blocked, setBlocked] = useState<Blocked>(null)
  const [backedUp, setBackedUp] = useState(true)
  const [spoken, setSpoken] = useState(signedOut)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [followUp, setFollowUp] = useState<string | null>(null)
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
  const [arrivals, setArrivals] = useState(0)
  const [paces, setPaces] = useState<number[]>([])

  // What the server last confirmed, and the newest answers here. They are the same object once everything is saved.
  const stored = useRef<Draft>({ answers: {}, revision: 0 })
  const latest = useRef<Answers>(stored.current.answers)
  const marks = useRef<Interactions>({})
  const closed = useRef<Closed>({}) // answers to follow-ups an edit closed: kept with the draft, never live
  const suppressed = useRef(false)
  const running = useRef<Promise<boolean> | null>(null)
  const halted = useRef<Blocked>(null)
  const troubled = useRef(false)
  const refreshing = useRef(false)
  const fails = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const retry = useRef<ReturnType<typeof setTimeout>>()
  const backupKey = useRef('')
  const backupOk = useRef(true)
  const adopted = useRef<BackupRef[]>([])
  const cursorNow = useRef<string | null>(null)
  const dirty = useCallback(() => stored.current.answers !== latest.current ||
    Object.keys(interactionChanges(stored.current.interactions, marks.current)).length > 0, [])
  const setDraftLayout = useCallback(({ edition, orderIndex }: Draft) => {
    setLayout({ edition, orderIndex })
  }, [])

  const backup = useCallback(() => {
    if (suppressed.current) return
    backupKey.current ||= prefix + Math.random().toString(36).slice(2)
    backupOk.current = writeBackup(backupKey.current, stored.current, latest.current, marks.current, closed.current)
    setBackedUp(backupOk.current)
    if (optedIn(owner) && Object.keys(latest.current).length &&
        !writeDeviceCopy(owner, { ...stored.current, answers: latest.current, interactions: marks.current, closed: closed.current })) {
      setDeviceMessage('The browser could not update its recovery copy.')
    }
  }, [owner, prefix])

  /** Take the server's draft and put unsent changes back on top of it. */
  const absorb = useCallback((server: Draft, mine: Change[], fresh: boolean, interactions: InteractionChanges = {}, shut: Closed = {}): Clash[] => {
    const merged = merge(server.answers, mine)
    const clean = !changes(server.answers, merged.answers).length
    stored.current = server
    latest.current = clean ? server.answers : merged.answers
    closed.current = server.closed ?? {}
    if (!clean && isModular(server.edition)) {
      const settled = settle({ before: server.answers, next: merged.answers, closed: { ...server.closed, ...shut }, edition: server.edition, orderIndex: server.orderIndex })
      latest.current = settled.answers
      closed.current = settled.closed
    }
    setArrivals(n => n + 1)
    const contested = new Set(merged.clashes.map(c => c.slot))
    marks.current = trueInteractions(latest.current, {
      ...server.interactions, ...Object.fromEntries(Object.entries(interactions).filter(([slot]) => !contested.has(slot))),
    })
    setDraftLayout(server)
    setAnswers(latest.current)
    if (fresh) {
      setCursor(null)
      const initial = tryRoute(latest.current, server.edition, server.orderIndex)
      setTrail(initial ? resumeTrail(initial, surveyScreens(initial, server.orderIndex), server.carried?.slots) : [])
    } else {
      const r = tryRoute(latest.current, server.edition, server.orderIndex)
      const at = cursorNow.current
      if (r && (!at || !r.active.includes(at) || (own(r.used, at) && !mine.some(c => c.slot === at)))) {
        moved.current = true
        setCameFrom(null) // moved by answers from another tab, not by this person
        setCursor(nextOpenScreen(r, surveyScreens(r, server.orderIndex), at))
      }
    }
    return merged.clashes
  }, [setDraftLayout])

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
      while (dirty()) {
        const sending = latest.current
        const sentMarks = marks.current, sentClosed = closed.current
        setSave('saving')
        const body = JSON.stringify({
          ...stored.current, carried: undefined, answers: sending, version: VERSION,
          closed: isModular(stored.current.edition) ? sentClosed : undefined,
          interactions: isModular(stored.current.edition) ? sentMarks : undefined,
        })
        // keepalive lets a save finish after the page has closed. Browsers cap it at 64 KB; a full survey is about 17 KB.
        const res = await timed('/api/d8/progress', {
          method: 'PUT', headers: { 'Content-Type': 'application/json', 'x-d8-owner': owner }, body, keepalive: body.length < 60000,
        }, SAVE_TIMEOUT)
        const refused = res.ok ? null : refusal(res.status, await errorText(res))
        if (refused === 'gone' || refused === 'version' || refused === 'session') { halted.current = refused; break }
        if (refused === 'conflict') {
          if (++tries > 5) throw new Error('409')
          const server = await readDraft(owner)
          if (!server || server.revision < stored.current.revision) { halted.current = 'gone'; break }
          if (server.edition !== stored.current.edition || (stored.current.revision > 0 && !sameLayout(server, stored.current))) {
            halted.current = 'version'; break
          }
          const mine = changes(stored.current.answers, latest.current)
          const changed = interactionChanges(stored.current.interactions, marks.current)
          clashes.push(...absorb(server, mine, false, changed, closed.current))
          merged = true
          backup()
          continue
        }
        if (!res.ok) throw new Error(String(res.status))
        const saved = parseDraft(await res.json())
        if (!sameLayout(saved, stored.current)) { halted.current = 'version'; break }
        stored.current = { ...saved, answers: sending, interactions: sentMarks, closed: sentClosed }
        if (!suppressed.current) rememberSurveyDraft(owner)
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
  }, [absorb, backup, dirty, owner])

  /** Write the newest answers. Resolves true once the server holds them. One save runs at a time. */
  const flush = useCallback((): Promise<boolean> => {
    if (running.current) return running.current
    clearTimeout(timer.current); timer.current = undefined
    clearTimeout(retry.current)
    if (halted.current) return Promise.resolve(false)
    if (!dirty()) return Promise.resolve(true)
    const p = run().finally(() => { running.current = null })
    running.current = p
    return p
  }, [run, dirty])
  const flushRef = useRef(flush)
  flushRef.current = flush

  const update = useCallback((next: Answers, interaction?: Interaction, affected: string[] = []) => {
    const draft = stored.current
    const routed = isModular(draft.edition) ? tryRoute(next, draft.edition, draft.orderIndex) : null
    if (routed) {
      const settled = settle({
        before: latest.current, next: reaskSecond(surveyScreens(routed, draft.orderIndex), latest.current, next),
        closed: closed.current, edition: draft.edition, orderIndex: draft.orderIndex,
      })
      next = settled.answers
      closed.current = settled.closed
    }
    latest.current = next
    marks.current = trueInteractions(latest.current, markEdit(marks.current, affected, interaction))
    setAnswers(latest.current)
    setSave('pending')
    backup()
    if (!timer.current && !troubled.current) timer.current = setTimeout(() => { timer.current = undefined; void flush() }, SAVE_DELAY)
  }, [flush, backup])

  useEffect(() => {
    if (!initialized) return
    const finish = window.history.state?.[HISTORY_FINISHED]
    if (finish?.owner === owner && typeof finish.id === 'string') {
      setCompleted(finish.id)
      setPhase('ready')
      return
    }
    let live = true
    setPhase('loading')
    setDeviceCopy(optedIn(owner))
    let local: Draft | null = null
    loadOpenEditions().then(() => {
      if (!live) return null
      setLocalDraft(local = readDeviceCopy(owner))
      return readDraft(owner)
    }).then(server => {
      if (!live) return
      if (!server) { setPhase('missing'); return }
      const { draft, found, missing } = readBackups(owner, server)
      const restoredLayout = !server.revision && !found.length && local?.revision === 0 ? local : draft
      if (!server.revision && (hadSurveyDraft(owner) || missing || (local && local.revision > 0))) { setPhase('missing'); return }
      if (server.revision) rememberSurveyDraft(owner)
      let mine: Change[] = []
      let interactions: InteractionChanges = {}
      let shut: Closed = {}
      for (const b of found) {
        shut = { ...shut, ...b.closed }
        mine = [...mine.filter(c => !b.mine.some(d => d.slot === c.slot)), ...b.mine]
        interactions = { ...interactions, ...b.interactions }
      }
      if (!server.revision && local?.revision === 0 && sameLayout(local, restoredLayout)) {
        mine = [...changes({}, local.answers).filter(c => !mine.some(d => d.slot === c.slot)), ...mine]
        interactions = { ...local.interactions, ...interactions }
        shut = { ...local.closed, ...shut }
      }
      adopted.current = found.map(({ key, raw }) => ({ key, raw }))
      const clashes = absorb({ ...draft, edition: restoredLayout.edition, orderIndex: restoredLayout.orderIndex }, mine, true, interactions, shut)
      if (clashes.length) setNotice(clashNotice(clashes))
      if (dirty()) { backup(); setSave('pending'); void flush() }
      else {
        found.forEach(b => dropBackup(b.key, b.raw)); adopted.current = []
        if (local) backup()
        setSave(Object.keys(server.answers).length ? 'saved' : 'idle')
      }
      try {
        const p = JSON.parse(window.localStorage.getItem(paceKey) ?? '[]') as unknown
        if (Array.isArray(p) && Object.keys(server.answers).length) setPaces(p.filter(n => typeof n === 'number' && n > 0).slice(-60))
      } catch { /* no pace yet */ }
      setPhase('ready')
    }).catch(() => { if (live) setPhase('failed') })
    return () => { live = false }
  }, [attempt, absorb, backup, dirty, flush, paceKey, initialized, owner])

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
  }, [dirty])
  useEffect(() => {
    if (phase !== 'failed' && phase !== 'missing') return
    const again = () => setAttempt(n => n + 1)
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [phase])

  const r = useMemo(() => tryRoute(answers, edition, orderIndex), [answers, edition, orderIndex])
  const screens = useMemo(() => r ? surveyScreens(r, orderIndex) : [], [r, orderIndex])
  const resume = r ? nextOpenScreen(r, screens, null) : null
  const current = r ? (cursor && r.active.includes(cursor) ? cursor : resume) : null
  const screenIndex = screens.findIndex(screen => current !== null && screen.slots.includes(current))
  const screen = screens[screenIndex]
  const screenKey = screen?.key
  cursorNow.current = current
  const q = current && screen?.kind === 'single' ? questions[current] : null
  const aid = splitHelp(q?.help, edition, 'slots', current ?? '')
  const choices = useMemo(() => (r && current && q ? surveyChoices(current, choicesFor(current, r.used, edition), edition) : []), [r, current, edition, q])
  const isScale = !!q && !q.multi && choices.length === 5 && AGREEMENT.every(c => choices.includes(c))
  const rungs = useMemo(() => (q && current && !q.multi && !isScale && !(modern && current === 'S1.b/P87/duty')
    ? ladder(current, choices, edition) : null), [q, current, choices, isScale, modern, edition])

  // What the path looked like on arrival, so an edit on this screen can say what it opened or closed.
  const [arrival, setArrival] = useState<{ key?: string; route: Route | null }>({ route: null })
  useLayoutEffect(() => {
    setArrival({ key: screenKey, route: tryRoute(latest.current, stored.current.edition, stored.current.orderIndex) })
  }, [screenKey, phase, arrivals])
  const effectOf = useCallback((after: Route | null) =>
    screen && arrival.route && after && arrival.key === screen.key ? editEffect(arrival.route, after, screen.slots) : '', [arrival, screen])
  const effect = useMemo(() => effectOf(r), [effectOf, r])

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
  const activeKey = useRef(screenKey)
  activeKey.current = screenKey
  const activeSlots = useRef<string[]>([])
  activeSlots.current = screen?.slots ?? []
  const go = useCallback((slot: string | null, remember = true) => {
    const key = activeKey.current
    if (slot === null || !activeSlots.current.includes(slot)) setCameFrom(key ?? null) // another row of this screen is not a move
    if (remember && key && slot !== cursorNow.current) setTrail(old => [...old, key])
    moved.current = true
    setFailure(null)
    setCursor(slot)
  }, [])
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
  }, [screenKey, phase, place])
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

  /** Record a screen edit and surface any follow-up it opened behind the cursor. */
  const commit = useCallback((values: Answers, interaction?: Interaction) => {
    const slots = Object.keys(values)
    const now = performance.now(), took = now - arrived.current
    if (slots.some(slot => !own(latest.current, slot)) && !away.current && took < 180000) setPaces(p => {
      const next = [...p, Math.round(took + 340)].slice(-60)
      try { window.localStorage.setItem(paceKey, JSON.stringify(next)) } catch { /* unavailable */ }
      return next
    })
    const previous = latest.current
    acted.current = now
    update({ ...previous, ...values }, interaction, slots)
    if (modern && r) {
      const next = tryRoute(latest.current, edition, orderIndex)
      if (next) {
        const after = surveyScreens(next, orderIndex)
        const existing = new Set(r.active)
        const at = after.findIndex(card => card.key === screenKey)
        const reopened = after.slice(0, Math.max(at, 0)).flatMap(card => card.slots)
          .find(slot => !existing.has(slot) && next.remaining.includes(slot))
        if (reopened) setFollowUp(reopened)
      }
    }
    setNotice(n => (n?.clashes ? n : null))
  }, [update, paceKey, modern, r, edition, orderIndex, screenKey])

  const advance = useCallback((slot: string) => {
    const nr = tryRoute(latest.current, edition, orderIndex)
    if (nr) go(nextOpenScreen(nr, surveyScreens(nr, orderIndex), slot))
  }, [edition, orderIndex, go])
  /** Record an answer. Returns whether to stay, because the edit opened or closed follow-ups and the page has to say so first. */
  const record = useCallback((slot: string, value: Answer) => {
    const edited = !same(latest.current[slot], value)
    commit({ [slot]: value })
    return edited && effectOf(tryRoute(latest.current, edition, orderIndex)) !== ''
  }, [commit, effectOf, edition, orderIndex])
  const give = useCallback((slot: string, value: Answer) => {
    setCursor(slot)
    if (!record(slot, value)) advance(slot)
  }, [record, advance])

  // A single-choice answer is one tap: the choice lights up for a moment so it is seen, then the next question arrives.
  const [pending, setPending] = useState<string | null>(null)
  const pendingTimer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(pendingTimer.current), [])
  const choose = useCallback((slot: string, value: Answer) => {
    if (pendingTimer.current) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setCursor(slot); setPicked([])
    setPending(slot)
    const stay = record(slot, value)
    pendingTimer.current = setTimeout(() => {
      pendingTimer.current = undefined
      setPending(null)
      if (!stay) advance(slot)
    }, still ? 120 : 340)
  }, [record, advance])

  const toggle = useCallback((code: string) => {
    if (!q) return
    setPicked(p => {
      return ticked(q, p, code)
    })
  }, [q])

  const previous = useMemo(() => previousVisit(trail, screens, screenKey), [trail, screens, screenKey])
  const earlierId = useId()
  const earlier = useMemo(() => {
    if (!r || !screen) return []
    const from = cameFrom ? screens.find(s => s.key === cameFrom) : undefined
    return earlierAnswers(r, screen, from, edition)
  }, [r, screen, screens, cameFrom, edition])
  const back = useCallback(() => {
    if (!previous || pendingTimer.current) return
    setTrail(old => old.slice(0, previous.index))
    go(previous.slot, false)
  }, [previous, go])

  const submit = useCallback(async () => {
    if (submitting || halted.current || completed) return
    setSubmitting(true); setFailure(null)
    try {
      if (dirty() && !(await flush())) { if (!halted.current) setFailure('unsaved'); return }
      const res = await timed('/api/d8/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-d8-owner': owner },
        body: JSON.stringify({
          ...stored.current, carried: undefined, closed: undefined, version: VERSION, answers: latest.current,
          interactions: isModular(stored.current.edition) ? marks.current : undefined,
        }),
      }, SUBMIT_TIMEOUT)
      const refused = res.ok || res.status === 422 ? null : refusal(res.status, await errorText(res))
      if (refused === 'gone' || refused === 'version' || refused === 'session') { halted.current = refused; setBlocked(refused); return }
      if (refused === 'conflict') {
        const server = await readDraft(owner)
        if (!server || server.revision < stored.current.revision) { halted.current = 'gone'; setBlocked('gone'); return }
        if (!sameLayout(server, stored.current)) { halted.current = 'version'; setBlocked('version'); return }
        absorb(server, [], false); setSave('saved'); backup()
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
      suppressed.current = true
      clearLocalSurvey(owner)
      setCompleted(body.sessionId)
      const finished = { owner, id: body.sessionId, revision: stored.current.revision,
        edition: stored.current.edition, orderIndex: stored.current.orderIndex }
      try {
        window.localStorage.removeItem(paceKey)
        window.history.replaceState({ ...window.history.state, [HISTORY_FINISHED]: finished }, '')
      } catch { /* browser storage unavailable */ }
      try {
        const channel = new BroadcastChannel('polyaxis-finished-' + owner)
        channel.postMessage(finished)
        channel.close()
      } catch { /* history remains available without browser messaging */ }
      router.push('/d8/results/' + encodeURIComponent(body.sessionId))
    } catch {
      setFailure(navigator.onLine === false ? 'offline' : 'server')
    } finally {
      setSubmitting(false)
    }
  }, [submitting, completed, dirty, flush, absorb, backup, router, go, paceKey, owner, questions])

  const resolveGone = useCallback((keep: boolean) => {
    const recover = keep ? (phase === 'missing' ? localDraft : { ...stored.current, answers: latest.current, interactions: marks.current, closed: closed.current }) : null
    if (keep && !recover) return
    if (!keep && !window.confirm('Start a new survey? This will discard any answers waiting to be recovered on this device.')) return
    const replacement = recover ? { ...recover, revision: 0, answers: {}, interactions: undefined, closed: undefined } : blank()
    setCompleted('')
    halted.current = null
    setBlocked(null)
    setFailure(null)
    setPhase('ready')
    setDraftLayout(replacement)
    setPaces([])
    setFollowUp(null)
    setNotice(null)
    setReviewing(false)
    stored.current = replacement
    latest.current = recover?.answers ?? replacement.answers
    marks.current = recover?.interactions ?? {}
    closed.current = recover?.closed ?? {}
    setAnswers(latest.current)
    setLocalDraft(null)
    setTrail([])
    go(null, false)
    clearTimeout(retry.current)
    fails.current = 0
    troubled.current = false
    setTrouble(null)
    if (recover) {
      backup()
      setSave('pending')
      void flush()
    } else {
      clearLocalSurvey(owner)
      adopted.current = []
      setSave('idle')
      try { window.localStorage.removeItem(paceKey) } catch { /* unavailable */ }
    }
  }, [backup, flush, go, localDraft, owner, paceKey, phase, setDraftLayout])

  const recheckGone = useCallback(async () => {
    setRechecking(true)
    try {
      const server = await readDraft(owner)
      if (!server || server.revision < stored.current.revision || !sameLayout(server, stored.current)) return
      const mine = changes(stored.current.answers, latest.current)
      const clashes = absorb(server, mine, false, interactionChanges(stored.current.interactions, marks.current), closed.current)
      if (clashes.length) setNotice(clashNotice(clashes))
      halted.current = null
      setBlocked(null)
      backup()
      if (dirty()) void flush()
      else setSave('saved')
    } catch { /* keep the current page available for recovery */ }
    finally { setRechecking(false) }
  }, [absorb, backup, dirty, flush, owner])

  const toggleDeviceCopy = useCallback(() => {
    try {
      if (deviceCopy) {
        window.localStorage.removeItem(devicePreference(owner))
        window.localStorage.removeItem(deviceKey(owner))
        setDeviceCopy(false)
        setLocalDraft(null)
        setDeviceMessage('The recovery copy was deleted from this device.')
        return
      }
      window.localStorage.setItem(devicePreference(owner), '1')
      if (!writeDeviceCopy(owner, { ...stored.current, answers: latest.current, interactions: marks.current, closed: closed.current })) {
        window.localStorage.removeItem(devicePreference(owner))
        setDeviceMessage('This browser could not keep a recovery copy.')
        return
      }
      setDeviceCopy(true)
      setDeviceMessage('Your recovery copy is enabled on this device.')
    } catch { setDeviceMessage('This browser could not change the recovery copy setting.') }
  }, [deviceCopy, owner])

  // Number keys choose an answer. Enter continues a multi-select, unless a button or link has the focus: then it presses that.
  useEffect(() => {
    if (phase !== 'ready' || !q || !current || reviewing || completed || blocked || submitting) return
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
  }, [phase, completed, blocked, submitting, q, current, choices, picked, reviewing, give, toggle, choose, ready])

  // Which bands have been answered so far, for the progress map. One band is decided by its own question.
  const map = useMemo(() => {
    const used = r ? r.used : {}
    return genomeMap(edition).map(c => ({
      id: c.id, name: c.name,
      bands: c.regions.flatMap(reg => reg.bands.map(b => ({ id: b.id, state: !own(used, b.slot) ? '' : passed(used[b.slot]) ? 'pass' : 'read' }))),
    }))
  }, [r, edition])

  const openAnswer = useCallback((slot: string) => {
    if (pendingTimer.current) return
    setReviewing(revised); go(slot)
    if (slot === cursorNow.current) requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }))
    // The list closes in the same update and the page gets shorter, so put the question in view once that has happened.
    requestAnimationFrame(() => requestAnimationFrame(place))
  }, [go, place, revised])

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel('polyaxis-finished-' + owner)
    channel.onmessage = ({data}) => {
      if (data?.revision && data.revision === stored.current.revision && data.orderIndex === stored.current.orderIndex &&
          typeof data.id === 'string' && /^[a-f0-9-]{36}$/.test(data.id)) {
        halted.current = 'gone'
        if (dirty()) {
          setBlocked('gone')
          setNotice({ text: 'Another tab submitted your survey. This tab still has changes you can save as a new draft.' })
        } else {
          suppressed.current = true
          clearLocalSurvey(owner)
          setCompleted(data.id)
        }
      }
    }
    return () => channel.close()
  }, [dirty, owner])

  useEffect(() => {
    if (owner !== 'guest') return
    const prepare = async () => {
      // Nothing on the "can't find your answers" screen is waiting to be saved. Entries kept in this browser stay there.
      findSaved.current = phase === 'missing'
      if (phase === 'missing') return ''
      if (blocked === 'gone') return 'This page still holds your answers. Close this window and choose Keep these answers or Start a new survey, then sign in.'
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
  }, [owner, phase, submitting, blocked, current, answers, picked, q, flush, dirty, findSaved])

  // Signing in again on this page makes a new session. Send what was waiting, without leaving the question.
  const endedSession = useRef<unknown>(null)
  useEffect(() => {
    if (blocked !== 'session') { endedSession.current = session; return }
    if (!session || session === endedSession.current) return
    halted.current = null
    setBlocked(null)
    void flush()
  }, [blocked, session, flush])
  useEffect(() => {
    if (blocked !== 'session') return
    const allow = (e: Event) => { (e as CustomEvent).detail.ready = Promise.resolve('') }
    window.addEventListener('d8-before-auth', allow)
    return () => window.removeEventListener('d8-before-auth', allow)
  }, [blocked])

  useEffect(() => {
    if (owner === 'guest') return
    const prepare = async () => {
      if (dirty() && !await flush() && !window.confirm('Your latest changes have not synced. Sign out and discard them?')) return false
      return true
    }
    const check = (e: Event) => { (e as CustomEvent).detail.ready = prepare() }
    const left = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail.owner === owner && detail.chosen) suppressed.current = true
    }
    window.addEventListener('d8-before-sign-out', check)
    window.addEventListener('d8-owner-signed-out', left)
    return () => {
      window.removeEventListener('d8-before-sign-out', check)
      window.removeEventListener('d8-owner-signed-out', left)
    }
  }, [owner, dirty, flush])

  useEffect(() => {
    const revoke = (event: StorageEvent) => {
      if (event.key === devicePreference(owner) || event.key === null) setDeviceCopy(optedIn(owner))
    }
    window.addEventListener('storage', revoke)
    return () => window.removeEventListener('storage', revoke)
  }, [owner])

  const checkingProgress = phase === 'loading'
  if (completed) return <main className="d8s"><div className="d8s-wrap">
    <p className="d8s-k">Survey</p><h1>Your survey was submitted</h1>
    <div className="d8s-card">
      <p>Your result is ready to open.</p>
      <a className="d8s-link" href={'/d8/results/' + encodeURIComponent(completed)}>Open your genome</a>
    </div>
  </div></main>
  if (checkingProgress) return <main className="d8s"><div className="d8s-wrap"><p className="d8s-k">Survey</p><h1>Polyaxis</h1><div className="d8s-card" role="status">Loading your progress…</div></div></main>
  if (phase === 'failed' || phase === 'missing' || !r) {
    const missing = phase === 'missing'
    return (
      <main className="d8s"><div className="d8s-wrap"><p className="d8s-k">Survey</p><h1>Polyaxis</h1>
        <div className="d8s-card" role="alert">
          <h2>{missing ? 'We can’t find your saved answers' : phase === 'failed' ? 'Your progress could not be loaded' : 'These saved answers could not be read'}</h2>
          <p className="d8s-note">{missing
            ? localDraft ? 'A recovery copy of your answers is available on this device.' : 'Try loading your draft again. If you submitted the survey, check your history for the result.'
            : 'Check your connection and try again.'}</p>
          <div className="d8s-row">
            <button type="button" className="d8s-primary" onClick={() => setAttempt(n => n + 1)}>Try again</button>
            {missing && localDraft && <button type="button" className="d8s-quiet" onClick={() => resolveGone(true)}>Restore the copy on this device</button>}
            {missing && <button type="button" className="d8s-quiet" onClick={() => resolveGone(false)}>Start a new survey</button>}
            {deviceCopy && <button type="button" className="d8s-link" onClick={toggleDeviceCopy}>Delete the copy on this device</button>}
          </div>
          {missing && owner === 'guest' && <>
            <p className="d8s-note">If you saved your survey to an account, sign in to open it.</p>
            <SaveGuest signInOnly />
          </>}
          <p className="d8s-note" role="status">{deviceMessage}</p>
        </div></div></main>
    )
  }

  const done = Object.keys(r.used).length
  const homeBand = current ? whereIs(current, edition)?.band : undefined
  const flashing = pending !== null && pending === current
  const existing = current ? answers[current] : undefined
  // A ladder whose steps say "Also…" is cumulative: choosing a step takes in the steps before it, back to the base step.
  const steps = rungs ? choices.filter(c => rungs.has(c)) : []
  const firstAlso = q && !selfContained ? steps.findIndex(c => /^also\b/i.test(q.options[c] ?? '')) : -1
  const stacked = firstAlso > 0
  const chosenAt = typeof existing === 'string' ? steps.indexOf(existing) : -1
  const included = new Set(stacked && chosenAt >= firstAlso ? steps.slice(firstAlso - 1, chosenAt) : [])
  const groupDone = !!screen && screen.slots.every(slot => own(r.used, slot))
  const topic = selfContained ? undefined : current === 'G1.a/Explore/1' ? 'Public transit'
    : current === 'G1.a/Common/1' || current === 'G1.a/Repair/education-delivery' ? 'Public schools'
    : undefined
  const firstPartScreen = !!screen?.module && screens[screenIndex - 1]?.module?.part !== screen.module.part
  const firstModuleScreen = !!screen?.module && screens[screenIndex - 1]?.module?.id !== screen.module.id
  const percentage = r.active.length ? (done / r.active.length) * 100 : 0
  const left = timeLeft(paces, r.remaining.length)
  const fresh = done === 0
  const unsent = trouble || blocked ? changes(stored.current.answers, answers).length : 0
  // Someone looking back at an answered question always has a way forward without answering it again.
  const onward = !flashing && existing !== undefined && !(q?.multi && picked.length > 0)
  const tick = <span className={'d8s-save d8s-save-' + (trouble || blocked ? 'error' : save)}>
    {checkingProgress ? 'Checking for saved progress…' : blocked || trouble ? 'Not saved yet' : save === 'saved' ? 'Saved' : save === 'idle' ? '' : 'Saving…'}
  </span>

  const context = earlier.length > 0 && <EarlierAnswer key={'earlier:' + screenKey} id={earlierId} slots={earlier} used={r.used} questions={questions}
    disabled={!!blocked || submitting} onChange={slot => { if (!pendingTimer.current) go(slot) }} />
  const describedBy = earlier.map((_, i) => earlierId + i).join(' ') || undefined

  return (
    <main className={'d8s' + (fresh ? ' d8s-fresh' : '')}>
      <div className="d8s-wrap">
        <p className="d8s-k">Survey</p>
        <h1>Sequencing your worldview</h1>
        <p className="d8s-sr" role="status">{spoken}</p>

        {signedOutNotice && <p className="d8s-note" role="status">{signedOutNotice}</p>}
        {updating && <p className="d8s-note" role="status">Your survey update includes unchanged answers from your earlier result. The updated survey opens at the first question you still need to answer.</p>}
        {fresh ? (
          <section className="d8s-intro" aria-label="Before you start">
            <p><b>Allow about 90 minutes.</b> Your time will depend on how long you spend on each question.</p>
            <p><b>Take it in parts.</b> Progress saves automatically. Wait for “Saved” before closing the page, then return in this browser or account.</p>
          </section>
        ) : (
          <section className="d8s-progress" aria-label="Progress">
            <div className="d8s-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100}
              aria-valuenow={Math.round(percentage)} aria-label="Survey progress">
              <i style={{ width: percentage + '%' }} />
            </div>
            <p className="d8s-count">
              <span><b>{screen?.module ? 'Part ' + screen.module.part + ' of 7' : current ? sectionOf(current) : 'Ready to finish'}</b></span>
              {left && <span>Roughly {left} left at your pace</span>}
              <button type="button" className="d8s-link" aria-expanded={showMap} onClick={() => setShowMap(v => !v)}>{showMap ? 'Hide map' : 'Show map'}</button>
            </p>
            {showMap && <div className="d8s-mapbox">
              <svg className="d8s-map" viewBox={'0 0 ' + (map.length * 22) + ' 104'} preserveAspectRatio="none" role="img"
                aria-label="Genome bands answered so far">
                {map.map((c, ci) => {
                  const h = 96 / Math.max(...map.map(m => m.bands.length))
                  const states = c.bands.map(b => b.state).sort((a, b) => (a === '' ? 0 : a === 'pass' ? 1 : 2) - (b === '' ? 0 : b === 'pass' ? 1 : 2))
                  const bottom = 100 - c.bands.length * h
                  return (
                    <g key={c.id}>
                      <title>{c.name}</title>
                      {c.bands.map((b, bi) => (
                        <rect key={b.id} x={ci * 22 + 4} y={(modern ? bottom : 4) + bi * h} width={14} height={Math.max(1, h - 0.6)} className={modern ? states[bi] : b.state} />
                      ))}
                      {!modern && c.bands.map((b, bi) => b.id === homeBand && <rect key="now" x={ci * 22 + 1} y={3.4 + bi * h} width={20} height={h + 0.8} className="now" />)}
                    </g>
                  )
                })}
              </svg>
              <p className="d8s-key-row"><span className="read">Answered</span><span className="pass">Not sure or skipped</span>{!modern && <span className="now">This question</span>}<span>Still to come</span></p>
              <p className="d8s-note">Each line is one band of the genome you will see at the end, and each column is one chromosome. Some answers open follow-up questions.{r.limited ? ' This path has been shortened.' : ''}</p>
            </div>}
          </section>
        )}

        {modern && firstPartScreen && screen.module && <p className="d8s-part">
          {fresh ? 'Part 1 of 7' : 'A good place to pause.'}
        </p>}
        {followUp && !effect && r.remaining.includes(followUp) && !blocked && <div className="d8s-notice" role="status">
          <p>Your edit opened a follow-up earlier in the survey.</p>
          <button type="button" className="d8s-link" onClick={() => { go(followUp); setFollowUp(null) }}>Go to the follow-up</button>
          <button type="button" className="d8s-link" onClick={() => setFollowUp(null)}>Keep going</button>
        </div>}
        {blocked && (
          <div className="d8s-notice" role="alert" ref={noticeBox}>
            {blocked === 'version' ? <>
              <p><b>The survey was updated after you opened this page.</b> New answers can’t be saved from this older copy. Refresh to load the current one.{unsent > 0 && ' Your latest changes are pending.'}</p>
              <div className="d8s-row"><button type="button" className="d8s-primary" onClick={() => { refreshing.current = true; window.location.reload() }}>Refresh</button></div>
            </> : blocked === 'session' ? owner === 'guest' ? <>
              <p><b>You signed in after opening this page.</b> Refresh to continue with your account. The guest answers on this page are kept in this browser.</p>
              <div className="d8s-row"><button type="button" className="d8s-primary" onClick={() => { refreshing.current = true; window.location.reload() }}>Refresh</button></div>
            </> : <>
              <p>{sessionEndedText(backedUp ? 'browser' : 'page')}</p>
              <SaveGuest signInOnly />
            </> : <>
              <p><b>We can’t find your saved answers.</b> Check <a href="/d8/history">My genomes and saved drafts</a> if you submitted the survey.</p>
              <p>This page still holds your answers. You can save them as a new draft or start again.</p>
              <div className="d8s-row">
                <button type="button" className="d8s-primary" disabled={rechecking} onClick={() => void recheckGone()}>{rechecking ? 'Checking…' : 'Try loading again'}</button>
                <button type="button" className="d8s-quiet" onClick={() => resolveGone(true)}>Keep these answers</button>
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
                  <button type="button" className="d8s-link" disabled={submitting} onClick={() => {
                    update({ ...latest.current, [c.slot]: c.dropped }, undefined, [c.slot])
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

        {screen && screen.kind !== 'single' && current ? (
          <section ref={card} className="d8s-card" aria-label={screen.kind === 'pair' ? 'Paired cases' : 'Questions with shared answers'}>
            <div className="d8s-crumb d8s-module">
              <p>{firstModuleScreen ? screen.module?.lead : screen.module?.chapter}</p>
              {tick}
            </div>
            {context}
            <GroupedSurveyCard key={screen.key} screen={screen} heading={heading} describedBy={describedBy} questions={questions} edition={edition} used={r.used}
              disabled={!!blocked || submitting} onAnswer={(values, interaction) => {
                if (blocked || submitting || performance.now() < openAt.current) return
                setCursor(current)
                commit(values, interaction)
              }} />
            <p className="d8s-effect" role="status">{effect}</p>
            <div className="d8s-actions">
              <button type="button" className="d8s-primary" disabled={!!blocked || submitting || !groupDone} onClick={() => advance(current)}>Continue</button>
              <button type="button" className="d8s-quiet d8s-back" disabled={!previous || submitting} onClick={back}>← Back</button>
              {groupDone && resume && resume !== nextOpenScreen(r, screens, current) && <button type="button" className="d8s-link" onClick={() => go(resume)}>Resume where you left off</button>}
            </div>
          </section>
        ) : q && current ? (
          <section ref={card} className={'d8s-card' + (flashing ? ' d8s-busy' : '')} aria-label="Survey question">
            <div className={'d8s-crumb' + (modern ? ' d8s-module' : '')}>
              {modern ? <p>{topic ?? (firstModuleScreen ? screen?.module?.lead : screen?.module?.chapter)}</p> :
                <span>{existing !== undefined && !flashing ? 'Reviewing' : 'Question'}</span>}
              {tick}
            </div>
            <div className="d8s-in" key={current}>
              {existing !== undefined && !flashing && <p className="d8s-note">You already answered this question. <button type="button" className="d8s-link" onClick={() => go(resume)}>{r.remaining.length ? 'Resume where you left off' : 'Return to finish'}</button></p>}
              {context}
              <fieldset disabled={!!blocked || submitting}>
                <legend><h2 className="d8s-stem" ref={heading} tabIndex={-1} aria-describedby={describedBy}>{q.lead && <span className="d8s-lead"><Rich text={q.lead} /></span>}<Rich text={q.stem} /><Given text={aid.given} /></h2></legend>
                {aid.help && <Help text={aid.help} fold={choices.length > 8} />}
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
              <p className="d8s-effect" role="status">{effect}</p>
              <div className="d8s-actions">
                {q.multi && !onward && <button type="button" className="d8s-primary" disabled={!!blocked || submitting || !picked.length} onClick={() => { if (ready()) give(current, picked) }}>Continue</button>}
                {onward && <button type="button" className="d8s-primary" onClick={() => go(resume)}>{r.remaining.length ? 'Next open question' : 'Back to the finish'}</button>}
                <button type="button" className="d8s-quiet d8s-back" onClick={back} disabled={submitting || !previous}>← Back</button>
                <button type="button" className="d8s-quiet" disabled={!!blocked || submitting} aria-pressed={existing === 'unsure'} onClick={() => { if (ready()) choose(current, 'unsure') }}>Not sure</button>
                <button type="button" className="d8s-quiet" disabled={!!blocked || submitting} aria-pressed={existing === 'skip'} onClick={() => { if (ready()) choose(current, 'skip') }}>Skip</button>
              </div>
              <p className="d8s-hint">Keyboard: press {keyFor(0)} to {keyFor(choices.length - 1)} to choose{q.multi ? ', then Enter to continue' : ''}.</p>
            </div>
          </section>
        ) : (
          <section ref={card} className="d8s-card d8s-done" aria-label="Finish">
            <div className="d8s-crumb"><span>Finish</span>{tick}</div>
            <h2 ref={heading} tabIndex={-1}>Every question on your path is answered</h2>
            <p className="d8s-note">You can still review or change your answers before you submit.</p>
            {failure && (
              <div className="d8s-notice d8s-fail" role="alert">
                {failure === 'server' && <p><b>Your genome can’t be made right now.</b> Your answers are saved. The problem is on our side, not with your answers. Try again in a few minutes. You can also close this page and come back later in this browser.</p>}
                {failure === 'offline' && <p><b>You’re offline.</b> Your answers are saved. Reconnect, then try again.</p>}
                {failure === 'unsaved' && <p><b>Your last answers haven’t reached us yet.</b> {backedUp ? 'They are kept in this browser, and we keep trying to send them.' : 'Keep this page open while we keep trying to send them.'} Try again once you’re connected.</p>}
                <div className="d8s-row"><button type="button" className="d8s-quiet" onClick={() => { void submit() }}>Try again</button></div>
              </div>
            )}
            <div className="d8s-actions">
              <button type="button" className="d8s-primary" onClick={() => { if (ready()) void submit() }} disabled={submitting || !!blocked}>{submitting ? 'Making your genome…' : 'See my genome'}</button>
              <button type="button" className="d8s-quiet d8s-back" onClick={back} disabled={submitting || !previous}>← Back</button>
            </div>
          </section>
        )}
        {trouble && !blocked && (
          <div className="d8s-trouble">
            <p><b>{trouble === 'offline' ? 'You’re offline.' : 'We can’t save right now.'}</b> Your latest changes {backedUp ? 'are kept in this browser and will send ' + (trouble === 'offline' ? 'when you reconnect.' : 'as soon as we can.') : 'not saved yet. Keep this page open.'}</p>
            <button type="button" disabled={save === 'saving'} onClick={() => { fails.current = 0; void flush() }}>{save === 'saving' ? 'Trying…' : 'Try now'}</button>
          </div>
        )}
        {!fresh && !trouble && !blocked && <p className="d8s-note d8s-rest">{owner === 'guest' ? 'Your progress is private to this browser. Save it to an account to continue on another device.' : 'Your progress saves to your account as you go.'}</p>}
        {owner === 'guest' && !checkingProgress && !blocked && !submitting && <SaveGuest />}

        <section className="d8s-device" aria-label="Device recovery copy">
          <p className="d8s-note">{deviceCopy
            ? 'We keep a copy of your answers in this browser so you don’t lose them. Anyone who uses this browser could see them.'
            : 'You can keep a recovery copy of your answers on this device. Anyone who uses this browser could see it.'}</p>
          <button type="button" className="d8s-link" onClick={toggleDeviceCopy}>{deviceCopy ? 'Delete the copy on this device' : 'Keep a recovery copy on this device'}</button>
          <p className="d8s-note" role="status">{deviceMessage}</p>
        </section>

        {done > 0 && <details className="d8s-review" open={reviewing}>
          <summary onClick={e => { e.preventDefault(); if (!submitting) setReviewing(v => !v) }}>Review your answers</summary>
          {reviewing && <ReviewList edition={edition} questions={questions} r={r} onOpen={openAnswer} revised={revised} toggleRevised={() => setRevised(v => !v)} />}
        </details>}
      </div>
    </main>
  )
}
