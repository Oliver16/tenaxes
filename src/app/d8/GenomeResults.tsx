'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { validateAnswers, type Answers } from '@/lib/d8/bank'
import { buildGenome, isSharedPositions, personFromPositions } from './genome-model'
import { mount } from './genome-view'
import { ShareGenome } from './ShareGenome'
import { type Genome } from '@/lib/d8/genome'
import './genome.css'

type Result = { version: string; sessionId: string; answers: Answers; scores: Record<string, unknown>; createdAt: string }
type State =
  | { kind: 'loading' }
  | { kind: 'ready'; result: Result }
  | { kind: 'missing' }
  | { kind: 'error'; message: string }

function isResult(x: unknown): x is Result {
  if (!x || typeof x !== 'object') return false
  const r = x as Record<string, unknown>
  return typeof r.version === 'string' && validateAnswers(r.answers) &&
    !!r.scores && typeof r.scores === 'object' && !Array.isArray(r.scores)
}

export default function GenomeResults({ sessionId }: { sessionId: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const host = useRef<HTMLDivElement>(null)
  const [friend,setFriend] = useState<Genome|null>(null)

  useEffect(() => {
    const stop = new AbortController()
    setState({ kind: 'loading' })
    fetch('/api/d8/results/' + encodeURIComponent(sessionId), { signal: stop.signal, cache: 'no-store' })
      .then(async res => {
        if (res.status === 401 || res.status === 403 || res.status === 404) return setState({ kind: 'missing' })
        if (!res.ok) throw new Error('The results service answered ' + res.status + '.')
        const body: unknown = await res.json()
        if (!isResult(body)) throw new Error('The saved result could not be read.')
        setState({ kind: 'ready', result: body })
      })
      .catch(e => { if (!stop.signal.aborted) setState({ kind: 'error', message: e instanceof Error ? e.message : 'Something went wrong.' }) })
    return () => stop.abort()
  }, [sessionId, attempt])

  const result = state.kind === 'ready' ? state.result : null
  useEffect(() => {
    if (!result || !host.current) return
    // A friend snapshot made before the genome was split (one value per old characteristic) cannot be laid over the
    // new bands. A link in the visible-positions format (see visiblePositions in genome-model) is laid over as before.
    const { D, C } = buildGenome(result.answers, result.scores)
    const shared: unknown = friend
    const withFriend = isSharedPositions(shared)
    if (withFriend) D.people.push(personFromPositions(shared, 'Your friend'))
    const unmount = mount(host.current, D, C)
    const selector = host.current.querySelector<HTMLSelectElement>('#cmp')
    if (withFriend && selector) {
      selector.value = 'p:1'
      selector.dispatchEvent(new Event('change'))
    }
    return unmount
  }, [result, friend])

  if (state.kind === 'ready') {
    return (
      <main className="d8g">
        <ShareGenome id={sessionId} setFriend={setFriend}/>
        {friend && !isSharedPositions(friend as unknown) ? (
          <div className="wrap" role="status"><div className="card"><p className="note">
            That comparison link was made with an earlier version of the genome, so it cannot be laid over these bands.
            Ask your friend to open their results and share a new link.
          </p></div></div>
        ) : null}
        <div ref={host} />
        <p className="d8g-foot">
          Results version {state.result.version}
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
      </div>
    </main>
  )
}
