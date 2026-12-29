'use client'
import { useState, useRef, useEffect } from 'react'
import { rc3Bank } from '@/lib/v3/rc3-profile'
import { AXES } from '@/lib/instrument'
import { type Content, type Position, type ChoicePrompt, type Mapping } from '@/lib/v3/bank'
import x from './author.module.css'
type Row = Position | ChoicePrompt
const scopes = rc3Bank.scopes
const familyName = (id: string) => Object.values(AXES).find((a) => a.id === id)?.name ?? id
const families = Array.from(new Set(scopes.map((s) => s.displayFamily)))
const scopeFor = (id: string) => scopes.find((s) => s.id === id)!
const nameOf = (id: string, key: number) => (key === 1 ? scopeFor(id).positive : scopeFor(id).negative)

function PositionForm({ q, set, content }: { q: Position; set: (p: Position) => void; content: Content }) {
  const [answer, pick] = useState(2)
  const [weight, input] = useState(String(q.weight))
  const scope = scopeFor(q.claimId)
  const siblings = content.items.filter((i) => i.enabled && i.claimId === q.claimId && i.slot !== q.slot)
  const total = siblings.reduce((sum, i) => sum + i.weight, 0) + (q.enabled ? q.weight : 0)
  const percent = q.enabled && total ? (100 * q.weight) / total : 0
  const root = rc3Bank.roots.find((r) => r.scopes.includes(q.claimId))
  const pooled =
    root &&
    content.items
      .filter((i) => i.enabled && i.slot !== q.slot && root.scopes.includes(i.claimId))
      .reduce((sum, i) => sum + i.weight, q.weight)
  const changeWeight = (value: string) => {
    input(value)
    set({ ...q, weight: Number(value) })
  }
  const estimate = (answer * q.key * percent) / 2
  return (
    <div className={x.split}>
      <section>
        <div className={x.line}>
          <h3>Question wording</h3>
          <label className={x.toggle}>
            <input
              type="checkbox"
              checked={q.enabled}
              onChange={(e) => set({ ...q, enabled: e.target.checked })}
            />
            {q.enabled ? 'Included' : 'Disabled'}
          </label>
        </div>
        <textarea
          className={x.lead}
          aria-label="Question"
          placeholder="Write one statement to agree or disagree with"
          autoFocus
          required
          maxLength={2000}
          rows={3}
          value={q.question}
          onChange={(e) => set({ ...q, question: e.target.value })}
        />
        <label>
          Premise <span>Optional</span>
          <textarea
            placeholder="Add context the respondent needs"
            rows={2}
            maxLength={2000}
            value={q.premise ?? ''}
            onChange={(e) => set({ ...q, premise: e.target.value || null })}
          />
        </label>
        <div className={x.fields}>
          <label>
            Dimension
            <select
              value={q.displayFamily}
              onChange={(e) =>
                set({
                  ...q,
                  displayFamily: e.target.value,
                  claimId: scopes.find((s) => s.displayFamily === e.target.value)!.id,
                })
              }
            >
              {families.map((f) => (
                <option key={f} value={f}>
                  {familyName(f)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Question type
            <select
              value={q.itemType}
              onChange={(e) => set({ ...q, itemType: e.target.value as Position['itemType'] })}
            >
              <option value="conceptual">Principle</option>
              <option value="applied">Applied choice</option>
            </select>
          </label>
        </div>
        <label>
          Topic
          <select value={q.claimId} onChange={(e) => set({ ...q, claimId: e.target.value })}>
            {scopes
              .filter((s) => s.displayFamily === q.displayFamily)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.positive} / {s.negative}
                </option>
              ))}
          </select>
        </label>
        <fieldset>
          <legend>What does agreement support?</legend>
          <div className={x.keys}>
            {([1, -1] as const).map((k) => (
              <button
                type="button"
                aria-pressed={q.key === k}
                key={k}
                onClick={() => set({ ...q, key: k })}
              >
                <b>{k === 1 ? '+1' : '−1'}</b>
                {nameOf(q.claimId, k)}
              </button>
            ))}
          </div>
        </fieldset>
        <div className={x.weigh}>
          <label>
            Scoring weight
            <input
              type="number"
              min=".01"
              max="100"
              step="any"
              title="Enter a weight between 0.01 and 100"
              required
              value={weight}
              onChange={(e) => changeWeight(e.target.value)}
            />
          </label>
          <div className={x.chips}>
            {[0.5, 1, 1.5, 2].map((w) => (
              <button
                type="button"
                aria-pressed={w === q.weight}
                key={w}
                onClick={() => changeWeight(String(w))}
              >
                {w}×
              </button>
            ))}
          </div>
        </div>
        <details>
          <summary>Context group · {q.contextFamily}</summary>
          <p>
            Group variations of the same situation together. They count as one context for corroboration.
          </p>
          <label>
            Group ID
            <input
              list="contexts"
              required
              maxLength={100}
              value={q.contextFamily}
              onChange={(e) => set({ ...q, contextFamily: e.target.value })}
            />
          </label>
          <datalist id="contexts">
            {Array.from(new Set(content.items.map((i) => i.contextFamily))).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </datalist>
        </details>
      </section>
      <aside>
        <div className={x.stick}>
          <small>Respondent preview</small>
          <article>
            <h4>{q.question || 'Your statement will appear here'}</h4>
            {q.premise && <p>{q.premise}</p>}
            <div className={x.scale}>
              {['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'].map((a, i) => (
                <button
                  type="button"
                  aria-label={a}
                  title={a}
                  key={a}
                  aria-pressed={answer === i - 2}
                  onClick={() => pick(i - 2)}
                >
                  {i > 2 ? '+' : ''}
                  {i - 2}
                </button>
              ))}
            </div>
            <div className={x.line}>
              <span>Strongly disagree</span>
              <span>Strongly agree</span>
            </div>
          </article>
          <small>Scoring impact</small>
          {!q.enabled ? (
            <p>Disabled questions contribute no evidence.</p>
          ) : (
            <>
              <div className={x.line}>
                <strong>{percent.toFixed(1)}%</strong>
                <span>of topic weight</span>
              </div>
              <div className={x.meter}>
                <i style={{ width: percent + '%' }} />
              </div>
              <p>
                {q.weight} of {+total.toFixed(3)} weight across {siblings.length + 1}{' '}
                {siblings.length ? 'questions' : 'question'} when all are answered numerically.
              </p>
              {root && pooled && pooled > total ? (
                <p>
                  <b>{((100 * q.weight) / pooled).toFixed(1)}%</b> of the broader commitment &middot;{' '}
                  {root.name}
                </p>
              ) : null}
              <article>
                <b>
                  {['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'][answer + 2]} →{' '}
                  {estimate > 0 ? '+' : ''}
                  {+estimate.toFixed(2)} / 100
                </b>
                <p>
                  {estimate ? nameOf(q.claimId, estimate > 0 ? 1 : -1) : 'Neutral'} · assuming every other
                  topic answer is neutral.
                </p>
              </article>
              {!siblings.length ? (
                <p>
                  This is the only active question in this topic. Weight alone cannot change its topic
                  average.
                </p>
              ) : (
                percent > 50 && (
                  <p className={x.warn}>This question alone carries more than half the topic weight.</p>
                )
              )}
            </>
          )}
          <details>
            <summary>Topic definition</summary>
            <p>{scope.notes}</p>
          </details>
        </div>
      </aside>
    </div>
  )
}
function LinkPicker({
  side,
  value,
  update,
}: {
  side: string
  value: Mapping['left']
  update: (v: Mapping['left']) => void
}) {
  const [search, query] = useState('')
  const results = scopes.filter(
    (s) =>
      s.id === value?.claimId ||
      [s.id, s.positive, s.negative, familyName(s.displayFamily)]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase()),
  )
  return (
    <article>
      <b>Option {side}</b>
      <input
        type="search"
        aria-label={'Find belief ' + side}
        placeholder="Find a belief or dimension"
        value={search}
        onChange={(e) => query(e.target.value)}
      />
      <select
        aria-label={'Belief ' + side}
        value={value?.claimId ?? ''}
        onChange={(e) =>
          update(
            e.target.value
              ? { claimId: e.target.value, direction: 1, relationship: value?.relationship ?? 'related' }
              : null,
          )
        }
      >
        <option value="">No belief linked</option>
        {families.map((f) => {
          const group = results.filter((s) => s.displayFamily === f)
          return group.length ? (
            <optgroup key={f} label={familyName(f)}>
              {group.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.positive} / {s.negative}
                </option>
              ))}
            </optgroup>
          ) : null
        })}
      </select>
      {value && (
        <>
          <div className={x.keys}>
            {([1, -1] as const).map((k) => (
              <button
                type="button"
                key={k}
                aria-pressed={value.direction === k}
                onClick={() => update({ ...value, direction: k })}
              >
                {nameOf(value.claimId, k)}
              </button>
            ))}
          </div>
          <div className={x.chips}>
            {(['related', 'exact'] as const).map((r) => (
              <button
                type="button"
                key={r}
                aria-pressed={value.relationship === r}
                onClick={() => update({ ...value, relationship: r })}
              >
                {r === 'exact' ? 'Exact match' : 'Related'}
              </button>
            ))}
          </div>
        </>
      )}
    </article>
  )
}
function PairForm({
  direct,
  policy,
  update,
  content,
  swap,
}: {
  direct: ChoicePrompt
  policy: ChoicePrompt
  update: (p: ChoicePrompt) => void
  content: Content
  swap: (id: string) => void
}) {
  const m = direct.mapping!
  const map = (fields: Partial<Mapping>) => update({ ...direct, mapping: { ...m, ...fields } })
  const pairs = content.prompts.filter((p) => p.mapping)
  const size = (f: number) =>
    pairs.filter((p) => p.id !== direct.id && p.mapping?.family === f).length + Number(f === m.family)
  const exact = m.left?.relationship === 'exact' && m.right?.relationship === 'exact'
  const duplicate = m.left && m.left.claimId === m.right?.claimId && m.left.direction === m.right.direction
  const ineligible = [m.left, m.right].some(
    (l) =>
      l &&
      [1, -1].some(
        (k) =>
          new Set(
            content.items
              .filter((i) => i.enabled && i.claimId === l.claimId && i.key === k)
              .map((i) => i.contextFamily),
          ).size < 2,
      ),
  )
  return (
    <div className={x.split}>
      <section>
        <h3>Priority pair</h3>
        <p>
          Use the same sides in both questions. Respondents see each in a separate round with randomized
          sides.
        </p>
        <label>
          Paired policy question
          <select value={policy.id} onChange={(e) => swap(e.target.value)}>
            {content.prompts
              .filter((p) => !p.mapping)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.topic} — {p.stem}
                </option>
              ))}
          </select>
        </label>
        {[policy, direct].map((p, i) => (
          <div className={x.round} key={p.id}>
            <small>
              {i ? '02 · Concrete trade-off' : '01 · Policy'} · {p.id}
            </small>
            <label>
              Topic
              <input
                required
                maxLength={180}
                value={p.topic}
                onChange={(e) => update({ ...p, topic: e.target.value })}
              />
            </label>
            <label>
              Question
              <textarea
                required
                rows={3}
                maxLength={2000}
                value={p.stem}
                onChange={(e) => update({ ...p, stem: e.target.value })}
              />
            </label>
            <div className={x.fields}>
              {(['left', 'right'] as const).map((side, j) => (
                <label key={side}>
                  Option {j ? 'B' : 'A'}
                  <textarea
                    required
                    rows={4}
                    maxLength={2000}
                    value={p[side]}
                    onChange={(e) => update({ ...p, [side]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <button
              className={x.link}
              type="button"
              onClick={() =>
                update({
                  ...p,
                  left: p.right,
                  right: p.left,
                  ...(i ? { mapping: { ...m, left: m.right, right: m.left } } : {}),
                })
              }
            >
              ⇄ Swap {i ? 'trade-off sides and links' : 'policy sides'}
            </button>
          </div>
        ))}
      </section>
      <aside>
        <small>Belief mapping</small>
        <p>
          Link each option to the position it represents. Exact means the question measures that same
          belief.
        </p>
        <LinkPicker side="A" value={m.left} update={(left) => map({ left })} />
        <LinkPicker side="B" value={m.right} update={(right) => map({ right })} />
        <p className={duplicate || ineligible ? x.warn : x.info}>
          {duplicate
            ? 'Choose two different beliefs.'
            : !exact
              ? 'Preference only. Both links must be exact to establish a conflict.'
              : ineligible
                ? 'A linked topic lacks enough independent contexts for corroboration.'
                : 'A conflict can be reported if the respondent independently supports both beliefs and chooses one.'}
        </p>
        <label>
          Sampling family
          <select value={m.family} onChange={(e) => map({ family: Number(e.target.value) })}>
            {Array.from({ length: 12 }, (_, i) => (
              <option value={i + 1} key={i}>
                Family {i + 1} · {size(i + 1)} pairs
              </option>
            ))}
          </select>
        </label>
        <p>
          Each survey draws two of these {size(m.family)} pairs.{' '}
          {Math.min(100, 200 / size(m.family)).toFixed(0)}% chance of inclusion.
        </p>
      </aside>
    </div>
  )
}

export function Edit({
  item,
  content,
  save,
  close,
  busy,
  error,
  next,
}: {
  item: Row
  content: Content
  save: (q: Row, extra?: ChoicePrompt[], next?: boolean) => void
  close: () => void
  busy: boolean
  error: string
  next?: Row
}) {
  const [q, set] = useState(item)
  const [prompts, replace] = useState(content.prompts)
  const [revision, reset] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const dirty =
    JSON.stringify(q) !== JSON.stringify(item) ||
    JSON.stringify(prompts) !== JSON.stringify(content.prompts)
  const changed = prompts.filter((p, i) => JSON.stringify(p) !== JSON.stringify(content.prompts[i]))
  const direct = 'id' in q ? prompts.find((p) => p.id === q.id || p.mapping?.agendaId === q.id)! : null
  const policy = direct && prompts.find((p) => p.id === direct.mapping!.agendaId)!
  const update = (p: ChoicePrompt) => replace(prompts.map((r) => (r.id === p.id ? p : r)))
  const swap = (agendaId: string) => {
    const other = prompts.find((p) => p.mapping?.agendaId === agendaId)!
    if (
      !direct ||
      !policy ||
      !confirm(
        'Exchange ' +
          policy.id +
          ' and ' +
          agendaId +
          ' between ' +
          direct.id +
          ' and ' +
          other.id +
          '? Check that A and B still correspond in both pairs.',
      )
    )
      return
    replace(
      prompts.map((r) =>
        r === direct || r === other
          ? { ...r, mapping: { ...r.mapping!, agendaId: r === direct ? agendaId : policy.id } }
          : r,
      ),
    )
  }
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const cancel = () => {
    if (!busy && (!dirty || confirm('Discard unsaved changes?'))) close()
  }
  return (
    <dialog
      className={x.editor}
      ref={dialog}
      aria-label="Question editor"
      onCancel={(e) => {
        e.preventDefault()
        cancel()
      }}
    >
      <form
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            e.currentTarget.requestSubmit()
          }
        }}
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy)
            save(direct ?? q, changed, (e.nativeEvent as SubmitEvent).submitter?.id === 'author-next')
        }}
      >
        <header>
          <div>
            <small>Question bank / Draft editor</small>
            <h2>{'slot' in q ? 'Position #' + q.slot : 'Priority pair ' + direct?.id}</h2>
          </div>
          <button type="button" aria-label="Close editor" onClick={cancel}>
            ×
          </button>
        </header>
        <div key={revision} className={x.scroll}>
          {'slot' in q ? (
            <PositionForm q={q} set={set} content={content} />
          ) : (
            direct &&
            policy && (
              <PairForm direct={direct} policy={policy} update={update} content={content} swap={swap} />
            )
          )}
        </div>
        <footer>
          {error && (
            <p role="alert" className={x.warn}>
              {error}
            </p>
          )}
          {changed.some((p) => p.mapping && p.id !== direct?.id) && (
            <p className={x.warn}>
              Also reassigns{' '}
              {changed
                .filter((p) => p.mapping && p.id !== direct?.id)
                .map((p) => p.id + ' to ' + p.mapping?.agendaId)
                .join(', ')}
              . Review both pairs before publishing.
            </p>
          )}
          <button
            type="button"
            disabled={busy || !dirty}
            onClick={() => {
              set(item)
              replace(content.prompts)
              reset(revision + 1)
            }}
          >
            Undo edits
          </button>
          {next && (
            <button id="author-next" type="submit" disabled={busy}>
              Save & next
            </button>
          )}
          <button className={x.primary} type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save to draft'}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
