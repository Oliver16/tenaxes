'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import ProfileContext from './ProfileContext'
import { validPresentation, editionOf, hasUpdate, type Carry } from '@/lib/d8/edition'
import { editions } from '@/lib/d8/editions'
import { questionsForEdition } from '@/lib/d8/survey-questions'
import { loadEdition } from '@/lib/d8/cases-3'
import EditCopy from './EditCopy'
import { validateAnswers, type Answers } from '@/lib/d8/bank'
import { friendChoices, connectFriendSelector } from './friend-selector'
import { buildGenome, personFromPositions } from './genome-model'
import { mount } from './genome-view'
import { ShareGenome, type SavedFriend } from './ShareGenome'
import { useAuth } from '@/contexts/AuthContext'
import './genome.css'
import './results-top.css'

type Result = { carried?:Carry; edition?:string; orderIndex?:number; version: string; sessionId: string; answers: Answers; scores: Record<string, unknown>; createdAt: string }
type State =
  | { kind: 'loading' }
  | { kind: 'ready'; result: Result }
  | { kind: 'missing' }
  | { kind: 'error'; message: string }

function isResult(x: unknown): x is Result {
  if (!x || typeof x !== 'object') return false
  const r = x as Record<string, unknown>
  return typeof r.version === 'string' && validPresentation(r.edition,r.orderIndex,r.interactions) && validateAnswers(r.answers,r.edition as string | undefined) &&
    !!r.scores && typeof r.scores === 'object' && !Array.isArray(r.scores)
}

