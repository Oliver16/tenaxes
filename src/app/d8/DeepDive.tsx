'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import Link from 'next/link'
import type { Dive, Finding, Prompt } from '@/lib/d8/deep-dive'
import { useAuth } from '@/contexts/AuthContext'
import {
  REPLY_LIMIT, REVISION_LIMIT, changedSince, comparisons, evidence, isReport, nonblank, paragraphs, profileGrade, sameReplies, splitAnswer,
  type Report,
} from './deep-dive-view'
import './genome.css'
import './results-top.css'
import './deep-dive.css'

const about: Record<string, string> = {
  principles: 'Rules you apply in more than one subject.',
  tensions: 'Answers that pull against each other. Some are contradictions. Others may be exceptions you meant to make.',
  convention: 'Combinations that cut across the usual political camps. This doesn’t say how rare they are.',
  relationships: 'How your answers fit named traditions, and where the fit stops.',
  questions: 'All optional. A reply changes only the finding it’s linked to.',
}
const preview: Record<string, string> = {
  philosophy: 'One essay on the society your answers describe.',
  principles: 'Rules you apply in more than one subject.',
  tensions: 'Answers that pull against each other.',
  convention: 'Combinations that cut across the usual camps.',
  relationships: 'Which traditions fit, and where they stop fitting.',
  questions: 'Up to four, if you want to add context.',
}
const disclosure = 'Send selected questions and answers, profile evidence, coverage summaries and any replies to OpenAI. These may reveal your political, religious and other personal beliefs.'
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

