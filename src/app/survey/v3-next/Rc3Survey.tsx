'use client'
import { useEffect, useMemo, useState } from 'react'
import {
  RC3_REVISION,
  RC3_PRIORITY_WORDING,
  RC3_PRIORITY,
  rc3Order,
  rc3PrioritySchedule,
  type OrdinaryAnswer,
  type PriorityAnswer,
  type OrdinaryResponses,
} from '@/lib/v3/rc3-profile'
import type { Bank } from '@/lib/v3/bank'
import Rc3Results from '@/components/results/Rc3Results'
import Link from 'next/link'

type Draft = {
  bankEdition?: number
  revision: string
  priorityWording: string
  seed: string
  index: number
  ordinary: OrdinaryResponses
  priority: Record<string, PriorityAnswer | undefined>
}
const storage = 'polyaxis-' + RC3_REVISION + '-' + RC3_PRIORITY_WORDING + '-live'
const ordinaryOptions: [OrdinaryAnswer, string][] = [
  [2, 'Strongly agree'],
  [1, 'Agree'],
  [0, 'Neutral / balanced'],
  [-1, 'Disagree'],
  [-2, 'Strongly disagree'],
  [null, 'Not sure'],
  ['skip', 'Skip'],
]
const priorityOptions: [PriorityAnswer, string][] = [
  [2, 'Strongly prefer A'],
  [1, 'Prefer A'],
  [0, 'Equal priority'],
  [-1, 'Prefer B'],
  [-2, 'Strongly prefer B'],
  ['onlyA', 'Only A matters'],
  ['onlyB', 'Only B matters'],
  ['reject', 'Neither option works'],
  [null, 'Not sure'],
  ['skip', 'Skip'],
]
function newDraft(bank: Bank): Draft {
  return {
    bankEdition: bank.edition,
    revision: RC3_REVISION,
    priorityWording: RC3_PRIORITY_WORDING,
    seed: crypto.randomUUID(),
    index: 0,
    ordinary: {},
    priority: {},
  }
}
function validDraft(d: Draft, bank: Bank) {
  if (
    (d.bankEdition ?? 1) !== bank.edition ||
    d.revision !== RC3_REVISION ||
    d.priorityWording !== RC3_PRIORITY_WORDING ||
    typeof d.seed !== 'string' ||
    !Number.isInteger(d.index) ||
    d.index < 0 ||
    d.index > bank.items.length + RC3_PRIORITY ||
    !d.ordinary ||
    !d.priority
  )
    return false
  const ordinary = rc3Order(d.seed, bank),
    priority = rc3PrioritySchedule(d.seed, bank),
    ordinaryAllowed = new Set(ordinaryOptions.map((x) => x[0])),
    priorityAllowed = new Set(priorityOptions.map((x) => x[0]))
  return (
    Object.entries(d.ordinary).every(
      ([k, v]) => ordinary.some((q) => q.slot === +k) && ordinaryAllowed.has(v as OrdinaryAnswer),
    ) &&
    Object.entries(d.priority).every(
      ([k, v]) => priority.some((p) => p.id === k) && priorityAllowed.has(v as PriorityAnswer),
    )
  )
}
export default function Rc3Survey({ preview }: { preview?: Bank }) {
  const [bank, setBank] = useState<Bank | null>(preview ?? null)
  const [loadError, setLoadError] = useState(false)
  const count = bank?.items.length ?? 0,
    total = count + RC3_PRIORITY
  const [sending, busy] = useState(false),
    [failed, fail] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null),
    [report, setReport] = useState(false),
    [saveError, setSaveError] = useState(false)
  useEffect(() => {
    if (preview) {
      setDraft(newDraft(preview))
      return
    }
    let cancelled = false
    async function start() {
      let existing: Draft | null = null
      try {
        const raw = localStorage.getItem(storage)
        if (raw) existing = JSON.parse(raw)
      } catch {
        setSaveError(true)
      }
      const resume =
        existing &&
        (Object.keys(existing.ordinary ?? {}).length || Object.keys(existing.priority ?? {}).length)
      const response = await fetch(
        '/api/survey/bank' + (resume ? '?edition=' + (existing?.bankEdition ?? 1) : ''),
        { cache: 'no-store' },
      )
      if (!response.ok) throw Error()
      const loaded: Bank = await response.json()
      if (cancelled) return
      if (existing && resume && !validDraft(existing, loaded)) throw Error()
      setBank(loaded)
      setDraft(existing && resume ? existing : newDraft(loaded))
    }
    start().catch(() => {
      if (!cancelled) setLoadError(true)
    })
    return () => {
      cancelled = true
    }
  }, [preview])
  useEffect(() => {
    if (draft && !preview)
      try {
        localStorage.setItem(storage, JSON.stringify(draft))
      } catch {
        setSaveError(true)
      }
  }, [draft, preview])
  const seed = draft?.seed
  const rows = useMemo(() => (seed && bank ? rc3Order(seed, bank) : []), [seed, bank]),
    prompts = useMemo(() => (seed && bank ? rc3PrioritySchedule(seed, bank) : []), [seed, bank])
  if (loadError)
    return (
      <main className="paper min-h-screen p-8">
        Could not load the survey. Your saved progress was left in place.{' '}
        <button className="underline" onClick={() => location.reload()}>
          Retry
        </button>
      </main>
    )
  if (!draft || !bank) return <main className="p-8">Preparing assessment…</main>
  const d = draft,
    i = d.index,
    q = rows[i],
    p = prompts[i - count],
    recorded = Object.keys(d.ordinary).length + Object.keys(d.priority).length,
    complete = recorded === total,
    prior = q ? d.ordinary[q.slot] : p ? d.priority[p.id] : undefined
  async function submit() {
    if (preview || sending || !complete) return
    busy(true)
    fail(false)
    try {
      const res = await fetch('/api/v3/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(d),
      })
      if (!res.ok) throw Error()
      const { id } = await res.json()
      try {
        localStorage.removeItem(storage)
      } catch {}
      location.assign('/reports/' + id)
    } catch {
      fail(true)
      busy(false)
    }
  }
  const jump = (index: number) => {
    setDraft({ ...d, index })
    setReport(false)
  }
  const choose = (value: PriorityAnswer) => {
    if (q) setDraft({ ...d, index: i + 1, ordinary: { ...d.ordinary, [q.slot]: value as OrdinaryAnswer } })
    else if (p) setDraft({ ...d, index: i + 1, priority: { ...d.priority, [p.id]: value } })
  }
  return (
    <main
      className={
        report ? 'paper results-paper min-h-screen px-4 py-8' : 'paper evaluation min-h-screen px-4 py-8'
      }
    >
      <div className={'mx-auto space-y-5 ' + (report ? 'max-w-6xl' : 'max-w-2xl')}>
        {!report && (
          <header className="space-y-2 text-slate-900">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">Polyaxis</span>
              <span>
                {Math.min(i + 1, total)} / {total}
              </span>
            </div>
            <progress
              aria-label="Recorded responses"
              className="w-full accent-teal-700"
              max={total}
              value={recorded}
            />
            <p className="text-xs text-slate-600">
              {recorded} recorded ·{' '}
              {preview ? 'Preview only' : saveError ? 'Local saving unavailable' : 'Saved on this device'} ·
              private until submitted
            </p>
          </header>
        )}
        {report ? (
          <>
            <Rc3Results bank={bank} answers={d.ordinary} priority={d.priority} seed={d.seed} />
            <button className="text-sm underline" onClick={() => jump(total)}>
              Return to survey review
            </button>
          </>
        ) : (
          <section className="rounded-2xl bg-white p-5 sm:p-8 space-y-5 shadow-sm">
            {preview && (
              <label className="block text-sm">
                Jump to a scheduled question
                <select
                  className="block w-full rounded-lg border p-2"
                  value={i}
                  onChange={(e) => jump(Number(e.target.value))}
                >
                  {rows.map((r, j) => (
                    <option key={r.slot} value={j}>
                      #{r.slot} · {r.question.slice(0, 75)}
                    </option>
                  ))}
                  {prompts.map((r, j) => (
                    <option key={r.id} value={count + j}>
                      {r.id} · {r.topic}
                    </option>
                  ))}
                  <option value={total}>Review</option>
                </select>
              </label>
            )}
            {q ? (
              <>
                <p className="text-sm text-slate-600">Your positions</p>
                <h1 className="text-xl font-semibold leading-relaxed">{q.question}</h1>
                {q.premise && <p className="rounded-xl bg-slate-100 p-4 text-sm">{q.premise}</p>}
              </>
            ) : p ? (
              <>
                <p className="text-sm text-slate-600">
                  {p.kind === 'agenda' ? 'Agenda priority' : 'Direct trade-off'}
                </p>
                <h1 className="text-xl font-semibold">{p.topic}</h1>
                <p>{p.stem}</p>
                <div className="grid gap-2">
                  <p className="rounded-lg bg-slate-100 p-3">
                    <b>A.</b> {p.left}
                  </p>
                  <p className="rounded-lg bg-slate-100 p-3">
                    <b>B.</b> {p.right}
                  </p>
                </div>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-semibold">Review your responses</h1>
                <p>{count} position questions · 24 agenda choices · 24 direct trade-offs</p>
                {!preview && (
                  <>
                    <button
                      disabled={!complete || sending}
                      onClick={submit}
                      className="rounded-xl bg-teal-800 px-5 py-3 text-white disabled:opacity-40"
                    >
                      {sending ? 'Saving…' : 'Save and view results'}
                    </button>
                    <p className="mt-3 text-sm text-slate-600">
                      Submitting saves your answers and results to your account or, if signed out, to a
                      private record accessible with this browser’s cookie. Clearing cookies removes guest
                      access.
                    </p>
                  </>
                )}
                <button
                  className="text-sm underline"
                  disabled={!complete || sending}
                  onClick={() => setReport(true)}
                >
                  View without submitting
                </button>
                {failed && (
                  <p role="alert">
                    Could not save. Your answers are still here. Retry or view without submitting.
                  </p>
                )}
                {!complete && (
                  <p className="text-sm">
                    Complete all prompts, including any deliberate skips, before viewing results.
                  </p>
                )}
              </>
            )}
            {(q || p) && (
              <div className="grid gap-2">
                {(q ? ordinaryOptions : priorityOptions).map(([v, label]) => (
                  <button
                    key={label}
                    aria-pressed={prior === v}
                    onClick={() => choose(v)}
                    className={
                      'rounded-xl border px-4 py-3 text-left hover:bg-teal-50 ' +
                      (prior === v ? 'border-teal-700 bg-teal-50' : 'border-slate-200')
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
        {!report && !sending && (
          <>
            <nav className="flex justify-between">
              <button
                disabled={i === 0}
                onClick={() => jump(i - 1)}
                className="rounded-lg border bg-white px-4 py-2 disabled:opacity-40"
              >
                Back
              </button>
              {prior !== undefined && i < total && (
                <button onClick={() => jump(i + 1)} className="rounded-lg border bg-white px-4 py-2">
                  Next
                </button>
              )}
              <button
                onClick={() => jump(total)}
                disabled={!complete}
                className="rounded-lg border bg-white px-4 py-2 disabled:opacity-40"
              >
                Review
              </button>
            </nav>
            <Link className="block text-sm underline" href="/reports">
              My results
            </Link>
            <details>
              <summary className="cursor-pointer text-sm">Revisit a response</summary>
              <div className="mt-3 grid grid-cols-8 gap-1 sm:grid-cols-12">
                {[...rows.map((q) => d.ordinary[q.slot]), ...prompts.map((p) => d.priority[p.id])].map(
                  (v, j) => (
                    <button
                      key={j}
                      disabled={!preview && v === undefined && j !== i}
                      onClick={() => jump(j)}
                      className={
                        'rounded p-1.5 text-xs ' +
                        (j === i
                          ? 'bg-slate-900 text-white'
                          : v === undefined
                            ? 'bg-slate-200 text-slate-500'
                            : 'bg-white')
                      }
                    >
                      {j + 1}
                    </button>
                  ),
                )}
              </div>
            </details>
          </>
        )}
      </div>
    </main>
  )
}
