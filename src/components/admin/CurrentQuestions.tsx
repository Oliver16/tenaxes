'use client'
import { useEffect, useRef, useState } from 'react'
import { rc3Bank, RC3_PRIORITY } from '@/lib/v3/rc3-profile'
import { AXES } from '@/lib/instrument'
import {
  checkContent,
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

function Edit({
  item,
  content,
  save,
  close,
  busy,
  error,
}: {
  item: Row
  content: Content
  save: (q: Row) => void
  close: () => void
  busy: boolean
  error: string
}) {
  const [q, set] = useState(item)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const scope = 'slot' in q ? rc3Bank.scopes.find((s) => s.id === q.claimId) : null
  const original = [...content.items, ...content.prompts].find((r) => id(r) === id(q))
  const paired =
    'id' in q
      ? content.prompts.find((r) => r.id === (q.id.startsWith('U') ? q.id.slice(1) : 'U' + q.id))
      : null
  const cancel = () => {
    if (!busy && (JSON.stringify(q) === JSON.stringify(item) || confirm('Discard your unsaved changes?')))
      close()
  }
  return (
    <dialog
      ref={dialog}
      className={styles.edit}
      onCancel={(e) => {
        e.preventDefault()
        cancel()
      }}
      aria-label="Question editor"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save(q)
        }}
      >
        <div className={styles.header}>
          <h2>
            {original ? 'Edit' : 'Add'} question {id(q)}
          </h2>
          <button type="button" onClick={cancel} aria-label="Close editor">
            Close
          </button>
        </div>
        {'slot' in q && scope ? (
          <>
            <label>
              Question
              <textarea
                required
                rows={4}
                maxLength={2000}
                value={q.question}
                onChange={(e) => set({ ...q, question: e.target.value })}
              />
            </label>
            <label>
              Premise or context shown with the question
              <textarea
                rows={2}
                maxLength={2000}
                value={q.premise ?? ''}
                onChange={(e) => set({ ...q, premise: e.target.value || null })}
              />
            </label>
            <div className={styles.fields}>
              <label>
                Dimension
                <select
                  value={q.displayFamily}
                  onChange={(e) =>
                    set({
                      ...q,
                      displayFamily: e.target.value,
                      claimId: rc3Bank.scopes.find((s) => s.displayFamily === e.target.value)!.id,
                    })
                  }
                >
                  {Array.from(new Set(rc3Bank.scopes.map((s) => s.displayFamily))).map((f) => (
                    <option key={f} value={f}>
                      {f} · {familyName(f)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Topic
                <select value={q.claimId} onChange={(e) => set({ ...q, claimId: e.target.value })}>
                  {rc3Bank.scopes
                    .filter((s) => s.displayFamily === q.displayFamily)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.positive} / {s.negative}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <p>{scope.notes}</p>
            <fieldset>
              <legend>Agreement points toward</legend>
              {([-1, 1] as const).map((k) => (
                <label className={styles.radio} key={k}>
                  <input
                    type="radio"
                    name="key"
                    checked={q.key === k}
                    onChange={() => set({ ...q, key: k })}
                  />
                  {k === 1 ? scope.positive : scope.negative} ({k === 1 ? '+1' : '−1'})
                </label>
              ))}
            </fieldset>
            <div className={styles.fields}>
              <label>
                Question type
                <select
                  value={q.itemType}
                  onChange={(e) => set({ ...q, itemType: e.target.value as Position['itemType'] })}
                >
                  <option value="conceptual">Conceptual</option>
                  <option value="applied">Applied</option>
                </select>
              </label>
              <label>
                Context group
                <input
                  required
                  maxLength={100}
                  list="contexts"
                  value={q.contextFamily}
                  onChange={(e) => set({ ...q, contextFamily: e.target.value })}
                />
              </label>
            </div>
            <datalist id="contexts">
              {Array.from(new Set(content.items.map((i) => i.contextFamily))).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </datalist>
            <p>
              Use the same group for variants of one situation. Each numeric answer has equal weight.
              Question order is randomized.
            </p>
            <label className={styles.radio}>
              <input
                type="checkbox"
                checked={q.enabled}
                onChange={(e) => set({ ...q, enabled: e.target.checked })}
              />
              Include in survey
            </label>
          </>
        ) : (
          'id' in q && (
            <>
              <p>
                {kind(q) === 'agenda' ? 'Agenda choice' : 'Direct trade-off'} · Keep the meaning of each
                side consistent with the paired question. Swapping options changes how priorities are
                interpreted.
              </p>
              {(['topic', 'stem', 'left', 'right'] as const).map((k, i) => (
                <label key={k}>
                  {['Topic', 'Question', 'Option A', 'Option B'][i]}
                  <textarea
                    required
                    rows={i === 0 ? 1 : 3}
                    maxLength={i === 0 ? 180 : 2000}
                    value={q[k]}
                    onChange={(e) => set({ ...q, [k]: e.target.value })}
                  />
                </label>
              ))}
              {paired && (
                <details>
                  <summary>Paired question · {paired.id}</summary>
                  <p>{paired.stem}</p>
                  <p>A. {paired.left}</p>
                  <p>B. {paired.right}</p>
                </details>
              )}
            </>
          )
        )}
        <details className={styles.catalog}>
          <summary>Preview this question</summary>
          <section className={styles.card}>
            <small>{kind(q)}</small>
            <h3>{label(q)}</h3>
            {'slot' in q ? (
              <>
                <p>{q.premise}</p>
                <p>
                  Strongly agree · Agree · Neutral / balanced · Disagree · Strongly disagree · Not sure ·
                  Skip
                </p>
              </>
            ) : (
              <>
                <p>A. {q.left}</p>
                <p>B. {q.right}</p>
                <p>Side order is randomized for respondents.</p>
              </>
            )}
          </section>
        </details>
        <div className={styles.footer}>
          {error && <p role="alert">{error}</p>}
          <button className={styles.link} type="button" onClick={cancel}>
            Cancel
          </button>
          <button className={styles.primary} type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save to draft'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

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
  const rows: Row[] = [...content.items, ...content.prompts]
  const visible = rows.filter(
    (q) =>
      (selected === 'all' || kind(q) === selected) &&
      (!family || ('slot' in q && q.displayFamily === family)) &&
      (status === 'all' ||
        (status === 'changed'
          ? changed.has(id(q))
          : status === 'disabled'
            ? 'slot' in q && !q.enabled
            : !('slot' in q) || q.enabled)) &&
      [id(q), topic(q), label(q), ...Object.values(q)]
        .join(' ')
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  )
  const create = async (source = live.edition) => request({ action: 'create', base: live.edition, source })
  async function save(q: Row) {
    const target = draft ?? (await create())?.draft
    if (!target) return
    const next = { ...content }
    if ('slot' in q)
      next.items = content.items.some((i) => i.slot === q.slot)
        ? content.items.map((i) => (i.slot === q.slot ? q : i))
        : [...content.items, q]
    else next.prompts = content.prompts.map((i) => (i.id === q.id ? q : i))
    const saved = await request({ action: 'save', token: target.token, name: target.name, content: next })
    if (saved) {
      open(undefined)
      notify('Saved ' + id(q) + ' to draft ' + target.edition + '. The live survey is unchanged.')
    }
  }
  function start(q: Row) {
    fail('')
    open(q)
  }
  function add() {
    const slot = Math.max(...content.items.map((i) => i.slot)) + 1
    const scope = rc3Bank.scopes.find((s) => !family || s.displayFamily === family)!
    start({
      slot,
      question: '',
      premise: null,
      claimId: scope.id,
      displayFamily: scope.displayFamily,
      key: 1,
      contextFamily: 'ctx:' + slot,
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
            Check that each edit still measures the intended belief and each priority option keeps its
            original meaning. New surveys switch immediately. Existing answers stay with their original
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
                {c.id} · {c.field}
              </b>
              <p>
                <del>{c.from}</del>
              </p>
              <p>
                <strong>{c.to}</strong>
              </p>
            </div>
          ))}
        </section>
      )}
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
      <section className={styles.card}>
        <h2>Question library</h2>
        <p>
          {draft ? 'Editing the shared draft.' : 'Editing a question starts a new draft.'} Priority
          questions are shown in pairs. Search across both options, premises and topics.
        </p>
        <div className={styles.controls} onChange={() => show(30)}>
          <input
            aria-label="Search questions"
            type="search"
            placeholder="Search wording or #ID"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Question type"
            value={selected}
            onChange={(e) => {
              filter(e.target.value)
              if (['agenda', 'direct'].includes(e.target.value)) group('')
            }}
          >
            {['all', 'conceptual', 'applied', 'agenda', 'direct'].map((k) => (
              <option key={k} value={k}>
                {k === 'all' ? 'All types' : k[0].toUpperCase() + k.slice(1)}
              </option>
            ))}
          </select>
          <select
            aria-label="Dimension"
            value={family}
            onChange={(e) => {
              group(e.target.value)
              if (e.target.value && ['agenda', 'direct'].includes(selected)) filter('all')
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
        <p>{visible.length} matching prompts</p>
        {visible.slice(0, limit).map((q) => {
          const prior = [...live.content.items, ...live.content.prompts].find((p) => id(p) === id(q))
          return (
            <div className={styles.entry} key={id(q)}>
              <div>
                <small>
                  {id(q)} · {kind(q)} · {topic(q)}{' '}
                  {'slot' in q &&
                    ' · ' +
                      q.displayFamily +
                      ' · ' +
                      (q.key === 1 ? '+1' : '−1') +
                      (q.enabled ? '' : ' · Disabled')}
                  {changed.has(id(q)) ? ' · Changed' : ''}
                </small>
                <button disabled={busy} className={styles.stem} onClick={() => start(q)}>
                  {label(q)}
                </button>
                {'slot' in q ? (
                  q.premise && <p>{q.premise}</p>
                ) : (
                  <>
                    <p>A. {q.left}</p>
                    <p>B. {q.right}</p>
                  </>
                )}
              </div>
              <div className={styles.actions}>
                <button disabled={busy} onClick={() => start(q)}>
                  Edit
                </button>
                {'slot' in q && (
                  <button disabled={busy} onClick={() => save({ ...q, enabled: !q.enabled })}>
                    {q.enabled ? 'Disable' : 'Enable'}
                  </button>
                )}
                {changed.has(id(q)) && prior && (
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
      {edit && (
        <Edit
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