type Outcome = { report: Report } | { status: number }
async function request(id: string, method: 'GET' | 'POST' | 'DELETE', signal: AbortSignal, body?: unknown): Promise<Outcome> {
  const response = await fetch('/api/d8/results/' + encodeURIComponent(id) + '/deep-dive', {
    method, signal, cache: 'no-store', credentials: 'same-origin', mode: 'same-origin', redirect: 'error', referrerPolicy: 'strict-origin',
    headers: {
      ...(method === 'GET' ? {} : { 'x-d8-action': 'deep-dive' }),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) return { status: response.status }
  const data: unknown = await response.json()
  if (!isReport(data)) throw new Error('Unreadable report')
  return { report: data }
}

/** Starts a clean page for each owner. Session refreshes for the same owner leave unsent text alone. */
export default function DeepDive({ sessionId }: { sessionId: string }) {
  const { user, loading } = useAuth()
  const owner = user?.id ?? 'guest'
  const [settled, settle] = useState<string | null>(null)
  useEffect(() => { if (!loading) settle(owner) }, [loading, owner])
  if (settled !== owner) return <Shell id={sessionId}><Loading /></Shell>
  return <Reading key={sessionId + owner} id={sessionId} />
}

function Shell({ id, children, aside }: { id: string; children: ReactNode; aside?: ReactNode }) {
  return <main className="d8g dd">
    <div className="wrap d8g-state">
      <Link className="dd-back" href={'/d8/results/' + encodeURIComponent(id)}>Back to my genome</Link>
      <div className="d8g-title">
        <div>
          <p className="k">Your results</p>
          <h1>Deep Dive</h1>
        </div>
        {aside}
      </div>
      {children}
    </div>
  </main>
}
const Loading = () => <div className="card" role="status"><p>Opening your Deep Dive…</p></div>

type State = { kind: 'loading' } | { kind: 'ready'; report: Report } | { kind: 'missing' } | { kind: 'error' }
type Busy = '' | 'write' | 'delete'

function Reading({ id }: { id: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [busy, setBusy] = useState<Busy>('')
  const [consent, setConsent] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState('')
  const [deleteProblem, setDeleteProblem] = useState('')
  const [notice, setNotice] = useState('')
  const [updated, setUpdated] = useState(false)
  const [viewing, view] = useState<number | null>(null)
  const [baseline, setBaseline] = useState<'previous' | 'first'>('previous')
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const page = useRef(new AbortController())
  const writing = useRef<AbortController | null>(null)
  const consentBox = useRef<HTMLInputElement>(null)
  const form = useRef<HTMLDivElement>(null)
  const result = useRef<HTMLDivElement>(null)
  const formTop = useRef<number | null>(null)

  const load = useCallback(async () => {
    const { signal } = page.current
    try {
      const outcome = await request(id, 'GET', signal)
      if (signal.aborted) return null
      if ('report' in outcome) { setState({ kind: 'ready', report: outcome.report }); return outcome.report }
      if (outcome.status === 403 || outcome.status === 404) { setState({ kind: 'missing' }); return null }
      throw new Error()
    } catch {
      // A reading already on the page is still good. Only an empty page becomes an error.
      if (!signal.aborted) setState(current => current.kind === 'ready' ? current : { kind: 'error' })
      return null
    }
  }, [id])

  useEffect(() => {
    page.current = new AbortController()
    void load()
    return () => { page.current.abort(); writing.current?.abort() }
  }, [load])

  // Findings above the form can change length. Hold the form where the reader left it, then move focus to the outcome.
  useLayoutEffect(() => {
    if (formTop.current === null || !form.current) return
    window.scrollBy(0, form.current.getBoundingClientRect().top - formTop.current)
    formTop.current = null
  })
  useEffect(() => {
    if (!updated) return
    result.current?.focus({ preventScroll: true })
    result.current?.scrollIntoView({ block: 'nearest' })
  }, [updated])

  if (state.kind === 'loading') return <Shell id={id}><Loading /></Shell>
  if (state.kind === 'missing') return <Shell id={id}><div className="card" role="alert">
    <h2>We couldn’t open this Deep Dive</h2>
    <p className="note">It’s private. It opens in the browser that completed the survey, or after signing in to the account that owns the result.</p>
    <p className="dd-next"><Link className="d8g-btn" href="/d8/history">Go to my results</Link></p>
  </div></Shell>
  if (state.kind === 'error') return <Shell id={id}><div className="card" role="alert">
    <h2>Something went wrong</h2>
    <p className="note">We couldn’t load your Deep Dive. Your genome isn’t affected.</p>
    <p className="dd-next"><button className="d8g-btn" type="button" onClick={() => { setState({ kind: 'loading' }); void load() }}>Try again</button></p>
  </div></Shell>

  const { report } = state
  const { history } = report
  const latest = history.at(-1)
  const index = viewing ?? history.length - 1
  const shown = history[index]
  const current = index === history.length - 1
  const full = report.revision >= REVISION_LIMIT
  const replies = latest ? nonblank({ ...latest.replies, ...drafts }) : {}

  /** Replies and card IDs belong to one generation, so neither carries over to another. */
  function adopt(next: Report, before: Report) {
    if (next.generation !== before.generation) { setDrafts({}); setOpen(new Set()); setBaseline('previous') }
    view(null)
    setState({ kind: 'ready', report: next })
  }

  function finish(next: Report, before: Report) {
    if (before.revision && next.generation === before.generation) formTop.current = form.current?.getBoundingClientRect().top ?? null
    else window.scrollTo(0, 0)
    adopt(next, before)
    setDrafts({})
    setConsent(false)
    setUpdated(next.revision > before.revision && next.generation === before.generation)
  }

  async function write(send: Record<string, string>) {
    if (busy) return
    setNotice('')
    setUpdated(false)
    if (!consent) {
      setProblem('Tick the box to agree before we send anything to OpenAI.')
      consentBox.current?.focus()
      return
    }
    if (latest && !report.upgradeAvailable && sameReplies(send, latest.replies)) {
      setProblem('Your replies match this reading. Change one to get an update.')
      return
    }
    setProblem('')
    setBusy('write')
    const control = new AbortController()
    writing.current = control
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; control.abort() }, 135000)
    let status = 0
    try {
      const outcome = await request(id, 'POST', control.signal, { consent: true, revision: report.revision, generation: report.generation, replies: send })
      if (control.signal.aborted) return
      if ('report' in outcome) { finish(outcome.report, report); return }
      status = outcome.status
    } catch {
      if (control.signal.aborted && !timedOut) return
    } finally {
      clearTimeout(timer)
      if (writing.current === control) { writing.current = null; setBusy('') }
    }
    if (status === 403 || status === 404) { setDrafts({}); setState({ kind: 'missing' }); return }
    if (status === 400 || status === 413 || status === 415) { setProblem('That wasn’t accepted. Check your replies and the consent box, then try again. Your text is still here.'); return }
    if (status === 422) { setProblem('There aren’t enough distinct answers in this result to support a reading. Answering more of the survey would change that.'); return }
    if (status === 429) { setProblem('Deep Dive has reached its limit for today. Anything already written is saved. Try again tomorrow.'); return }
    // The request may have succeeded without us hearing back, so look before offering another try.
    const next = await load()
    if (page.current.signal.aborted) return
    if (next && next.revision > report.revision) {
      if (status === 409) {
        adopt(next, report)
        setConsent(false)
        setProblem(next.generation === report.generation
          ? 'This reading changed in another tab. We’ve loaded the latest. Your unsent text is still here, so check it before sending.'
          : 'A new reading was started in another tab. We’ve loaded it. Its questions are different, so your unsent text was cleared.')
      } else finish(next, report)
      return
    }
    // Deleting and starting again can land on the same version count, so the generation decides, not the count.
    if (next && (next.revision < report.revision || next.generation !== report.generation)) {
      adopt(next, report)
      setDrafts({})
      setConsent(false)
      setProblem(next.revision
        ? 'This Deep Dive was deleted and started again in another tab. We’ve loaded the new one and cleared your unsent text, because its questions are different.'
        : 'This Deep Dive was deleted in another tab.')
      return
    }
    setProblem(status === 409
      ? 'A reading is already being written. Give it a couple of minutes, then try again.'
      : 'We couldn’t finish that reading. Nothing you had was lost. You can try again.')
  }

  async function remove() {
    if (busy === 'delete') return
    if (history.length && !window.confirm('Delete every reading and reply? Your survey, genome and matches will stay the same.')) return
    writing.current?.abort()
    writing.current = null
    setBusy('delete')
    setProblem('')
    setDeleteProblem('')
    setNotice('')
    setUpdated(false)
    try {
      const outcome = await request(id, 'DELETE', page.current.signal)
      if ('status' in outcome) {
        if (outcome.status === 403 || outcome.status === 404) { setDrafts({}); setState({ kind: 'missing' }); return }
        throw new Error()
      }
      adopt(outcome.report, report)
      setDrafts({})
      setOpen(new Set())
      setConsent(false)
      setNotice(history.length ? 'Your Deep Dive was deleted.' : 'Stopped. Nothing was saved.')
      window.scrollTo(0, 0)
    } catch {
      if (page.current.signal.aborted) return
      // The forms are absent from some views, so a saved reading reports this beside its delete button.
      const tell = history.length ? setDeleteProblem : setProblem
      tell('We couldn’t confirm the deletion, so your readings may still be stored. Reload the page to check.')
    } finally {
      if (!page.current.signal.aborted) setBusy('')
    }
  }

  const agree = (lead: string) => <label className="dd-consent">
    <input ref={consentBox} type="checkbox" checked={consent} disabled={!!busy} aria-describedby="dd-problem"
      onChange={e => { setConsent(e.target.checked); setProblem('') }} />
    <span>{lead} {disclosure}</span>
  </label>
  const progress = busy === 'write' && <div className="dd-progress" role="status">
    <i aria-hidden="true" />
    <p>{latest ? 'Updating your reading' : 'Writing your Deep Dive'}. This can take up to two minutes. Keep this page open.</p>
  </div>
  const trouble = <p id="dd-problem" className="dd-problem" role="alert">{problem}</p>

  if (!shown) return <Shell id={id}>
    {notice && <p className="dd-notice" role="status">{notice}</p>}
    <div className="dd-start">
      <section className="card">
        <h2>Read what your answers add up to</h2>
        <p className="dd-lede">Your genome shows each belief on its own. Deep Dive has an AI read them together and write about the outlook they suggest, and show the answers behind each finding.</p>
        {report.available ? <form noValidate onSubmit={e => { e.preventDefault(); void write({}) }}>
          {agree('Generate a private interpretation of my results.')}
          <p className="note">Polyaxis keeps every version until you delete it. Nobody you compare with can see it. <Link href="/privacy">How we handle your data</Link></p>
          {trouble}
          <div className="dd-submit">
            <button className="d8g-btn" type="submit" disabled={!!busy}>{busy === 'write' ? 'Writing…' : 'Generate my Deep Dive'}</button>
            {busy === 'write' && <button className="dd-quiet" type="button" onClick={() => void remove()}>Stop and discard</button>}
          </div>
          {progress}
        </form> : <p className="dd-off" role="status">Deep Dive isn’t available right now. Your genome and matches work as usual.</p>}
      </section>
      <section aria-labelledby="dd-inside">
        <h2 id="dd-inside" className="k">What’s inside</h2>
        <ol className="dd-inside">{report.sections.map(s => <li key={s.id}><b>{s.title}</b><span>{preview[s.id]}</span></li>)}</ol>
      </section>
    </div>
  </Shell>

  const { previous, first } = comparisons(history, index)
  const base = baseline === 'first' ? first : previous
  const changed = new Set(changedSince(shown, base, previous))
  const count = (section: string) => section === 'questions' ? shown.questions.length : shown.findings.filter(f => f.section === section).length
  const cards = shown.findings.filter(f => f.section !== 'philosophy')
  const allOpen = cards.length > 0 && cards.every(f => open.has(f.id))
  const toggle = (key: string, on: boolean) => setOpen(now => {
    if (now.has(key) === on) return now
    const next = new Set(now)
    if (on) next.add(key)
    else next.delete(key)
    return next
  })
  const jump = (event: MouseEvent, target: string, finding?: string) => {
    event.preventDefault()
    if (finding) toggle(finding, true)
    requestAnimationFrame(() => {
      const element = document.getElementById(target)
      if (!element) return
      // Gliding past a whole essay is slow and disorienting, so only nearby jumps are animated.
      const near = Math.abs(element.getBoundingClientRect().top) < innerHeight * 1.5
      element.scrollIntoView({ behavior: near && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' })
      ;(element.querySelector<HTMLElement>('[data-focus]') ?? element).focus({ preventScroll: true })
    })
  }
  const toFinding = (f: Finding) => <a href={'#f-' + f.id} onClick={e => jump(e, 'f-' + f.id, f.id)}>{f.title}</a>
  const changes = shown.findings.filter(f => changed.has(f.id))
  const before = (f: Finding) => changed.has(f.id) ? base?.findings.find(x => x.id === f.id) : undefined
  const baseName = base === previous ? 'previous' : 'first'
  const extras = (f: Finding) => {
    const question = shown.questions.find(q => q.findingId === f.id)
    return <>
      <Evidence finding={f} version={shown} />
      {question && current && !report.upgradeAvailable && <p className="dd-ask"><a href={'#q-' + question.id} onClick={e => jump(e, 'q-' + question.id)}>There’s a question about this reading</a></p>}
    </>
  }

  return <Shell id={id} aside={history.length > 1 && <label className="dd-version">
    <span>Version</span>
    <select value={index} onChange={e => { const n = Number(e.target.value); view(n === history.length - 1 ? null : n); setBaseline('previous'); if (history[n].generation !== shown.generation) setOpen(new Set()) }}>
      {history.map((v, i) => <option key={i} value={i}>{i + 1} · {day(v.createdAt)}{i === history.length - 1 ? ' · latest' : v.generation !== latest?.generation ? ' · earlier analysis' : ''}</option>).reverse()}
    </select>
  </label>}>
    <p className="dd-made"><b>AI-generated interpretation</b> Written {day(shown.createdAt)} from your survey answers. It can misread you, and it doesn’t change your genome or matches.</p>
    {notice && <p className="dd-notice" role="status">{notice}</p>}
    {!current && <p className="dd-notice" role="status">You’re reading an earlier version. <button type="button" className="lnk" onClick={() => view(null)}>Go to the latest</button></p>}
    {current && report.upgradeAvailable && report.available && !full && <p className="dd-notice">Deep Dive has improved since this was written. <a href="#questions" onClick={e => jump(e, 'questions')}>Get a fresh reading</a></p>}
    {base && <div className="dd-notice">
      <p>{changes.length
        ? <>{changes.length === 1 ? 'One finding' : changes.length + ' findings'} changed since the {baseName} version: {changes.map((f, i) => <span key={f.id}>{i > 0 && ', '}{toFinding(f)}</span>)}.</>
        : <>Nothing differs from the {baseName} version.</>}</p>
      {first !== previous && <label className="dd-base">Compare with
        <select value={baseline} onChange={e => setBaseline(e.target.value as typeof baseline)}>
          <option value="previous">the previous version</option>
          <option value="first">the first version</option>
        </select>
      </label>}
    </div>}

    <div className="dd-layout">
      <Contents key={shown.generation} sections={report.sections} count={count} jump={jump} />
      <div className="dd-main">
        {report.sections.map(section => {
          const findings = shown.findings.filter(f => f.section === section.id)
          if (section.id === 'philosophy') return <section key={section.id} id={section.id} className="dd-essay" aria-labelledby="h-philosophy" tabIndex={-1}>
            <p className="k" id="h-philosophy">{section.title}</p>
            {findings.length ? findings.map(f => <Essay key={f.id} finding={f} before={before(f)} baseName={baseName}>{extras(f)}</Essay>)
              : <p className="note">Your answers didn’t support a single overall reading.</p>}
          </section>
          if (section.id === 'questions') return <section key={section.id} id={section.id} aria-labelledby="h-questions" tabIndex={-1}>
            <h2 id="h-questions">{section.title}</h2>
            <p className="note">{about.questions}</p>
            <div ref={form} className="card dd-form">
              {!current ? <PastReplies version={shown} link={toFinding} />
                : report.upgradeAvailable ? <>
                  <PastReplies version={shown} link={toFinding} />
                  {report.available && !full && <form className="dd-send" noValidate onSubmit={e => { e.preventDefault(); void write({}) }}>
                    <h3>Get a fresh reading</h3>
                    <p className="note">This starts over from your survey answers with new questions. Your earlier versions stay here. Your old replies aren’t reused.</p>
                    {agree('Generate a fresh interpretation of my results.')}
                    {trouble}
                    <div className="dd-submit"><button className="d8g-btn" type="submit" disabled={!!busy}>{busy === 'write' ? 'Writing…' : 'Write a fresh reading'}</button></div>
                    {progress}
                  </form>}
                </>
                : !shown.questions.length ? <p>Nothing in this reading needed a follow-up.</p>
                : full || !report.available ? <>
                  <p className="dd-off">{full ? `You’ve used all ${REVISION_LIMIT} versions. You can still read them or delete your Deep Dive.` : 'Updates aren’t available right now. Your saved readings are still here.'}</p>
                  <PastReplies version={shown} link={toFinding} />
                </>
                : <form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); void write(replies) }}>
                  {shown.questions.map(q => <Question key={q.id} question={q} value={drafts[q.id] ?? shown.replies[q.id] ?? ''} saved={shown.replies[q.id]} locked={!!busy}
                    finding={shown.findings.find(f => f.id === q.findingId)} link={toFinding}
                    onChange={text => { setDrafts(now => ({ ...now, [q.id]: text })); setProblem(''); setUpdated(false) }} />)}
                  <div className="dd-send">
                    <p className="note">Leave out names and identifying details. Your replies only change Deep Dive.</p>
                    {agree('Update my private interpretation.')}
                    {trouble}
                    <div className="dd-submit"><button className="d8g-btn" type="submit" disabled={!!busy}>{busy === 'write' ? 'Updating…' : 'Update my reading'}</button></div>
                    {progress}
                    {updated && <div ref={result} className="dd-notice" role="status" tabIndex={-1}>
                      <p>Your reading is updated. Changed: {changes.map((f, i) => <span key={f.id}>{i > 0 && ', '}{toFinding(f)}</span>)}.</p>
                    </div>}
                  </div>
                </form>}
            </div>
          </section>
          return <section key={section.id} id={section.id} aria-labelledby={'h-' + section.id} tabIndex={-1}>
            <div className="dd-head">
              <h2 id={'h-' + section.id}>{section.title}</h2>
              {cards[0] && section.id === cards[0].section && <button type="button" className="lnk" onClick={() => setOpen(new Set(allOpen ? [] : cards.map(f => f.id)))}>{allOpen ? 'Close all findings' : 'Open all findings'}</button>}
            </div>
            {findings.length ? <>
              <p className="note">{about[section.id]}</p>
              <div className="card dd-cards">{findings.map(f => <Card key={f.id} finding={f} version={shown} open={open.has(f.id)} onToggle={on => toggle(f.id, on)} before={before(f)} baseName={baseName}>{extras(f)}</Card>)}</div>
            </> : <p className="note">Your answers didn’t give enough evidence for a finding here.</p>}
          </section>
        })}
        <section className="dd-data" aria-labelledby="h-data">
          <h2 id="h-data">Your data</h2>
          <p className="note">Polyaxis keeps every version until you delete it. Links to your results and comparison codes never include any of it. Deleting a reply from the form takes it out of the next version, but older versions keep it. <Link href="/privacy">How we handle your data</Link></p>
          <button type="button" className="dd-delete" disabled={busy === 'delete'} onClick={() => void remove()}>{busy === 'delete' ? 'Deleting…' : 'Delete Deep Dive'}</button>
          <p className="dd-problem" role="alert">{deleteProblem}</p>
        </section>
      </div>
    </div>
  </Shell>
}