export default function GenomeResults({ sessionId, account }: { sessionId: string; account?: ReactNode }) {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const host = useRef<HTMLDivElement>(null)
  const selector = useRef<ReturnType<typeof connectFriendSelector> | null>(null)
  const compareFriend = (id: string) => {
    setPanel(null)
    selector.current?.compare(id)
  }
  const [friends,setFriends] = useState<SavedFriend[]>([])
  const {user,loading}=useAuth()
  const [panel, setPanel] = useState<'share' | 'manage' | null>(null)
  const toggle = (name: 'share' | 'manage') => setPanel(current => current === name ? null : name)
  const showShare = useCallback(() => setPanel('share'), [])
  const userId = user?.id
  const [deepDive, setDeepDive] = useState<'' | 'new' | 'saved'>('')

  // Someone who signed in to keep a guest result still has to confirm the save, so show that step.
  useEffect(() => {
    if (loading || !userId) return
    const stop = new AbortController()
    fetch('/api/d8/account', { signal: stop.signal, cache: 'no-store' })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        const unsaved = data?.records?.some((r: { id: string; guest: boolean }) => r.id === sessionId && r.guest)
        if (unsaved && !stop.signal.aborted) setPanel(current => current ?? 'manage')
      })
      .catch(() => {})
    return () => stop.abort()
  }, [sessionId, loading, userId])

  useEffect(() => {
    if(loading)return
    const stop = new AbortController()
    setState({ kind: 'loading' })
    fetch('/api/d8/results/' + encodeURIComponent(sessionId), { signal: stop.signal, cache: 'no-store' })
      .then(async res => {
        if (res.status === 401 || res.status === 403 || res.status === 404) return setState({ kind: 'missing' })
        if (!res.ok) throw new Error('The results service answered ' + res.status + '.')
        const body: unknown = await res.json()
        await loadEdition((body as Result | null)?.edition, 'results')
        if (stop.signal.aborted) return
        if (!isResult(body)) throw new Error('The saved result could not be read.')
        setState({ kind: 'ready', result: body })
      })
      .catch(e => { if (!stop.signal.aborted) setState({ kind: 'error', message: e instanceof Error ? e.message : 'Something went wrong.' }) })
    return () => stop.abort()
  }, [sessionId, attempt, loading, user?.id])

  const result = state.kind === 'ready' ? state.result : null
  // Offer Deep Dive only where it can be used, or where there is a saved reading to open or delete.
  useEffect(() => {
    setDeepDive('')
    if (!result) return
    const stop = new AbortController()
    fetch('/api/d8/results/' + encodeURIComponent(result.sessionId) + '/deep-dive', { signal: stop.signal, cache: 'no-store' })
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (!stop.signal.aborted) setDeepDive(data?.revision > 0 ? 'saved' : data?.available === true ? 'new' : '') })
      .catch(() => {})
    return () => stop.abort()
  }, [result])
  useEffect(() => {
    if (!result || !host.current) return
    const { D, C } = buildGenome(result.answers, result.scores, result.edition ? questionsForEdition(result.edition) : undefined, result.edition)
    const choices = friendChoices(friends, result.edition)
    for (const f of choices.available) D.people.push(personFromPositions(f.snapshot, f.label))
    const unmount = mount(host.current, D, C)
    const connection = connectFriendSelector(host.current, choices)
    selector.current = connection
    return () => {
      selector.current = null
      connection.disconnect()
      unmount()
    }
  }, [result, friends])

  if (state.kind === 'ready') {
    return (
      <main className="d8g">
        <div className="wrap d8g-head">
          <div className="d8g-title">
            <div>
              <p className="k">Your results</p>
              <h1>Your belief genome</h1>
            </div>
            <div className="d8g-actions" role="group" aria-label="Share and manage this result">
              <button type="button" className="d8g-main-action" aria-expanded={panel === 'share'} aria-controls="d8g-share" onClick={() => toggle('share')}>Share or compare</button>
              <button type="button" aria-expanded={panel === 'manage'} aria-controls="d8g-manage" onClick={() => toggle('manage')}>Save, explore, edit</button>
              {deepDive && <Link className="d8g-deep" href={'/d8/results/' + encodeURIComponent(sessionId) + '/deep-dive'}>{deepDive === 'saved' ? 'Read my Deep Dive' : 'Get a Deep Dive'}</Link>}
            </div>
          </div>
          {hasUpdate(state.result.edition) && panel !== 'manage' &&
            <button className="d8g-btn" type="button" onClick={() => setPanel('manage')}>Review my survey update</button>}
          {/* Both panels stay mounted while closed: sharing keeps saved friends in sync with the view below. */}
          <ShareGenome result={state.result} edition={state.result.edition} id={sessionId} panelId="d8g-share" open={panel === 'share'} onInvite={showShare} onCompare={compareFriend} setFriends={setFriends}/>
          <section id="d8g-manage" hidden={panel !== 'manage'} className="card d8g-panel d8g-manage" aria-label="Save, explore, edit">
            <div className="d8g-account">{account}</div>
            {state.result.carried && <p className="note">Some responses were carried forward from the {editions[state.result.carried.from].carriedAs} edition. Some paired answers were given separately. Review them in Edit a copy if your views have changed.</p>}
            <ProfileContext result={state.result} />
            <EditCopy previous={state.result.answers} sourceEdition={state.result.edition} sourceOrder={state.result.orderIndex} id={sessionId} owner={user?.id ?? 'guest'} />
          </section>
        </div>
        <div ref={host} className="d8g-view" />
        <p className="d8g-foot">
          {editionOf(state.result.edition).catalog === '08.9' ? <>Results version {state.result.version} · {editionOf(state.result.edition).label}</> : <>{editionOf(state.result.edition).label}, scored by its own rules</>}
          {state.result.createdAt ? ' · saved ' + new Date(state.result.createdAt).toLocaleDateString() : ''}
          {' · '}Each band is read from one answer. The genome is a display and does not affect matches.
        </p>
      </main>
    )
  }
  return (
    <main className="d8g">
      <div className="wrap d8g-state">
        <p className="k">Your results</p>
        <h1>Your belief genome</h1>
        <div className="card" role={state.kind === 'loading' ? 'status' : 'alert'}>
          {state.kind === 'loading' && <p>Reading your genome…</p>}
          {state.kind === 'missing' && (<>
            <h2>We couldn’t open this result</h2>
            <p className="note">Results are private. They open in the browser that completed the survey, or after signing in to the account that owns them.</p>
            <p style={{ marginTop: 14 }}><Link className="d8g-btn" href="/d8/survey">Go to the survey</Link></p>
          </>)}
          {state.kind === 'error' && (<>
            <h2>Something went wrong</h2>
            <p className="note">{state.message}</p>
            <p style={{ marginTop: 14 }}><button className="d8g-btn" type="button" onClick={() => setAttempt(n => n + 1)}>Try again</button></p>
          </>)}
        </div>
        {state.kind !== 'loading' && <div className="d8g-account">{account}</div>}
      </div>
    </main>
  )
}
