'use client'
import { useEffect, useState } from 'react'
import { rc3Bank, RC3_PRIORITY } from '@/lib/v3/rc3-profile'
import { AXES } from '@/lib/instrument'
import {
  checkContent,
  describeLink,
  coverageWarnings,
  differences,
  type Content,
  type EditorState,
  type Position,
  type ChoicePrompt,
} from '@/lib/v3/bank'
import styles from './dashboard.module.css'

type Row = Position | ChoicePrompt
const id = (q: Row) => ('slot' in q ? '#' + q.slot : q.id)
const kind = (q: Row) => ('slot' in q ? q.itemType : q.id.startsWith('U') ? 'agenda' : 'direct')
const topic = (q: Row) => ('slot' in q ? rc3Bank.scopes.find((s) => s.id === q.claimId)!.positive : q.topic)
const label = (q: Row) => ('slot' in q ? q.question : q.stem)
const familyName = (f: string) => Object.values(AXES).find((a) => a.id === f)?.name ?? f
const endpoint = '/api/admin/live-bank'

import { ContextAudit } from './ContextGroups'
import { contextName } from '@/lib/v3/context-audit'
import { Edit } from './BankEditor'
import x from './author.module.css'
export function CurrentQuestions() {
  const [state, setState] = useState<EditorState>()
  const [term, search] = useState(''),
    [selected, filter] = useState('all'),
    [family, group] = useState(''),
    [status, restrict] = useState('all')
  const [limit, show] = useState(30),
    [edit, open] = useState<Row>(),
    [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(''),
    [notice, notify] = useState('')
  async function request(body?: object) {
    setBusy(true)
    fail('')
    notify('')
    try {
      const response = await fetch(endpoint, {
        cache: 'no-store',
        ...(body
          ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
          : {}),
      })
      const data = await response.json()
      if (!response.ok) throw Error(data.error || 'Unable to load questions')
      setState(data)
      return data as EditorState
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not load survey')
      return null
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    void request()
  }, [])
  if (!state)
    return (
      <section className={styles.card}>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button onClick={() => request()}>Retry</button>
          </>
        ) : (
          'Loading question bank…'
        )}
      </section>
    )
  const { live, draft, history } = state,
    content = (draft ?? live).content
  const changes = differences(live.content, content)
  const changed = new Set(changes.map((c) => c.id))
  const warnings = [...checkContent(content, live.content), ...coverageWarnings(content)]

  const pairs = content.prompts.filter((p) => p.mapping)
  const policy = (p: ChoicePrompt) => content.prompts.find((a) => a.id === p.mapping?.agendaId)!
  const rows: Row[] = [...content.items, ...pairs]
  const isChanged = (q: Row) => changed.has(id(q)) || ('id' in q && changed.has(policy(q).id))

  const visible = rows.filter(
    (q) =>
      (selected === 'all' ||
        kind(q) === selected ||
        (selected === 'weighted' && 'slot' in q && q.weight !== 1)) &&
      (!family || ('slot' in q && q.displayFamily === family)) &&
      (status === 'all' ||
        (status === 'changed'
          ? isChanged(q)
          : status === 'disabled'
            ? 'slot' in q && !q.enabled
            : !('slot' in q) || q.enabled)) &&
      [
        id(q),
        topic(q),
        label(q),
        ...Object.values(q),
        ...('slot' in q
          ? [
              contextName(q.contextFamily),
              familyName(q.displayFamily),
              rc3Bank.scopes.find((s) => s.id === q.claimId)?.negative,
            ]
          : [...Object.values(policy(q)), describeLink(q.mapping!.left), describeLink(q.mapping!.right)]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  )
  const create = async (source = live.edition) => request({ action: 'create', base: live.edition, source })
  async function applyContexts(items: Position[]) {
    const target = draft ?? (await create())?.draft
    if (!target) return
    const saved = await request({
      action: 'save',
      token: target.token,
      name: target.name,
      content: { ...content, items },
    })
    if (saved)
      notify('Context changes saved to draft ' + target.edition + '. The live survey is unchanged.')
  }
  async function save(q: Row, extra: ChoicePrompt[] = [], advance = false) {
    const following = advance ? visible[visible.findIndex((r) => id(r) === id(q)) + 1] : undefined
    const target = draft ?? (await create())?.draft
    if (!target) return
    const next = { ...content }
    if ('slot' in q)
      next.items = content.items.some((i) => i.slot === q.slot)
        ? content.items.map((i) => (i.slot === q.slot ? q : i))
        : [...content.items, q]
    else
      next.prompts = content.prompts.map((i) => extra.find((p) => p.id === i.id) ?? (i.id === q.id ? q : i))
    const saved = await request({ action: 'save', token: target.token, name: target.name, content: next })
    if (saved) {
      open(
        following &&
          [...saved.draft!.content.items, ...saved.draft!.content.prompts].find(
            (r) => id(r) === id(following),
          ),
      )
      notify('Saved ' + id(q) + ' to draft ' + target.edition + '. The live survey is unchanged.')
    }
  }
  async function revertPair(q: ChoicePrompt, prior: ChoicePrompt) {
    const originalPolicy = live.content.prompts.find((p) => p.id === prior.mapping!.agendaId)!
    const other = pairs.find((p) => p.mapping!.agendaId === originalPolicy.id)!
    const extra = [originalPolicy]
    if (other.id !== q.id) {
      if (
        !confirm(
          'Restoring ' +
            q.id +
            ' also reassigns ' +
            q.mapping!.agendaId +
            ' to ' +
            other.id +
            '. Continue?',
        )
      )
        return
      extra.push({ ...other, mapping: { ...other.mapping!, agendaId: q.mapping!.agendaId } })
    }
    await save(prior, extra)
  }
  function start(q: Row) {
    fail('')
    open(q)
  }
  function add() {
    const slot = Math.max(...content.items.map((i) => i.slot)) + 1
    const scope = rc3Bank.scopes.find((s) => !family || s.displayFamily === family)!
    filter('all')
    restrict('all')
    search('')
    start({
      slot,
      weight: 1,
      question: '',
      premise: null,
      claimId: scope.id,
      displayFamily: scope.displayFamily,
      key: 1,
      contextFamily: '',
      itemType: 'conceptual',
      enabled: true,
    })
  }
  async function publish() {
    if (
      !draft ||
      busy ||
      !confirm(
        'Publish ' +
          draft.name +
          ' for all new surveys? In-progress surveys and past reports will keep their versions.',
      )
    )
      return
    const result = await request({ action: 'publish', token: draft.token })
    if (result) {
      setReview(false)
      restrict('all')
      notify('Published survey ' + result.live.edition + '. New surveys now use this bank.')
    }
  }
  return (
    <>
      <section className={styles.bankBar}>
        <div>
          <small>Live · Survey {live.edition}</small>
          <h2>
            {draft ? 'Draft ' + draft.edition + ' · ' + changed.size + ' changed' : 'Published questions'}
          </h2>
          <p>
            {content.items.filter((q) => q.enabled).length} position questions + {RC3_PRIORITY} priority
            choices per survey
          </p>
        </div>
        <div className={styles.actions}>
          {draft ? (
            <>
              <a href="/admin/questions/preview" target="_blank" rel="noreferrer">
                Preview draft
              </a>
              <button onClick={() => setReview(!review)}>
                {review ? 'Hide changes' : 'Review & publish'}
              </button>
            </>
          ) : (
            <button disabled={busy} onClick={() => create()}>
              New bank version
            </button>
          )}
          <button disabled={busy} onClick={add}>
            + Add question
          </button>
        </div>
      </section>
      {!edit && error && (
        <div role="alert" className={styles.notice}>
          {error}{' '}
          <button className={styles.link} onClick={() => request()}>
            Reload bank
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      )}
      <ContextAudit items={content.items} busy={busy} apply={applyContexts} edit={start} />
      {review && draft && (
        <section className={styles.card}>
          <div className={styles.header}>
            <h2>Review draft {draft.edition}</h2>
            <button
              className={styles.primary}
              disabled={busy || !!warnings.length || !changed.size}
              onClick={publish}
            >
              Publish version
            </button>
          </div>
          <form
            key={draft.token}
            className={styles.controls}
            onSubmit={async (e) => {
              e.preventDefault()
              const name = new FormData(e.currentTarget).get('name')
              await request({ action: 'save', token: draft.token, name, content })
            }}
          >
            <label>
              Version name{' '}
              <input key={draft.token} name="name" required maxLength={100} defaultValue={draft.name} />
            </label>
            <button disabled={busy}>Save name</button>
          </form>
          <p>
            Check each weight and belief link. Verify that A and B represent the same sides in both rounds
            of each pair. New surveys switch immediately. Existing answers stay with their original
            questions.
          </p>
          {warnings.map((w, i) => (
            <p className={styles.notice} key={i}>
              {w}
            </p>
          ))}
          {!changes.length && <p>No changes to publish.</p>}
          {changes.map((c) => (
            <div className={styles.catalog} key={c.id + c.field}>
              <b>
                {c.id} · {c.field === 'contextFamily' ? 'Context group' : c.field}
              </b>
              <p>
                <del>{c.field === 'contextFamily' ? contextName(c.from) : c.from}</del>
              </p>
              <p>
                <strong>{c.field === 'contextFamily' ? contextName(c.to) : c.to}</strong>
              </p>
            </div>
          ))}
        </section>
      )}

      <section className={styles.card}>
        <h2>Question library</h2>

        <div className={x.tabs}>
          {[
            ['all', 'All', rows.length],
            ['conceptual', 'Principles', content.items.filter((i) => i.itemType === 'conceptual').length],
            ['applied', 'Applied', content.items.filter((i) => i.itemType === 'applied').length],
            ['direct', 'Priority pairs', pairs.length],
            ['weighted', 'Custom weights', content.items.filter((i) => i.weight !== 1).length],
          ].map(([k, title, n]) => (
            <button
              key={k}
              aria-pressed={selected === k}
              onClick={() => {
                filter(String(k))
                if (k === 'direct') group('')
                show(30)
              }}
            >
              {title} &middot; {n}
            </button>
          ))}
        </div>
        <div className={styles.controls} onChange={() => show(30)}>
          <input
            aria-label="Search questions"
            type="search"
            placeholder="Find wording, context, topic or ID"
            style={{ flex: '1 1 210px' }}
            value={term}
            onChange={(e) => search(e.target.value)}
          />

          <select
            aria-label="Dimension"
            value={family}
            onChange={(e) => {
              group(e.target.value)
              if (e.target.value && selected === 'direct') filter('all')
            }}
          >
            <option value="">All dimensions</option>
            {Object.values(AXES).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select aria-label="Status" value={status} onChange={(e) => restrict(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="changed">Changed</option>
            <option value="enabled">Included</option>
            <option value="disabled">Disabled</option>
          </select>
          <button
            onClick={() => {
              filter('all')
              search('')
              group('')
              restrict('all')
            }}
          >
            Clear
          </button>
        </div>
        <p>{visible.length} matches</p>
        {visible.slice(0, limit).map((q) => {
          const prior = [...live.content.items, ...live.content.prompts].find((p) => id(p) === id(q))
          return (
            <div className={x.row} key={id(q)}>
              <button className={x.copy} disabled={busy} onClick={() => start(q)}>
                <span className={x.meta}>
                  {id(q)} &middot;{' '}
                  {'slot' in q
                    ? familyName(q.displayFamily) +
                      ' / ' +
                      (q.itemType === 'conceptual' ? 'Principle' : 'Applied')
                    : topic(q) + ' / ' + policy(q).topic}
                  {'slot' in q ? (
                    <>
                      <b>{q.weight}&times;</b>
                      {!q.enabled && <i>Disabled</i>}
                    </>
                  ) : (
                    <b>Family {q.mapping!.family}</b>
                  )}
                  {isChanged(q) && <i>Edited</i>}
                </span>
                {label(q)}
                <em>
                  {'slot' in q
                    ? contextName(q.contextFamily) +
                      ' / Agreement toward ' +
                      (q.key === 1 ? topic(q) : rc3Bank.scopes.find((s) => s.id === q.claimId)?.negative)
                    : 'Paired with ' + policy(q).id + ' / ' + policy(q).stem}
                </em>
              </button>
              <div className={styles.actions}>
                <button disabled={busy} onClick={() => start(q)}>
                  Edit
                </button>
                {'slot' in q && (
                  <button disabled={busy} onClick={() => save({ ...q, enabled: !q.enabled })}>
                    {q.enabled ? 'Disable' : 'Enable'}
                  </button>
                )}
                {'id' in q && isChanged(q) && prior && 'id' in prior && (
                  <button disabled={busy} onClick={() => revertPair(q, prior)}>
                    Revert pair
                  </button>
                )}
                {'slot' in q && changed.has(id(q)) && prior && (
                  <button disabled={busy} onClick={() => save(prior)}>
                    Revert
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {visible.length > limit && (
          <button className={styles.link} onClick={() => show(limit + 50)}>
            Show more ({visible.length - limit} left)
          </button>
        )}
      </section>
      <details className={styles.card}>
        <summary>Version history · {history.length} published</summary>
        {history.map((h) => (
          <div key={h.edition} className={styles.history}>
            <span>
              Survey {h.edition} · {h.name} · {new Date(h.published_at!).toLocaleDateString()}
            </span>
            {!draft && (
              <button disabled={busy} className={styles.link} onClick={() => create(h.edition)}>
                Copy to new draft
              </button>
            )}
          </div>
        ))}
        {draft && (
          <>
            <p>
              One shared draft is open. Resetting replaces its edits with the current published questions.
            </p>
            <button
              disabled={busy}
              className={styles.link}
              onClick={() => {
                if (confirm('Replace all draft edits with the live version?'))
                  void request({
                    action: 'save',
                    token: draft.token,
                    name: draft.name,
                    content: live.content,
                  })
              }}
            >
              Reset draft to live
            </button>
          </>
        )}
      </details>
      {edit && (
        <Edit
          key={id(edit)}
          next={visible.includes(edit) ? visible[visible.indexOf(edit) + 1] : undefined}
          item={edit}
          content={content}
          close={() => {
            open(undefined)
            fail('')
          }}
          save={save}
          busy={busy}
          error={error}
        />
      )}
    </>
  )
}