function Contents({ sections, count, jump }: { sections: Report['sections']; count: (id: string) => number; jump: (e: MouseEvent, target: string) => void }) {
  const [here, setHere] = useState(sections[0]?.id)
  const [expanded, expand] = useState(false)
  useEffect(() => {
    const seen = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) setHere(entry.target.id)
    }, { rootMargin: '-20% 0px -75% 0px' })
    for (const { id } of sections) {
      const element = document.getElementById(id)
      if (element) seen.observe(element)
    }
    return () => seen.disconnect()
  }, [sections])
  return <nav className="dd-index" aria-label="Deep Dive sections">
    <button type="button" aria-expanded={expanded} aria-controls="dd-sections" onClick={() => expand(v => !v)}>
      <span><small>{sections.findIndex(s => s.id === here) + 1} of {sections.length}</small>{sections.find(s => s.id === here)?.title}</span>
    </button>
    <ol id="dd-sections" data-open={expanded}>{sections.map(({ id, title }) => <li key={id}>
      <a href={'#' + id} aria-current={here === id ? 'true' : undefined} onClick={e => { expand(false); jump(e, id) }}>
        <span>{title}</span>{id !== 'philosophy' && <small>{count(id)}</small>}
      </a>
    </li>)}</ol>
  </nav>
}

