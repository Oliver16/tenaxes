'use client'
import { useState } from 'react'
import { rc3Bank, RC3_PRIORITY } from '@/lib/v3/rc3-profile'
import stems from '@/lib/v3/rc3-agenda-stems.json'
import options from '@/lib/v3/rc3-agenda-options.json'
import styles from './dashboard.module.css'

const ordinary = rc3Bank.items.map((q) => {
  const scope = rc3Bank.scopes.find((s) => s.id === q.claimId)!
  const root = rc3Bank.roots.find((r) => r.scopes.includes(q.claimId))
  return {
    id: String(q.slot),
    kind: q.itemType,
    topic: root?.name ?? scope.positive,
    text: q.question,
    detail: [
      q.premise,
      scope.negative + ' ↔ ' + scope.positive,
      'Key ' + (q.key === 1 ? '+1' : '−1') + ' · ' + q.displayFamily,
    ].filter(Boolean),
  }
})
const priorities = rc3Bank.scenarios.flatMap((s) =>
  ['agenda', 'direct'].map((kind) => {
    const p =
      kind === 'agenda'
        ? { ...s.agenda, ...options[s.id as keyof typeof options], stem: stems[s.id as keyof typeof stems] }
        : s.direct
    return { id: s.id, kind, topic: p.topic, text: p.stem, detail: [p.left, p.right] }
  }),
)
const prompts = [...ordinary, ...priorities]
export function CurrentQuestions() {
  const [kind, choose] = useState('all'),
    [term, search] = useState(''),
    [topic, filter] = useState(''),
    [limit, show] = useState(30)
  const pool = prompts.filter((q) => kind === 'all' || q.kind === kind)
  const matched = pool.filter(
    (q) =>
      (!topic || topic === q.topic) &&
      [q.text, q.topic, ...q.detail, '#' + q.id].join(' ').toLowerCase().includes(term.trim().toLowerCase()),
  )
  return (
    <>
      <div className={styles.stats}>
        {['conceptual', 'applied', 'agenda', 'direct'].map((k) => (
          <button
            key={k}
            aria-pressed={kind === k}
            onClick={() => {
              choose(kind === k ? 'all' : k)
              filter('')
              show(30)
            }}
          >
            <span className="capitalize">{k}</span>
            <strong>{prompts.filter((q) => q.kind === k).length}</strong>
            <small>{['direct', 'agenda'].includes(k) ? 'Priority pool' : 'Ordinary questions'}</small>
          </button>
        ))}
      </div>
      <section className={styles.card}>
        <h2>Survey library</h2>
        <p>
          Each survey presents {ordinary.length} ordinary questions and {RC3_PRIORITY} priority prompts from a
          pool of {priorities.length}. Open a question to inspect its wording and scoring direction or choice
          options. This view is read-only.
        </p>
        <div className={styles.controls} onChange={() => show(30)}>
          <input
            className="flex-1 min-w-0"
            type="search"
            aria-label="Search survey"
            placeholder="Search wording, topic or #ID"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Topic"
            className="sm:max-w-xs"
            value={topic}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All topics</option>
            {Array.from(new Set(pool.map((q) => q.topic)))
              .sort()
              .map((t) => (
                <option key={t}>{t}</option>
              ))}
          </select>
          <button
            onClick={() => {
              choose('all')
              filter('')
              search('')
              show(30)
            }}
          >
            Reset
          </button>
        </div>
        <p>{matched.length} matching prompts</p>
        {matched.slice(0, limit).map((q) => (
          <details className={styles.catalog} key={q.kind + q.id}>
            <summary>
              <small>
                #{q.id} · {q.kind} · {q.topic}
              </small>
              {q.text}
            </summary>
            {q.detail.map((t, i) => (
              <p key={i}>{t}</p>
            ))}
          </details>
        ))}
        {limit < matched.length && (
          <button className={styles.link} onClick={() => show(limit + 50)}>
            Show more ({matched.length - limit} remaining)
          </button>
        )}
      </section>
    </>
  )
}
