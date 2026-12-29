'use client'
import { AdminHeading } from './AdminHeading'
import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/contexts/AuthContext'
import type { Report } from '@/lib/admin-report'
import { sum, type Counts } from '@/lib/item-stats'
import { ResponsesOverTimeChart } from '@/components/charts/AdminCharts'
import { ItemExplorer } from './ResponseExplorer'
import study from './panel.json'
import styles from './dashboard.module.css'

type View = 'Overview' | 'Engagement' | 'Question Diagnostics' | 'Methodology Validation'
type Metric = 'unsure' | 'skipped' | 'neutral'
type Jump = (view: View, query?: string, metric?: Metric) => void
const pct = (n: number, d: number) => (d ? ((100 * n) / d).toFixed(1) + '%' : '—')
const ratio = (n: number, d: number) => (d ? pct(n, d) + ' · ' + n + '/' + d : '—')
const num = (n: number | null) => (n === null ? '—' : n.toFixed(2))
const points = (n: number | null) => (n === null ? '—' : (100 * n).toFixed(1))
const label = (s: string) => s.replaceAll('_', ' ')
function Card({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className={styles.card}>
      <h2>{title}</h2>
      <p>{note}</p>
      {children}
    </section>
  )
}
function Table({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className={styles.scroll} tabIndex={0}>
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th scope="col" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
function bars(c: Counts) {
  return (
    <div className={styles.bar} aria-hidden>
      {[c.n - c.unsure - c.skipped - c.neutral, c.neutral, c.unsure, c.skipped].map((n, i) => (
        <span
          key={i}
          style={{ width: pct(n, c.n), background: ['#5337ce', '#9f91ee', '#07867c', '#e9a332'][i] }}
        />
      ))}
    </div>
  )
}
function Overview({ d, jump }: { d: Report; jump: Jump }) {
  const totals = sum(d.items)
  const topics = d.recurrence
    .map((t) => ({ ...t, ...sum(d.items.filter((i) => i.topic === t.topic)) }))
    .filter((t) => t.n)
    .sort((a, b) => b.unsure / b.n - a.unsure / a.n || b.n - a.n)
  return (
    <>
      <div className={styles.stats}>
        {(
          [
            ['Submissions', d.n, d.tracked + ' with skip tracking'],
            [
              'Numeric answers',
              pct(totals.n - totals.skipped - totals.unsure, totals.n),
              'Includes ' + totals.neutral + ' neutral',
            ],
            ['Not sure', pct(totals.unsure, totals.n), totals.unsure + ' of ' + totals.n + ' outcomes'],
            [
              'Explicit skips',
              pct(totals.skipped, totals.tracked),
              totals.skipped + ' of ' + totals.tracked + ' tracked',
            ],
          ] as const
        ).map(([name, value, hint], i) => (
          <button
            key={name}
            onClick={() => jump('Engagement', '', i === 3 ? 'skipped' : i === 1 ? 'neutral' : 'unsure')}
          >
            <span>{name}</span>
            <strong>{value}</strong>
            <small>{hint}</small>
          </button>
        ))}
      </div>
      <div className={styles.split}>
        <Card
          title="Submission volume"
          note={'Last ' + (d.days === 7 ? 7 : 30) + ' UTC days in the sample. Today is partial.'}
        >
          <ResponsesOverTimeChart data={d.daily.slice(d.days === 7 ? -7 : -30)} />
        </Card>
        <Card
          title="Highest uncertainty"
          note="Share of recorded outcomes marked “not sure,” pooled by topic. Select a topic to inspect its questions."
        >
          {topics.slice(0, 5).map((t) => (
            <button className={styles.row} key={t.topic} onClick={() => jump('Engagement', t.topic)}>
              <span>{label(t.topic)}</span>
              <strong>{ratio(t.unsure, t.n)}</strong>
              <div className={styles.track}>
                <div style={{ width: pct(t.unsure, t.n) }} />
              </div>
            </button>
          ))}
          {!topics.length && 'No recorded answers.'}
          <button className={styles.link} onClick={() => jump('Engagement')}>
            Explore all responses →
          </button>
        </Card>
      </div>
      <Card
        title="Political matches"
        note={
          d.abstained +
          ' of ' +
          d.n +
          ' reports have no selected pattern. A report can select several patterns. Qualified counts include overlapping patterns before selection. Related indicates partial evidence.'
        }
      >
        <Table headers={['Pattern', 'Selected', 'Qualified', 'Related only']}>
          {d.patterns.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td>{ratio(p.count, d.n)}</td>
              <td>{p.qualified}</td>
              <td>{p.related}</td>
            </tr>
          ))}
        </Table>
      </Card>
      <Card
        title="Commitment distributions"
        note="Current question responses on a −100 to +100 scale. Only commitments with sufficient evidence enter. The dot marks the mean and the line spans one standard deviation. Select a commitment for question diagnostics."
      >
        <Table headers={['Commitment', '−100  ·  0  ·  +100', 'Mean', 'SD', 'Saved n']}>
          {d.averages.map((a) => (
            <tr key={a.axis_id}>
              <td>
                <button className={styles.link} onClick={() => jump('Question Diagnostics', a.axis_id)}>
                  {a.axis_name}
                </button>
              </td>
              <td>
                <div className={styles.range}>
                  <span style={{ left: pct(1 + a.avg_score - a.std_dev, 2), width: pct(a.std_dev, 1) }} />
                  <i style={{ left: pct(1 + a.avg_score, 2) }} />
                </div>
              </td>
              <td>{points(a.avg_score)}</td>
              <td>{points(a.std_dev)}</td>
              <td>{a.sample_size}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  )
}

function Engagement({ d, query, metric, jump }: { d: Report; query: string; metric: Metric; jump: Jump }) {
  const repeated = d.recurrence
    .filter((t) => t.eligible)
    .sort((a, b) => b.unsure / b.eligible - a.unsure / a.eligible)
  return (
    <>
      <ItemExplorer key={query + metric} items={d.items} initial={query} initialMetric={metric} />
      <Card
        title="Repeated uncertainty or skipping"
        note="Whole sample. Each session counts once per topic with at least two recorded outcomes. The numerator requires two or more of the same response. Longer topics offer more opportunities. Skip rates require tracking."
      >
        {!repeated.length ? (
          'No eligible topics.'
        ) : (
          <Table headers={['Topic', 'Items', 'Repeated not sure', 'Repeated skip']}>
            {repeated.map((t) => (
              <tr key={t.topic}>
                <td>
                  <button className={styles.link} onClick={() => jump('Engagement', t.topic)}>
                    {label(t.topic)}
                  </button>
                </td>
                <td>{t.questions}</td>
                <td>{ratio(t.unsure, t.eligible)}</td>
                <td>
                  <button className={styles.link} onClick={() => jump('Engagement', t.topic, 'skipped')}>
                    {ratio(t.skipped, t.tracked)}
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Card
        title="Does response behavior change with position?"
        note={
          d.ordered +
          ' submissions with a complete, unique ordinary question order. Topic mix can change across quarters. These data cannot establish fatigue, motivation, knowledge or abandonment.'
        }
      >
        <Table
          headers={[
            'Order',
            'Directional · Neutral · Unsure · Skip',
            'Not sure',
            'Skip (tracked)',
            'Neutral',
          ]}
        >
          {d.segments.map((c, i) => (
            <tr key={i}>
              <td>{['First 25%', 'Second', 'Third', 'Last 25%'][i]}</td>
              <td>{bars(c)}</td>
              <td>{ratio(c.unsure, c.n)}</td>
              <td>{ratio(c.skipped, c.tracked)}</td>
              <td>{ratio(c.neutral, c.n)}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  )
}
function Priority({ d }: { d: Report }) {
  const p = d.priority
  return (
    <Card
      title="Priority choices"
      note="Counts include only prompts shown. Equal priority, rejection, uncertainty and skipping are distinct."
    >
      <Table
        headers={[
          'Stage',
          'Shown',
          'Directional',
          'Tie',
          'Only one acceptable',
          'Reject both',
          'Not sure',
          'Skip',
        ]}
      >
        {p.stages.map((s) => (
          <tr key={s.kind}>
            <td>{s.kind}</td>
            <td>{s.n}</td>
            <td>{s.directional}</td>
            <td>{s.ties}</td>
            <td>{s.only}</td>
            <td>{s.reject}</td>
            <td>{s.unsure}</td>
            <td>{s.skipped}</td>
          </tr>
        ))}
      </Table>
      <p>
        Same choice across comparable agenda and direct prompts · {ratio(p.aligned, p.paired)}. Only paired,
        directional answers qualify. The comparison accounts for reversed option order.
      </p>
      <details>
        <summary>Inspect priority prompts by combined skip and uncertainty rate</summary>
        <Table headers={['Prompt', 'Shown', 'Skipped', 'Not sure', 'Combined']}>
          {p.prompts.map((r) => (
            <tr key={r.id}>
              <td>
                <b>
                  {r.kind} · {r.topic}
                </b>{' '}
                {r.text}
              </td>
              <td>{r.n}</td>
              <td>{ratio(r.skipped, r.n)}</td>
              <td>{ratio(r.unsure, r.n)}</td>
              <td>{pct(r.skipped + r.unsure, r.n)}</td>
            </tr>
          ))}
        </Table>
      </details>
    </Card>
  )
}

function Validation({ d, query }: { d: Report; query: string }) {
  const [axis, select] = useState(query)
  const [filter, setFilter] = useState('All items')
  const [search, find] = useState('')
  const [limit, show] = useState(25)
  const [sort, rank] = useState('Review first')
  const flagged = d.items.filter((i) => i.flags.length)
  const rows = d.items.filter(
    (i) =>
      (!axis || i.axis === axis) &&
      (filter === 'All items' || (filter === 'Flagged' ? i.flags.length : i.flags.includes(filter))) &&
      label([i.id, i.topic, i.text, i.kind].join(' ')).toLowerCase().includes(search.toLowerCase().trim()),
  )
  const score = (i: Report['items'][number]) =>
    sort === 'Lowest item–rest'
      ? (i.rest.r ?? 2)
      : sort === 'Lowest spread'
        ? (i.sd ?? 5)
        : sort === 'Fewest answers'
          ? i.answered
          : -i.flags.length
  rows.sort((a, b) => score(a) - score(b) || a.id - b.id)
  const pairs = d.pairs.filter((p) => !axis || p.a === axis || p.b === axis)
  return (
    <>
      <Card
        title="Commitment evidence"
        note="Select a commitment to filter the tables. Eligible readings meet coverage and context rules. Both keys counts numeric responses in both wording directions. Contrary indicates an opposing narrower position across contexts. Alpha uses complete keyed answers."
      >
        <Table
          headers={[
            'Commitment',
            'Items',
            'Eligible',
            'Complete',
            'Alpha',
            'Both keys',
            'Mixed',
            'Supported',
            'Contrary',
          ]}
        >
          {d.axes.map((a) => (
            <tr key={a.id}>
              <td>
                <button
                  className={styles.link}
                  aria-pressed={axis === a.id}
                  onClick={() => select(axis === a.id ? '' : a.id)}
                >
                  {a.name}
                </button>
              </td>
              <td>{a.k}</td>
              <td>
                {a.eligible}/{d.n}
              </td>
              <td>{a.complete}</td>
              <td>
                {num(a.alpha)} {a.alpha !== null && a.alpha < 0.65 ? '· review' : ''}
              </td>
              <td>{a.both}</td>
              <td>{a.mixed}</td>
              <td>{a.backed}</td>
              <td>{a.contrary}</td>
            </tr>
          ))}
        </Table>
      </Card>
      <Card
        title={'Question review · ' + flagged.length + ' flagged across the bank'}
        note="Review flags require 30 eligible observations per statistic. Item–rest below .20, raw SD below .60, explicit skips above 10% or uncertainty above 10% warrant inspection. These are triage rules, not grounds for automatic removal."
      >
        <div className={styles.controls} onChange={() => show(25)}>
          <select aria-label="Commitment" value={axis} onChange={(e) => select(e.target.value)}>
            <option value="">All commitments</option>
            {d.axes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select aria-label="Issue" value={filter} onChange={(e) => setFilter(e.target.value)}>
            {['All items', 'Flagged', 'Low item–rest', 'Low spread', 'High skip', 'High uncertainty'].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
          <select aria-label="Sort questions" value={sort} onChange={(e) => rank(e.target.value)}>
            {['Review first', 'Lowest item–rest', 'Lowest spread', 'Fewest answers'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <input
            type="search"
            aria-label="Find question"
            placeholder="Question, ID or topic"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
        </div>
        <p>
          {rows.length} questions · Item–rest correlates the keyed answer with the mean of the other keyed
          items in its commitment, requiring at least half of those items. Blank means neither an answer nor
          an explicit skip in a complete stored order. Expand a question for its raw distribution.
        </p>
        <Table
          headers={[
            'Question',
            'Numeric',
            'Blank / ordered',
            'Mean',
            'SD',
            'Item–rest · n',
            'Not sure',
            'Skipped',
          ]}
        >
          {rows.slice(0, limit).map((i) => (
            <tr key={i.id}>
              <td>
                <details>
                  <summary>
                    <small>
                      {i.axis} · #{i.id} · {label(i.topic)}
                    </small>
                    {i.text}
                  </summary>
                  <p>{i.kind} · Counts from −2 to +2</p>
                  <b>{i.histogram.join('  /  ')}</b>
                </details>
                {i.flags.length > 0 && <strong className={styles.issue}>{i.flags.join(' · ')}</strong>}
              </td>
              <td>{i.answered}</td>
              <td>{ratio(i.blank, d.ordered)}</td>
              <td>{num(i.mean)}</td>
              <td>{num(i.sd)}</td>
              <td>
                {num(i.rest.r)} · {i.rest.n}
              </td>
              <td>{ratio(i.unsure, i.n)}</td>
              <td>{ratio(i.skipped, i.tracked)}</td>
            </tr>
          ))}
        </Table>
        {limit < rows.length && (
          <button className={styles.link} onClick={() => show(limit + 50)}>
            Show more questions
          </button>
        )}
      </Card>
      <Card
        title={'Commitment overlap' + (axis ? ' · ' + axis : '')}
        note="Pearson r between commitment readings with sufficient coverage for both commitments. Ordered by absolute correlation.  Review |r| ≥ .60 or alpha below .65 in context. Neither establishes validity."
      >
        <details open={!!axis || pairs.some((p) => Math.abs(p.r ?? 0) >= 0.6)}>
          <summary>
            {pairs.filter((p) => Math.abs(p.r ?? 0) >= 0.6).length} pairs to inspect ·{' '}
            {pairs.filter((p) => p.r !== null).length} estimable of {pairs.length}
          </summary>
          <Table headers={['Pair', 'Pearson r', 'Paired n']}>
            {pairs.map((p) => (
              <tr key={p.a + p.b}>
                <td>
                  {p.a} × {p.b}
                </td>
                <td>
                  {num(p.r)} {Math.abs(p.r ?? 0) >= 0.6 ? '· review' : ''}
                </td>
                <td>{p.n}</td>
              </tr>
            ))}
          </Table>
        </details>
      </Card>
      <Priority d={d} />
      <p>
        Alpha and correlations are withheld below 30 cases or when undefined. A dash indicates insufficient or
        unavailable evidence. The{' '}
        <Link href="/methodology" className={styles.link}>
          methodology
        </Link>{' '}
        covers separate simulations and holdout studies. Saved submissions alone cannot establish test–retest
        stability or independent agreement with a political label.
      </p>
    </>
  )
}
export default function Dashboard({ initial = 'Overview' }: { initial?: View }) {
  const { user, isAdmin, loading } = useAuth()
  const router = useRouter()
  const [view, setView] = useState(initial)
  const [query, setQuery] = useState('')
  const [metric, setMetric] = useState<Metric>('unsure')
  const [edition,setEdition]=useState('')
  const [days, setDays] = useState('0')
  const [refresh, reload] = useState(0)
  const [data, setData] = useState<Report>()
  const [error, fail] = useState('')
  const [busy, setBusy] = useState(true)
  const allowed = !!user && isAdmin
  useEffect(() => {
    if (loading) return
    if (!allowed) {
      router.replace('/')
      return
    }
    const controller = new AbortController()
    setBusy(true)
    fail('')
    fetch('/api/admin/dashboard?' + new URLSearchParams({ days,edition }), {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw Error(body.error || 'Analytics unavailable')
        if (!controller.signal.aborted) setData(body)
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(e.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false)
      })
    return () => controller.abort()
  }, [allowed, loading, days, edition, refresh, router])
  if (!allowed || loading) return null
  const jump: Jump = (v, q = '', m = 'unsure') => {
    setView(v)
    setQuery(q)
    setMetric(m)
    window.scrollTo(0, 0)
  }
  return (
    <main className={'paper ' + styles.root}>
      <div className={styles.wrap}>
        <AdminHeading active="Analytics" />
        <div className={styles.header}>
          <nav>
            {(['Overview', 'Engagement', 'Question Diagnostics', 'Methodology Validation'] as const).map(
              (v) => (
                <button key={v} aria-current={view === v ? 'page' : undefined} onClick={() => jump(v)}>
                  {v}
                </button>
              ),
            )}
          </nav>
          {view !== 'Methodology Validation' && (
            <div className={styles.controls}>
              <select aria-label="Survey version" value={edition||data?.edition||''} onChange={e=>{setEdition(e.target.value);setQuery('')}}>{data?.editions.map((n,i)=><option key={n} value={n}>Survey {n}{i===0?' · Current':''}</option>)}</select><select aria-label="Date range" value={days} onChange={(e) => setDays(e.target.value)}>
                {[0, 7, 30, 90].map((n) => (
                  <option key={n} value={n}>
                    {n ? n + ' days' : 'All time'}
                  </option>
                ))}
              </select>
              <button onClick={() => reload(refresh + 1)}>Refresh</button>
            </div>
          )}
        </div>
        {view === 'Methodology Validation' ? (
          <Study />
        ) : busy ? (
          <p role="status">Loading survey evidence…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          data && (
            <>
              <p className={styles.caption}>
                {data.excluded > 0 && data.excluded + ' invalid records excluded · '}
                {data.n + data.excluded < data.total
                  ? 'Analyzed ' + data.n + ' of ' + data.total
                  : data.n}{' '}
                submissions · {new Date(data.generated).toLocaleString()} · Repeat submissions count
                separately. Drafts and abandoned sessions are unavailable.
              </p>
              {data.n < 30 && (
                <div className={styles.notice}>
                  {data.n
                    ? 'Small sample. Treat rankings as descriptive. Reliability and correlation estimates need 30 eligible cases.'
                    : 'No submissions in this selection. Try a wider date range.'}
                </div>
              )}
              {view === 'Overview' ? (
                <Overview d={data} jump={jump} />
              ) : view === 'Engagement' ? (
                <Engagement d={data} query={query} metric={metric} jump={jump} />
              ) : (
                <Validation key={query} d={data} query={query} />
              )}
            </>
          )
        )}
      </div>
    </main>
  )
}
function Study() {
  const { panel, commitments, patterns } = study
  const same = panel.reduce((n, r) => n + r.same, 0),
    opposite = panel.reduce((n, r) => n + r.opposite.length, 0),
    held = panel.reduce((n, r) => n + r.withheld.length, 0)
  const [subset, choose] = useState('All cases')
  return (
    <>
      <div className={styles.notice}>
        Research snapshot · 28 Dec 2026. These {panel.length} fictional cases and two story reviewers came
        from the same model family. The exposed panel is a regression check only. No saved submissions or
        priority answers enter this view.
      </div>
      <Card
        title="Do supported positions agree with the stories?"
        note="Only commitments where both reviewers expected the same direction enter this comparison. Withheld includes weak, mixed, insufficient and descriptive evidence. Expand a case to inspect disagreements and withheld positions."
      >
        <h3>
          {same + opposite + held} agreed expectations · {same} same direction · {opposite} opposite · {held}{' '}
          withheld
        </h3>
        <p>
          The earlier two-context experiment reported 153 agreements. The evaluated model withholds five
          groupings under review, including 20 previously agreeing positions. This accounts for the
          difference.
        </p>
        <div className={styles.controls}>
          <select aria-label="Filter panel" value={subset} onChange={(e) => choose(e.target.value)}>
            {['All cases', 'Opposite direction', 'No pattern selected'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <Table
          headers={[
            'Case',
            'Numeric',
            'Not sure',
            'Skip',
            'Missing',
            'Same',
            'Opposite',
            'Withheld',
            'Selected',
          ]}
        >
          {panel
            .filter(
              (r) =>
                subset === 'All cases' ||
                (subset === 'Opposite direction' ? r.opposite.length : !r.selected.length),
            )
            .map((r) => (
              <tr key={r.id}>
                <td>
                  <details>
                    <summary>{r.id}</summary>
                    <p>Opposite · {r.opposite.join(', ') || 'None'}</p>
                    <p>Withheld · {r.withheld.join(', ') || 'None'}</p>
                    <p>Selected · {r.selected.join(', ') || 'None'}</p>
                  </details>
                </td>
                <td>{r.observed}</td>
                <td>{r.unsure}</td>
                <td>{r.skipped}</td>
                <td>{r.missing}</td>
                <td>{r.same}</td>
                <td>{r.opposite.length}</td>
                <td>{r.withheld.length}</td>
                <td>{r.selected.length}</td>
              </tr>
            ))}
        </Table>
      </Card>
      <Card
        title="Which patterns survive selection?"
        note={
          panel.filter((r) => !r.selected.length).length +
          ' cases have no selected pattern. Related cases lack full support. Qualified patterns meet every required direction before overlap is removed. Counts can overlap. The reviewers evaluated a different catalog, so these counts cannot measure pattern accuracy.'
        }
      >
        <Table headers={['Candidate', 'Related only', 'Qualified', 'Selected']}>
          {patterns.map((p) => (
            <tr key={p.name}>
              <td>{p.name}</td>
              <td>{p.related}</td>
              <td>{p.qualified}</td>
              <td>{p.selected}</td>
            </tr>
          ))}
        </Table>
      </Card>
      <Card
        title="Where does the evidence diverge?"
        note="Counts across all cases. Both keys means at least one numeric response per wording direction. Contrary scopes have opposing evidence across contexts. Gaps count principle versus application differences of at least 30 points among comparable readings."
      >
        <Table
          headers={['Commitment', 'Both keys', 'Contrary scope', 'Mixed', 'Supported', 'Gaps / comparable']}
        >
          {commitments.map((c) => (
            <tr key={c.name}>
              <td>
                {c.name}
                {c.held ? ' · withheld by design' : ''}
              </td>
              <td>{c.both}</td>
              <td>{c.contrary}</td>
              <td>{c.mixed}</td>
              <td>{c.backed}</td>
              <td>
                {c.gaps} / {c.comparable}
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  )
}