type FindingProps = { finding: Finding; before?: Finding; baseName: string; children: ReactNode }

function Essay({ finding, before, baseName, children }: FindingProps) {
  const [comparing, compare] = useState(false)
  const old = before && paragraphs(before.reading)
  return <article id={'f-' + finding.id}>
    <h2 tabIndex={-1} data-focus>{finding.title}</h2>
    {before && <Compare on={comparing} set={compare} baseName={baseName} />}
    <div className="dd-prose">{paragraphs(finding.reading).map((text, i) => <p key={i} className={comparing && old && !old.includes(text) ? 'dd-new' : undefined}>{text}</p>)}</div>
    {before && comparing && <Before finding={before} baseName={baseName} />}
    {children}
  </article>
}

function Card({ finding, version, open, onToggle, before, baseName, children }: FindingProps & { version: Dive; open: boolean; onToggle: (on: boolean) => void }) {
  const [comparing, compare] = useState(false)
  const profiles = finding.section === 'relationships'
    ? evidence(version, [...finding.support, ...finding.counter]).profile.map(profileGrade).filter(p => p !== null) : []
  return <details id={'f-' + finding.id} className="dd-card" open={open} onToggle={e => { if (e.target === e.currentTarget) onToggle(e.currentTarget.open) }}>
    <summary data-focus>
      <h3>{finding.title}{before && <span className="chip f">Updated</span>}</h3>
      {!open && <p>{finding.reading}</p>}
    </summary>
    {profiles.length > 0 && <p className="dd-grades">{profiles.map(p => <span key={p.name}><b>{p.name}</b> {p.grade}</span>)}</p>}
    {before && <Compare on={comparing} set={compare} baseName={baseName} />}
    <div className={before && comparing ? 'dd-pair' : undefined}>
      <div className="dd-text">{before && comparing && <h4 className="k">This version</h4>}{paragraphs(finding.reading).map((text, i) => <p key={i}>{text}</p>)}</div>
      {before && comparing && <Before finding={before} baseName={baseName} />}
    </div>
    {children}
  </details>
}

