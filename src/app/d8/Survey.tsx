'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { choicesFor, questions, route, validateAnswers, type Answer, type Answers, type Route } from '@/lib/d8/bank'
import { GENOME_MAP, ladder, surveyChoices, whereIs } from './genome-map'
import './survey.css'

const VERSION = '08.9'
const AGREEMENT = ['sd', 'd', 'n', 'a', 'sa']

type Save = 'idle' | 'saving' | 'saved' | 'error'

/** Stems mark emphasis as **word**. Render it as bold without touching HTML. */
function Rich({ text }: { text: string }) {
  return <>{text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>))}</>
}

async function errorText(res: Response): Promise<string> {
  const body = (await res.clone().json().catch(() => null)) as { error?: unknown } | null
  return body && typeof body.error === 'string' ? body.error : ''
}

function tryRoute(answers: Answers): Route | null {
  try { return route(answers) } catch { return null }
}

function answerLabel(slot: string, v: Answer): string {
  if (v === 'unsure') return 'Not sure'
  if (v === 'skip') return 'Skipped'
  const q = questions[slot]
  return (Array.isArray(v) ? v : [v]).map(c => q.options[c] ?? c).join(' · ')
}

export default function Survey({ showFirstQuestion }: { showFirstQuestion: boolean }) {
  const router = useRouter()
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [answers, setAnswers] = useState<Answers>({})
  const [cursor, setCursor] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [save, setSave] = useState<Save>('idle')
  const [notice, setNotice] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [attempt, setAttempt] = useState(0)

  // The server's revision and what it last stored. Saves run one at a time.
  const revision = useRef(0)
  const stored = useRef<Answers>({})
  const latest = useRef<Answers>({})
  const busy = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const adopt = useCallback((body: unknown) => {
    const b = (body && typeof body === 'object' ? body : {}) as { answers?: unknown; revision?: unknown }
    const a = validateAnswers(b.answers) ? b.answers : {}
    revision.current = typeof b.revision === 'number' ? b.revision : 0
    stored.current = a; latest.current = a
    setAnswers(a); setCursor(null)
  }, [])

  const load = useCallback(async (signal?: AbortSignal) => {
    const res = await fetch('/api/d8/progress', { cache: 'no-store', signal })
    const empty = res.status === 404 || res.status === 204
    if (!res.ok && !empty) throw new Error(String(res.status))
    const body: unknown = empty ? null : await res.json().catch(() => null)
    if (!signal?.aborted) adopt(body)
  }, [adopt])

  useEffect(() => {
    const request = new AbortController()
    setPhase('loading')
    load(request.signal)
      .then(() => { if (!request.signal.aborted) setPhase('ready') })
      .catch(() => { if (!request.signal.aborted) setPhase('failed') })
    return () => request.abort()
  }, [load, attempt])

  /** Write the newest answers. Returns true once the server holds them. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (busy.current) return false
    busy.current = true
    try {
      while (stored.current !== latest.current) {
        const sending = latest.current
        setSave('saving')
        const res = await fetch('/api/d8/progress', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers: sending, revision: revision.current, version: VERSION }),
        })
        if (res.status === 409) {
          const why = await errorText(res)
          if (/refresh/i.test(why)) { setNotice('The survey has been updated. Refresh this page to continue; your saved answers are kept.'); setSave('error'); return false }
          await load()
          setNotice('Your progress was changed in another tab or on another device. The latest saved answers are shown.')
          setSave('saved')
          return false
        }
        if (!res.ok) throw new Error(String(res.status))
        const body = (await res.json().catch(() => null)) as { revision?: unknown } | null
        if (!body || typeof body.revision !== 'number') throw new Error('revision')
        revision.current = body.revision
        stored.current = sending
      }
      setSave('saved')
      return true
    } catch {
      setSave('error')
      return false
    } finally {
      busy.current = false
    }
  }, [load])

  const update = useCallback((next: Answers) => {
    latest.current = next
    setAnswers(next)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => { void flush() }, 500)
  }, [flush])

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const r = useMemo(() => tryRoute(answers), [answers])
  const current = r ? (cursor && r.active.includes(cursor) ? cursor : r.remaining[0] ?? null) : null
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

  const give = useCallback((slot: string, value: Answer) => {
    const next = { ...latest.current, [slot]: value }
    const nr = tryRoute(next)
    update(next)
    setNotice(null)
    if (!nr) return
    const at = nr.active.indexOf(slot)
    setCursor(nr.active.slice(at + 1).find(s => nr.remaining.includes(s)) ?? nr.remaining[0] ?? null)
  }, [update])

  // A single-choice answer is one tap: the choice lights up for a moment so it is seen, then the next question arrives.
  const [pending, setPending] = useState<{ slot: string; value: Answer } | null>(null)
  const pendingTimer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(pendingTimer.current), [])
  const choose = useCallback((slot: string, value: Answer) => {
    if (pendingTimer.current) return
    const still = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setPending({ slot, value })
    pendingTimer.current = setTimeout(() => {
      pendingTimer.current = undefined
      setPending(null)
      give(slot, value)
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    }, still ? 120 : 340)
  }, [give])


  const toggle = useCallback((code: string) => {
    if (!q) return
    setPicked(p => {
      if (p.includes(code)) return p.filter(c => c !== code)
      if (q.exclusive.includes(code)) return [code]
      return [...p.filter(c => !q.exclusive.includes(c)), code]
    })
  }, [q])

  const back = useCallback(() => {
    if (!r || !r.active.length) return
    const at = current ? r.active.indexOf(current) : r.active.length
    if (at > 0) setCursor(r.active[at - 1])
  }, [r, current])

  const submit = useCallback(async () => {
    if (submitting) return
    setSubmitting(true); setNotice(null)
    try {
      if (timer.current) clearTimeout(timer.current)
      if (stored.current !== latest.current && !(await flush())) {
        setNotice('Your answers could not be saved yet. Check your connection and try again.')
        return
      }
      const res = await fetch('/api/d8/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: VERSION, answers: latest.current, revision: revision.current }),
      })
      if (res.status === 409) {
        const why = await errorText(res)
        if (/refresh/i.test(why)) { setNotice('The survey has been updated. Refresh this page to continue; your saved answers are kept.'); return }
        await load()
        setNotice('Your progress was changed elsewhere before it could be submitted. Please check the latest answers and submit again.')
        return
      }
      if (res.status === 422) {
        setCursor(null)
        setNotice('Some questions on your path still need an answer before you can submit.')
        return
      }
      const body = (await res.json().catch(() => null)) as { sessionId?: unknown } | null
      if (!res.ok || !body || typeof body.sessionId !== 'string') {
        setNotice('The survey could not be submitted. Nothing was lost; please try again.')
        return
      }
      router.push('/d8/results/' + encodeURIComponent(body.sessionId))
    } catch {
      setNotice('The survey could not be submitted. Nothing was lost; please try again.')
    } finally {
      setSubmitting(false)
    }
  }, [submitting, flush, load, router])

  // Number keys choose an option; Enter confirms a multi-select.
  useEffect(() => {
    if (phase !== 'ready' || !q || !current || reviewing) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.metaKey || e.ctrlKey || e.altKey || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      const n = Number(e.key)
      if (Number.isInteger(n) && n >= 1 && n <= choices.length) {
        e.preventDefault()
        if (q.multi) toggle(choices[n - 1]); else choose(current, choices[n - 1])
      } else if (e.key === 'Enter' && q.multi && picked.length) {
        e.preventDefault(); give(current, picked)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, q, current, choices, picked, reviewing, give, toggle, choose])

  // Which bands have been read so far, for the progress map.
  const map = useMemo(() => {
    const used = r ? r.used : {}
    // one band is read once its own question has been answered
    return GENOME_MAP.map(c => ({
      id: c.id, name: c.name,
      bands: c.regions.flatMap(reg => reg.bands.map(b => ({ id: b.id, read: Object.prototype.hasOwnProperty.call(used, b.slot) }))),
    }))
  }, [r])

  const checkingProgress = phase === 'loading'
  if (checkingProgress && !showFirstQuestion) return <main className="d8s"><div className="d8s-wrap"><p className="d8s-k">Survey</p><h1>Polyaxis</h1><div className="d8s-card" role="status">Loading your progress…</div></div></main>
  if (phase === 'failed' || !r) {
    return (
      <main className="d8s"><div className="d8s-wrap"><p className="d8s-k">Survey</p><h1>Polyaxis</h1>
        <div className="d8s-card" role="alert">
          <h2>{phase === 'failed' ? 'Your progress could not be loaded' : 'These saved answers could not be read'}</h2>
          <p className="d8s-note">Nothing has been changed. Check your connection and try again.</p>
          <p><button type="button" className="d8s-primary" onClick={() => setAttempt(n => n + 1)}>Try again</button></p>
        </div></div></main>
    )
  }

  const answered = Object.keys(r.used).length
  const here = current ? whereIs(current) : undefined
  const homeBand = here?.band
  const readBands = map.reduce((n, c) => n + c.bands.filter(b => b.read).length, 0)
  const totalBands = map.reduce((n, c) => n + c.bands.length, 0)
  const flashing = pending !== null && pending.slot === current
  const existing = flashing && pending ? pending.value : current ? answers[current] : undefined
  // A ladder whose steps say "Also…" is cumulative: choosing a step takes in the steps before it, back to the base step.
  const steps = rungs ? choices.filter(c => rungs.has(c)) : []
  const firstAlso = q ? steps.findIndex(c => /^also\b/i.test(q.options[c] ?? '')) : -1
  const stacked = firstAlso > 0
  const chosenAt = typeof existing === 'string' ? steps.indexOf(existing) : -1
  const included = new Set(stacked && chosenAt >= firstAlso ? steps.slice(firstAlso - 1, chosenAt) : [])
  const position = current ? r.active.indexOf(current) + 1 : r.active.length

  return (
    <main className="d8s">
      <div className="d8s-wrap">
        <p className="d8s-k">Survey</p>
        <h1>Sequencing your worldview</h1>

        <section className="d8s-progress" aria-label="Progress">
          <div className="d8s-meter" role="progressbar" aria-valuemin={0} aria-valuemax={r.active.length} aria-valuenow={answered}
            aria-label={answered + ' of ' + r.active.length + ' questions answered so far'}>
            <i style={{ width: (r.active.length ? (answered / r.active.length) * 100 : 0) + '%' }} />
          </div>
          <p className="d8s-count">
            <b>{answered}</b> answered · <b>{r.remaining.length}</b> open now · {readBands} of {totalBands} bands read
            <span className={'d8s-save d8s-save-' + save} aria-live="polite">
              {checkingProgress ? 'Checking for saved progress…' : save === 'saving' ? 'Saving…' : save === 'saved' ? 'Saved' : save === 'error' ? 'Not saved' : ''}
              {save === 'error' && <button type="button" onClick={() => { void flush() }}>Retry</button>}
            </span>
          </p>
          <svg className="d8s-map" viewBox={'0 0 ' + (map.length * 22) + ' 104'} role="img" aria-label={readBands + ' of ' + totalBands + ' bands read'}>
            {map.map((c, ci) => {
              const h = 96 / Math.max(...map.map(m => m.bands.length))
              return (
                <g key={c.id}>
                  <title>{c.name}</title>
                  {c.bands.map((b, bi) => (
                    <rect key={b.id} x={ci * 22 + 4} y={4 + bi * h} width={14} height={Math.max(1, h - 0.6)}
                      className={(b.read ? 'read' : '') + (b.id === homeBand ? ' now' : '')} />
                  ))}
                </g>
              )
            })}
          </svg>
          <p className="d8s-note">Answers can open follow-up questions, so the count of open questions moves as you go.{r.limited ? ' This path has been shortened.' : ''}</p>
        </section>

        {notice && <div className="d8s-notice" role="alert">{notice}</div>}

        {q && current ? (
          <section className={'d8s-card' + (flashing ? ' d8s-busy' : '')} aria-live="polite">
            <p className="d8s-crumb">
              Question {position}{here ? ' · ' + here.chromosome + ' › ' + here.region : ''}
            </p>
            {q.lead && <p className="d8s-lead"><Rich text={q.lead} /></p>}
            <fieldset disabled={checkingProgress}>
              <legend className="d8s-stem"><Rich text={q.stem} /></legend>
              {q.help && <p className="d8s-help"><Rich text={q.help} /></p>}
              {q.multi && <p className="d8s-note">Select all that apply, then continue.</p>}
              {stacked && !q.help && <p className="d8s-note">Choose one step. Each “Also” choice includes the basic rules and any earlier “Also” steps.</p>}
              <div className={'d8s-options' + (isScale ? ' d8s-scale' : '') + (rungs ? ' d8s-ladder' : '')}>
                {choices.map((code, i) => {
                  const on = q.multi ? picked.includes(code) : existing === code
                  return (
                    <button key={code} type="button" className={'d8s-option' + (rungs ? (rungs.has(code) ? ' d8s-rung' : ' d8s-off') : '') + (included.has(code) ? ' d8s-inc' : '')} aria-pressed={on}
                      onClick={() => (q.multi ? toggle(code) : choose(current, code))}>
                      <span className="d8s-key" aria-hidden="true">{i + 1}</span>
                      <span><Rich text={q.options[code] ?? code} />{included.has(code) && <small className="d8s-included">Included</small>}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <div className="d8s-actions">
              <button type="button" className="d8s-quiet" onClick={back} disabled={checkingProgress || position <= 1}>← Back</button>
              <span className="d8s-grow" />
              <button type="button" className="d8s-quiet" aria-pressed={existing === 'unsure'} disabled={checkingProgress} onClick={() => choose(current, 'unsure')}>Not sure</button>
              <button type="button" className="d8s-quiet" aria-pressed={existing === 'skip'} disabled={checkingProgress} onClick={() => choose(current, 'skip')}>Skip</button>
              {q.multi && <button type="button" className="d8s-primary" disabled={checkingProgress || !picked.length} onClick={() => give(current, picked)}>Continue</button>}
              {!q.multi && existing !== undefined && r.remaining.length > 0 && <button type="button" className="d8s-primary" onClick={() => setCursor(null)}>Next open question</button>}
            </div>
          </section>
        ) : (
          <section className="d8s-card d8s-done">
            <h2>Every question on your path is answered</h2>
            <p className="d8s-note">You answered {answered} questions. You can still review or change any of them before you submit.</p>
            <div className="d8s-actions">
              <button type="button" className="d8s-quiet" onClick={back}>← Back</button>
              <span className="d8s-grow" />
              <button type="button" className="d8s-primary" onClick={() => { void submit() }} disabled={submitting}>{submitting ? 'Submitting…' : 'See my genome'}</button>
            </div>
          </section>
        )}

        <details className="d8s-review" open={reviewing} onToggle={e => setReviewing((e.target as HTMLDetailsElement).open)}>
          <summary>Review your answers ({answered})</summary>
          {reviewing && (
            <ol>
              {r.active.filter(s => Object.prototype.hasOwnProperty.call(r.used, s)).map(s => (
                <li key={s}>
                  <button type="button" onClick={() => { setCursor(s); setReviewing(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
                    <span><Rich text={questions[s].stem} /></span>
                    <small>{answerLabel(s, r.used[s])}</small>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </details>
      </div>
    </main>
  )
}
