'use client'
import { useState } from 'react'
import { contextName, normalizeName, impact, proposal, reviewCases } from '@/lib/v3/context-audit'
import type { Position } from '@/lib/v3/bank'
import { RC3_GATE } from '@/lib/v3/rc3-profile'
import css from './contexts.module.css'

function Coverage({ rows }: { rows: ReturnType<typeof impact> }) {
  return (
    <div className={css.effects} aria-live="polite">
      {rows.map(({ name, kind, withheld, before, after, baseline }) => {
        const blocked = (baseline.covered && !after.covered) || !after.active
        const status = blocked
          ? 'Blocks publication'
          : withheld
            ? 'Withheld by design'
            : after.covered
              ? 'Meets context minimum'
              : 'Descriptive only'
        return (
          <div key={kind + name}>
            <div className={css.line}>
              <strong>
                {kind} · {name}
              </strong>
              <span className={blocked ? css.warning : after.eligible ? css.good : css.dim}>{status}</span>
            </div>
            <div className={css.numbers}>
              {(['positive', 'negative', 'total'] as const).map((key, i) => (
                <span key={key}>
                  {['+1 key', '−1 key', 'Distinct'][i]}{' '}
                  <b>
                    {before[key] !== after[key] && <>{before[key]} → </>}
                    {after[key]}
                  </b>
                </span>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
function Question({ q }: { q: Position }) {
  return (
    <div className={css.item}>
      <b>
        #{q.slot} · {q.key === 1 ? '+1' : '−1'}
        {!q.enabled ? ' · Disabled' : ''}
      </b>{' '}
      {q.question}
      {q.premise && (
        <details>
          <summary>Premise</summary>
          <p>{q.premise}</p>
        </details>
      )}
    </div>
  )
}
export function ContextEditor({
  items,
  q,
  set,
}: {
  items: Position[]
  q: Position
  set: (p: Position) => void
}) {
  const [term, search] = useState('')
  const [creating, create] = useState(!q.contextFamily)
  const [expanded, expand] = useState(!q.contextFamily)
  const original = items.find((i) => i.slot === q.slot)
  const others = items.filter((i) => i.slot !== q.slot)
  const peers = others.filter((i) => i.contextFamily === q.contextFamily)
  const related = others.filter((i) => i.claimId === q.claimId && i.contextFamily !== q.contextFamily)
  const rows = impact(
    items,
    [...others, { ...q, contextFamily: q.contextFamily.trim() }],
    [q.claimId, original?.claimId ?? q.claimId],
  )
  const groupIds = Array.from(new Set(items.map((i) => i.contextFamily)))
  const similar = new Set(items.filter((i) => i.claimId === q.claimId).map((i) => i.contextFamily))
  const hit = new Set(
    items
      .filter((i) =>
        normalizeName(
          [contextName(i.contextFamily), '#' + i.slot, i.question, i.premise].join(' '),
        ).includes(normalizeName(term)),
      )
      .map((i) => i.contextFamily),
  )
  const options = groupIds
    .filter((i) => hit.has(i) || i === q.contextFamily)
    .sort((a, b) => contextName(a).localeCompare(contextName(b)))
  const select = (contextFamily: string) => {
    set({ ...q, contextFamily })
    create(false)
    search('')
  }
  const repeated =
    creating && groupIds.find((i) => normalizeName(contextName(i)) === normalizeName(q.contextFamily))
  const audit = reviewCases.find((c) => c.groups.some((g) => g.slots.includes(q.slot)))
  const suggestion = audit && proposal(items, audit)
  const showReview = audit && suggestion && !suggestion.edited && !suggestion.applied
  return (
    <div className={css.box}>
      <button
        className={css.heading}
        type="button"
        aria-expanded={expanded}
        onClick={() => expand(!expanded)}
      >
        <span>
          Context group{' '}
          <small>
            {peers.length
              ? peers.length + ' other question' + (peers.length === 1 ? '' : 's')
              : 'Only this question'}
          </small>
          <strong>{contextName(q.contextFamily) || 'Choose a situation'}</strong>
        </span>
        <b>{expanded ? '−' : '+'}</b>
      </button>
      {showReview && <div className={css.alert}>Review suggested · {audit.title}</div>}
      {expanded && (
        <>
          <p>
            Group versions of the same decision together, even when the wording is reversed. A shared
            subject alone is insufficient.
          </p>
          {showReview && <p>{audit.reason} See the bank audit to review the full set.</p>}
          <div className={css.actions}>
            <button
              type="button"
              aria-pressed={!creating}
              onClick={() => {
                if (creating) select(original?.contextFamily || related[0]?.contextFamily || groupIds[0])
              }}
            >
              Existing group
            </button>
            <button
              type="button"
              aria-pressed={creating}
              onClick={() => {
                if (!creating) {
                  create(true)
                  set({ ...q, contextFamily: '' })
                }
              }}
            >
              New group
            </button>
          </div>
          {creating ? (
            <>
              <label>
                Situation name
                <input
                  required
                  maxLength={100}
                  value={q.contextFamily}
                  placeholder="e.g. School funding across regions"
                  onChange={(e) => set({ ...q, contextFamily: e.target.value })}
                />
              </label>
              {repeated && (
                <button className={css.use} type="button" onClick={() => select(repeated)}>
                  Use existing group · {contextName(repeated)}
                </button>
              )}
            </>
          ) : (
            <>
              <input
                type="search"
                aria-label="Search context groups"
                placeholder="Find by situation, wording or #ID"
                value={term}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label="Context group"
                value={q.contextFamily}
                onChange={(e) => select(e.target.value)}
              >
                {[true, false].map((same) => (
                  <optgroup key={String(same)} label={same ? 'This topic' : 'Other topics'}>
                    {options
                      .filter((id) => similar.has(id) === same)
                      .map((id) => (
                        <option value={id} key={id}>
                          {contextName(id)}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              {term && (
                <>
                  <p>{hit.size} matching groups. Choose one to move this question.</p>
                  {options
                    .filter((id) => hit.has(id))
                    .slice(0, 5)
                    .map((id) => (
                      <button
                        key={id}
                        type="button"
                        className={css.use}
                        style={{ display: 'block' }}
                        onClick={() => select(id)}
                      >
                        {q.contextFamily === id ? 'Current' : 'Join'} &middot; {contextName(id)}
                      </button>
                    ))}
                </>
              )}
            </>
          )}
          {peers.length > 0 && (
            <>
              <h4>Same situation</h4>
              {peers.map((i) => (
                <Question key={i.slot} q={i} />
              ))}
            </>
          )}
          {related.length > 0 && (
            <details>
              <summary>Other questions in this topic ({related.length})</summary>
              {related.map((i) => (
                <div key={i.slot}>
                  <Question q={i} />
                  <button className={css.use} type="button" onClick={() => select(i.contextFamily)}>
                    Join · {contextName(i.contextFamily)}
                  </button>
                </div>
              ))}
            </details>
          )}
          <h4>Corroboration</h4>
          <p>
            Requires {RC3_GATE.contextsPerKey} situations per wording direction. A shared group counts once
            per key. Counts assume all enabled questions receive numeric answers.
          </p>
        </>
      )}
      {(expanded ||
        original?.contextFamily !== q.contextFamily ||
        rows.some((r) => r.before.covered !== r.after.covered)) &&
        q.contextFamily.trim() && <Coverage rows={rows} />}
    </div>
  )
}

export function ContextAudit({
  items,
  busy,
  apply,
  edit,
}: {
  items: Position[]
  busy: boolean
  apply: (items: Position[]) => void
  edit: (q: Position) => void
}) {
  const [open, toggle] = useState(false)
  const active = items.filter((i) => i.enabled)
  const groups = new Map<string, number>()
  for (const i of active) groups.set(i.contextFamily, (groups.get(i.contextFamily) ?? 0) + 1)
  const singles = Array.from(groups.values()).filter((n) => n === 1).length
  const reviews = reviewCases
    .map((c) => ({ ...c, ...proposal(items, c) }))
    .sort((a, b) => Number(b.blocked) - Number(a.blocked))
  const remaining = reviews.filter((r) => !r.applied && !r.edited)
  return (
    <section className={css.audit}>
      <button type="button" aria-expanded={open} className={css.heading} onClick={() => toggle(!open)}>
        <span>
          <strong>Context audit</strong>
          {groups.size} groups · {singles} single-question · {groups.size - singles} shared
        </span>
        <b>{open ? 'Close' : remaining.length + ' to review'}</b>
      </button>
      {open && (
        <>
          <p>
            Editorial review of the original bank. Each suggestion compares the decision and the premise.
            Changed cases need a fresh review. Applying a suggestion updates the shared draft only.
          </p>
          {reviews.map((r) => (
            <details key={r.title}>
              <summary>
                {r.title}{' '}
                <span
                  className={r.edited ? css.dim : r.applied ? css.good : r.blocked ? css.warning : css.dim}
                >
                  {r.edited
                    ? 'Changed · review manually'
                    : r.applied
                      ? 'Applied'
                      : r.blocked
                        ? 'Coverage risk'
                        : 'Proposed'}
                </span>
              </summary>
              <p>{r.reason}</p>
              {r.groups.map((g) => (
                <div key={g.name}>
                  <h4>Suggested group · {g.name}</h4>
                  {r.affected
                    .filter((i) => g.slots.includes(i.slot))
                    .map((i) => (
                      <div key={i.slot}>
                        <Question q={i} />
                        <button disabled={busy} className={css.use} onClick={() => edit(i)}>
                          Edit #{i.slot} · {contextName(i.contextFamily)}
                        </button>
                      </div>
                    ))}
                </div>
              ))}
              {!r.edited && !r.applied && (
                <>
                  <Coverage rows={r.effects} />
                  {r.blocked ? (
                    <p className={css.alert}>
                      This change would remove required coverage. Add a distinct situation for each
                      deficient key before applying it.
                    </p>
                  ) : (
                    <button className={css.apply} disabled={busy} onClick={() => apply(r.next)}>
                      Apply to draft
                    </button>
                  )}
                </>
              )}
            </details>
          ))}
        </>
      )}
    </section>
  )
}