const Compare = ({ on, set, baseName }: { on: boolean; set: (on: boolean) => void; baseName: string }) =>
  <p className="dd-compare"><button type="button" className="lnk" aria-pressed={on} onClick={() => set(!on)}>{on ? 'Hide' : 'Compare with'} {baseName}</button></p>

const Before = ({ finding, baseName }: { finding: Finding; baseName: string }) => <div className="dd-before dd-text">
  <h4 className="k">{baseName === 'first' ? 'First version' : 'Previous version'}</h4>
  <p><b>{finding.title}</b></p>
  {paragraphs(finding.reading).map((text, i) => <p key={i}>{text}</p>)}
</div>

function Evidence({ finding, version }: { finding: Finding; version: Dive }) {
  return <details className="dd-why">
    <summary>Why this reading?</summary>
    <Sources title="Supports this reading" ids={finding.support} version={version} />
    <Sources title="Qualifies this reading" ids={finding.counter} version={version} />
  </details>
}

function Sources({ title, ids, version }: { title: string; ids: string[]; version: Dive }) {
  const { answer, profile, reply } = evidence(version, ids)
  if (!answer.length && !profile.length && !reply.length) return null
  return <div className="dd-sources">
    <h4>{title}</h4>
    {answer.length > 0 && <><p className="k">Your survey answers</p><ul>{answer.map(s => {
      const { question, answer: chosen } = splitAnswer(s.text)
      return <li key={s.id}>{question}{chosen && <b>{chosen}</b>}</li>
    })}</ul></>}
    {profile.length > 0 && <><p className="k">Profile matches</p><ul>{profile.map(s => {
      const grade = profileGrade(s)
      return <li key={s.id}>{grade ? <>{grade.name}<b>{grade.grade}{grade.against && ', with some answers against it'}</b></> : s.text}</li>
    })}</ul></>}
    {reply.length > 0 && <><p className="k">Context you added later</p><ul>{reply.map(s => {
      const question = version.questions.find(q => q.id === s.topic)
      const text = version.replies[s.topic]
      return <li key={s.id}>{question && text ? <>{question.text}<b>{text}</b></> : s.text}</li>
    })}</ul></>}
  </div>
}

type Linked = { link: (f: Finding) => ReactNode }

function Question({ question, value, saved, locked, finding, link, onChange }: Linked & { question: Prompt; value: string; saved?: string; locked: boolean; finding?: Finding; onChange: (text: string) => void }) {
  const field = 'a-' + question.id
  return <div className="dd-question" id={'q-' + question.id}>
    <p id={field + '-why'}>{question.why}</p>
    <label htmlFor={field}>{question.text}</label>
    <textarea id={field} data-focus rows={3} maxLength={REPLY_LIMIT} value={value} readOnly={locked} autoComplete="off"
      aria-describedby={field + '-why ' + field + '-count'} onChange={e => onChange(e.target.value)} />
    <div className="dd-meta">
      {finding && <span>Updates {link(finding)}</span>}
      <span id={field + '-count'}>{value.length} of {REPLY_LIMIT} characters</span>
    </div>
    {saved && !value.trim() && <p className="note">With no reply, this finding goes back to its first reading.</p>}
  </div>
}

function PastReplies({ version, link }: Linked & { version: Dive }) {
  if (!version.questions.length) return <p>Nothing in this reading needed a follow-up.</p>
  return <>{version.questions.map(q => {
    const finding = version.findings.find(f => f.id === q.findingId)
    return <div className="dd-question" key={q.id}>
      <p>{q.why}</p>
      <h3>{q.text}</h3>
      {version.replies[q.id] ? <blockquote><span className="k">Your reply</span>{version.replies[q.id]}</blockquote> : <p className="note">You didn’t reply to this one.</p>}
      {finding && <div className="dd-meta"><span>About {link(finding)}</span></div>}
    </div>
  })}</>
}
