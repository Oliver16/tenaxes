'use client'

import Link from 'next/link'
import { AdminHeading } from './AdminHeading'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import type { Overview } from '@/lib/admin/d8-overview'
import { adminEditions } from '@/lib/admin/d8-editions'
import { newest } from '@/lib/d8/editions'
import type { Report } from '@/lib/admin/d8-report'
import styles from './d8-dashboard.module.css'

const tabs = [
  ['overview', 'Overview'],
  ['engagement', 'Engagement'],
  ['questions', 'Questions'],
  ['bands', 'Bands'],
  ['profiles', 'Profiles'],
  ['measurement', 'Measurement'],
  ['sharing', 'Sharing'],
  ['quality', 'Data quality'],
] as const

type Tab = typeof tabs[number][0]
type Payload = { overview: Overview; report: Report }
type Question = Report['questions'][number]
type Topic = Report['topics'][number]
type Jump = (tab: Tab, target?: { topic?: string; question?: string; metric?: string }) => void
type Tone = 'teal' | 'violet' | 'amber' | 'muted'

const count = (n: number) => n.toLocaleString('en-US')
const rate = (n: number, d: number) => d > 0 ? n / d : 0
const percent = (n: number, d: number) => d > 0 ? (100 * n / d).toFixed(1) + '%' : '—'
const ratio = (n: number, d: number) => d > 0 ? percent(n, d) + ' (' + count(n) + '/' + count(d) + ')' : '—'
const width = (n: number, d: number) => Math.min(100, 100 * rate(n, d)) + '%'
const coefficient = (n: number | null) => n === null ? '—' : n.toFixed(2)
const human = (s: string) => s.replaceAll('_', ' ').replaceAll('-', ' ')
const matches = (query: string, ...values: (string | null | undefined)[]) =>
  !query.trim() || values.some(value => value?.toLowerCase().includes(query.trim().toLowerCase()))

const utcDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const utcFullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
const dateText = (day: string, full = false) =>
  (full ? utcFullDate : utcDate).format(new Date(day))

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className={styles.card}>
      <h2>{title}</h2>
      {note && <p className={styles.note}>{note}</p>}
      {children}
    </section>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>
}

function Stat({ label, value, hint, onClick }: {
  label: string; value: string | number; hint: string; onClick?: () => void
}) {
  const content = (
    <>
      <span className={styles.statLabel}>{label}{onClick && <i aria-hidden>↗</i>}</span>
      <strong>{typeof value === 'number' ? count(value) : value}</strong>
      <small>{hint}</small>
    </>
  )
  return onClick
    ? <button className={styles.stat} type="button" onClick={onClick}>{content}</button>
    : <div className={styles.stat}>{content}</div>
}

function Table({ headers, label, children }: { headers: string[]; label: string; children: ReactNode }) {
  return (
    <div className={styles.table} tabIndex={0} role="region" aria-label={label}>
      <table aria-label={label}>
        <thead><tr>{headers.map(header => <th scope="col" key={header}>{header}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

function Bars({ items, max, tone }: {
  items: { id?: string; label: string; count: number; hint?: string; action?: () => void }[]
  max: number; tone?: Tone
}) {
  return (
    <div className={styles.barRows}>
      {items.map(item => (
        <div className={styles.barRow} key={item.id ?? item.label}>
          <div className={styles.barLabel}>
            {item.action ? <button type="button" onClick={item.action}>{item.label}</button> : <span>{item.label}</span>}
            <strong>{item.hint ?? count(item.count)}</strong>
          </div>
          <div className={styles.track} aria-hidden>
            <i className={tone ? styles[tone] : undefined} style={{ width: width(item.count, max) }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function Trend({ trend, days, generated }: Pick<Overview, 'trend' | 'days' | 'generated'>) {
  const [active, setActive] = useState<string>()
  if (!trend.length) return <Empty>No analyzed results in this window.</Empty>
  const day = 86400000
  const end = Math.floor(new Date(generated).getTime() / day)
  const start = days ? end - days + 1 : Math.min(...trend.map(row => Math.floor(new Date(row.date).getTime() / day)))
  const step = Math.max(1, Math.ceil((end - start + 1) / 30))
  const bins = Array.from({ length: Math.ceil((end - start + 1) / step) }, (_, i) => {
    const first = new Date((start + i * step) * day).toISOString()
    const last = new Date(Math.min(end, start + (i + 1) * step - 1) * day).toISOString()
    return { first, last, count: 0 }
  })
  for (const row of trend) {
    const slot = bins[Math.floor((Math.floor(new Date(row.date).getTime() / day) - start) / step)]
    if (slot) slot.count += row.results
  }
  const peak = Math.max(1, ...bins.map(bin => bin.count))
  return (
    <>
      <div className={styles.chart} aria-label="Analyzed results by UTC date">
        <div className={styles.chartScale} aria-hidden><span>{count(peak)}</span><span>0</span></div>
        <div className={styles.chartBars}>
          {bins.map(bin => {
            const period = bin.first === bin.last ? dateText(bin.first, true) : dateText(bin.first) + ' – ' + dateText(bin.last, true)
            const label = period + ' · ' + count(bin.count) + (bin.count === 1 ? ' result' : ' results')
            return (
              <button key={bin.first} type="button" title={label} aria-label={label}
                aria-pressed={label === active} onClick={() => setActive(label)}
                onFocus={() => setActive(label)} onPointerEnter={() => setActive(label)}>
                <i aria-hidden style={{ height: width(bin.count, peak) }} />
              </button>
            )
          })}
        </div>
        <div className={styles.chartLabels} aria-hidden><span>{dateText(bins[0].first)}</span><span>{dateText(bins[bins.length - 1].last)}</span></div>
      </div>
      <output className={styles.chartReadout}>
        {active || (step === 1 ? 'Daily totals' : step + '-day totals') + ' · UTC · Today is partial'}
      </output>
    </>
  )
}

function OverviewPane({ overview: o, report: d, jump }: Payload & { jump: Jump }) {
  const skipped = d.topics.filter(t => t.skip > 0).sort((a,b) => rate(b.skip,b.exposed) - rate(a.skip,a.exposed) || b.exposed - a.exposed)
  const topics = d.topics.filter(t => t.unsure > 0).sort((a, b) => rate(b.unsure, b.exposed) - rate(a.unsure, a.exposed) || b.exposed - a.exposed)
  const exposed = d.topics.reduce((total, t) => total + t.exposed, 0)
  const unsure = d.topics.reduce((total, t) => total + t.unsure, 0)
  return (
    <>
      <div className={styles.stats}>
        <Stat label="Analyzed results" value={o.results} hint="Valid submissions in this selection" onClick={() => jump('quality')} />
        <Stat label="Current drafts" value={o.drafts} hint="Updated in this selection" onClick={() => jump('engagement')} />
        <Stat label="Carried-forward results" value={o.updates} hint="Results with at least one reused answer" onClick={() => jump('quality')} />
        <Stat label="Not sure" value={percent(unsure, exposed)} hint={count(unsure) + ' of ' + count(exposed) + ' recorded question outcomes'} onClick={() => jump('questions', {metric:'unsure'})} />
      </div>
      <div className={styles.split}>
        <Card title="Results over time" note="Analyzed submissions by creation date for the selected edition.">
          <Trend key={o.edition + o.days + o.generated} trend={o.trend} days={o.days} generated={o.generated} />
        </Card>
        <Card title="Skips by topic" note="Share of recorded outcomes explicitly skipped. Select a topic to see its most skipped questions.">
          {skipped.length
            ? <Bars max={1} items={skipped.slice(0, 6).map(t => ({ label: t.name, count: rate(t.skip, t.exposed), hint: ratio(t.skip, t.exposed), action: () => jump('questions', { topic: t.id, metric: 'skip' }) }))} />
            : <Empty>No skips in this selection.</Empty>}
        </Card>
      </div>
      <div className={styles.split}>
        <Card title="Uncertainty by topic" note="Share of recorded question outcomes marked “Not sure”. Select a topic to inspect its questions.">
          {topics.length
            ? <Bars max={1} tone="violet" items={topics.slice(0, 6).map(t => ({ label: t.name, count: rate(t.unsure, t.exposed), hint: ratio(t.unsure, t.exposed), action: () => jump('questions', { topic: t.id }) }))} />
            : <Empty>No uncertainty outcomes in this selection.</Empty>}
        </Card>
      <Card title="Edition coverage" note="Matching result and current draft records in this date range, before validation and sampling.">
        <Table label="Edition coverage" headers={['Edition', 'Result records', 'Draft records']}>
          {o.editions.map(e => <tr className={e.edition === o.edition ? styles.selected : undefined} key={e.edition}>
            <td>{adminEditions.find(({ id }) => id === e.edition)?.label ?? e.edition}</td><td>{count(e.results)}</td><td>{count(e.drafts)}</td>
          </tr>)}
        </Table>
      </Card>
      </div>
    </>
  )
}

function EngagementPane({ overview: o, report: d, jump }: Payload & { jump: Jump }) {
  const e = o.engagement
  return (
    <>
      <div className={styles.stats}>
        <Stat label="Tracked starts" value={e.starts} hint={'First observed draft saves since ' + dateText(e.since, true)} />
        <Stat label="Tracked completion" value={percent(e.completed, e.starts)} hint={count(e.completed) + ' completed of ' + count(e.starts) + ' starts'} />
        <Stat label="Idle open surveys" value={e.stale} hint="Open for at least 7 days since last activity" />
        <Stat label="Median active time" value={e.medianMinutes === null ? '—' : e.medianMinutes.toFixed(1) + ' min'} hint={count(e.timed) + ' completed surveys with tracked active time'} />
      </div>
      <div className={styles.split}>
        <Card title="Draft progress" note="Current drafts by share of their applicable route answered.">
          {o.draftStages.some(s => s.count > 0) ? <Bars max={o.drafts} tone="teal" items={o.draftStages} />
            : <Empty>No draft progress in this selection.</Empty>}
        </Card>
        <Card title="Where idle drafts pause" note="First remaining topic for drafts idle 7 days or longer. This indicates where an unfinished draft could resume.">
          {o.topics.length ? <Bars max={Math.max(1, ...o.topics.map(t => t.count))} tone="violet" items={o.topics.map(t => {
            const topic = d.topics.find(row => row.name === t.name || row.id === t.name)
            return { label: topic?.name ?? t.name, count: t.count, action: topic ? () => jump('questions', { topic: topic.id }) : undefined }
          })} /> : <Empty>No idle draft topics in this selection.</Empty>}
        </Card>
      </div>
      <Card title="Tracked activity" note="Activity in the selected start cohort. Active time uses consecutive saves less than five minutes apart.">
        <div className={styles.auditRow}><span>Recently active open surveys</span><strong>{count(e.active)}</strong></div>
        <div className={styles.auditRow}><span>Discarded surveys</span><strong>{count(e.discarded)}</strong></div>
        <div className={styles.auditRow}><span>Breaks</span><strong>{count(e.breaks)}</strong></div>
        <div className={styles.auditRow}><span>Edits</span><strong>{count(e.edits)}</strong></div>
      </Card>
      <Card title="Topic engagement" note="Counts sum question slots across completed submissions. Eligible counts follow the question route. Select a topic to inspect its questions.">
        <TopicTable topics={d.topics} jump={jump} />
      </Card>
    </>
  )
}

function TopicTable({ topics, jump }: { topics: Topic[]; jump: Jump }) {
  if (!topics.length) return <Empty>No topics for this edition.</Empty>
  return (
    <Table label="Topic engagement" headers={['Topic', 'Results', 'Eligible slots', 'Recorded slots', 'Answered', 'Skipped', 'Not sure', 'Carried']}>
      {topics.map(t => <tr key={t.id}>
        <td><button className={styles.link} type="button" onClick={() => jump('questions', { topic: t.id })}>{t.name}</button></td>
        <td>{count(t.respondents)}</td><td>{count(t.eligible)}</td><td>{count(t.exposed)}</td><td>{count(t.answered)}</td>
        <td>{ratio(t.skip, t.exposed)}</td><td>{ratio(t.unsure, t.exposed)}</td><td>{count(t.carried)}</td>
      </tr>)}
    </Table>
  )
}

function QuestionDetail({ q, topic, close, openBand }: {
  q: Question; topic: string; close: () => void; openBand?: () => void
}) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => { panel.current?.focus() }, [q.id])
  return (
    <section ref={panel} tabIndex={-1} className={styles.detail} aria-label="Selected question">
      <div className={styles.detailHead}>
        <div><span className={styles.chip}>{topic} · {q.id}</span>{q.lead && <p className={styles.note}>{q.lead}</p>}<h3>{q.stem}</h3></div>
        <button className={styles.secondary} type="button" onClick={close}>Close</button>
      </div>
      <dl className={styles.metadata}>
        {([
          ['Eligible', q.eligible], ['Recorded', q.exposed], ['Answered', q.answered],
          ['Skipped', q.skip], ['Not sure', q.unsure], ['Carried', q.carried],
        ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd><strong>{value === undefined ? '—' : count(value)}</strong></dd></div>)}
      </dl>
      <p className={styles.note}>{q.multi ? 'Multiple selections are possible. Option rates use answered records and can total over 100%.' : 'Option rates use answered records.'}</p>
      {q.options.length
        ? <Bars max={q.answered} items={q.options.map(option => ({ id: option.id, label: option.label, count: option.count, hint: ratio(option.count, q.answered) }))} />
        : <Empty>No answer options are defined for this item.</Empty>}
      {openBand && <button className={styles.detailLink} type="button" onClick={openBand}>View the associated band →</button>}
    </section>
  )
}

const pageSize = 30
function PageFooter({ page, size = pageSize, total, onPage }: { page: number; size?: number; total: number; onPage: (page: number) => void }) {
  return (
    <div className={styles.tableFooter}>
      <span>{count(Math.min(page * size + 1, total))}–{count(Math.min((page + 1) * size, total))} of {count(total)}</span>
      {total > size && <div className={styles.pages}>
        <button className={styles.secondary} type="button" disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</button>
        <button className={styles.secondary} type="button" disabled={(page + 1) * size >= total} onClick={() => onPage(page + 1)}>Next</button>
      </div>}
    </div>
  )
}

function QuestionsPane({ report: d, topic, selected, jump, metric }: { metric?: string; report: Report; topic: string; selected: string; jump: Jump }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(topic)
  const [sort, setSort] = useState(metric ?? (topic ? 'unsure' : 'exposed'))
  const [page, setPage] = useState(0)
  const [question, setQuestion] = useState(selected)
  const topicName = (id: string) => d.topics.find(t => t.id === id)?.name ?? id
  const byMetric = (q: Question) => sort === 'exposed' ? q.exposed : rate(sort === 'skip' ? q.skip : q.unsure, q.exposed)
  const filtered = d.questions
    .filter(q => (!category || q.topic === category) && matches(query, q.id, q.stem, q.lead, topicName(q.topic)))
    .sort((a, b) => sort === 'bank' ? 0 : byMetric(b) - byMetric(a) || b.exposed - a.exposed)
  const detail = d.questions.find(q => q.id === question)
  const visiblePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1))
  return (
    <Card title="Question diagnostics" note="Recorded outcomes include answers, skips and “Not sure”. Route eligibility provides a separate denominator.">
      <div className={styles.controls}>
        <label className={styles.search}>Search questions<input type="search" value={query} placeholder="Question text or ID" onChange={event => { setQuery(event.target.value); setPage(0) }} /></label>
        <label>Topic<select value={category} onChange={event => { setCategory(event.target.value); setPage(0) }}>
          <option value="">All topics</option>{d.topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select></label>
        <label>Sort by<select value={sort} onChange={event => { setSort(event.target.value); setPage(0) }}>
          <option value="exposed">Most recorded</option><option value="unsure">Highest not-sure rate</option>
          <option value="skip">Highest skip rate</option><option value="bank">Bank order</option>
        </select></label>
      </div>
      {detail && <QuestionDetail q={detail} topic={topicName(detail.topic)} close={() => setQuestion('')}
        openBand={d.bands.some(b => b.slot === detail.id) ? () => jump('bands', { question: detail.id }) : undefined} />}
      {filtered.length ? <>
        <Table label="Question diagnostics" headers={['Question', 'Recorded', 'Answered', 'Skipped', 'Not sure', 'Carried']}>
          {filtered.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize).map(q =>
            <tr key={q.id} className={q.id === question ? styles.selected : undefined}>
              <td>
                <button className={styles.link} type="button" aria-expanded={q.id === question} onClick={() => setQuestion(q.id === question ? '' : q.id)}>{q.stem}</button>
                <br /><small>{topicName(q.topic)} · {q.id}</small>
              </td>
              <td>{count(q.exposed)}{q.eligible !== undefined && <><br /><small>{count(q.eligible)} eligible</small></>}</td>
              <td>{count(q.answered)}</td><td>{ratio(q.skip, q.exposed)}</td><td>{ratio(q.unsure, q.exposed)}</td><td>{count(q.carried)}</td>
            </tr>
          )}
        </Table>
        <PageFooter page={visiblePage} total={filtered.length} onPage={setPage} />
      </> : <Empty>No questions match these filters.</Empty>}
    </Card>
  )
}

function BandsPane({ report: d, initialQuery, jump }: { report: Report; initialQuery: string; jump: Jump }) {
  const [query, setQuery] = useState(initialQuery)
  const [page, setPage] = useState(0)
  const filtered = d.bands.filter(b => matches(query, b.id, b.slot, b.name, b.topic))
  return (
    <Card title="Band distributions" note="Counts by recorded position. The missing categories distinguish skip, uncertainty, route and off-scale outcomes.">
      <div className={styles.controls}><label className={styles.search}>Search bands<input type="search" value={query} placeholder="Band, topic or source question" onChange={event => { setQuery(event.target.value); setPage(0) }} /></label></div>
      {filtered.length ? <>
        <div className={styles.bandGrid}>
          {filtered.slice(page * pageSize, (page + 1) * pageSize).map(b => {
            const positions = b.positions.map(p => ({ id: String(p.value), label: p.label, count: p.count, hint: ratio(p.count, b.observed) }))
            const topic = d.topics.find(t => t.id === b.topic)?.name ?? b.topic
            return (
              <details className={styles.bandTile} key={b.id} open={initialQuery && filtered.length === 1 ? true : undefined}>
                <summary className={styles.summary}>{b.name}</summary>
                <p className={styles.note}>{topic} · {count(b.observed)} positioned · {count(b.missing)} missing</p>
                {b.multi && <p className={styles.note}>A result can contribute several selections.</p>}
                <Bars max={b.observed} tone="teal" items={positions} />
                <dl className={styles.metadata}>
                  <div><dt>Neutral</dt><dd><strong>{count(b.neutral)}</strong></dd></div>
                  <div><dt>Skipped</dt><dd><strong>{count(b.skip)}</strong></dd></div>
                  <div><dt>Not sure</dt><dd><strong>{count(b.unsure)}</strong></dd></div>
                  <div><dt>Not asked</dt><dd><strong>{count(b.notAsked)}</strong></dd></div>
                  <div><dt>Off-scale</dt><dd><strong>{count(b.offscale)}</strong></dd></div>
                </dl>
                {b.slot && <button className={styles.detailLink} type="button" onClick={() => jump('questions', { question: b.slot })}>Open source question →</button>}
              </details>
            )
          })}
        </div>
        <PageFooter page={page} total={filtered.length} onPage={setPage} />
      </> : <Empty>No bands match this search.</Empty>}
    </Card>
  )
}

const rawGrades = ['full', 'qualified', 'scoped', 'shared', 'hidden', 'missing'] as const
const gradeName = (grade: string) => grade === 'conflict' ? 'In conflict' : grade[0].toUpperCase() + grade.slice(1)

function Flags({ flags }: { flags: Record<string, number> }) {
  const list = Object.entries(flags).filter(([, n]) => n > 0)
  return list.length ? <div className={styles.flags}>
    {list.map(([flag, n]) => <span className={styles.chip} key={flag}>{human(flag)} · {count(n)}</span>)}
  </div> : <span>—</span>
}

function ProfilesPane({ report: d, jump }: { report: Report; jump: Jump }) {
  const [query, setQuery] = useState('')
  const [gradeView, setGradeView] = useState<'raw' | 'displayed'>('displayed')
  const [page, setPage] = useState(0)
  const profiles = d.profiles.filter(p => matches(query, p.id, p.name))
  const [selected, setSelected] = useState('')
  const detail = d.profiles.find(p => p.id === selected)
  // The report names the grades its edition can show.
  const grades = Object.keys(d.profiles[0]?.displayed ?? {}) as (keyof Report['profiles'][number]['displayed'])[]
  const source = (id: string) => <button className={styles.link} type="button" onClick={() => jump('questions', { question: id })} title={d.questions.find(q => q.id === id)?.stem}>{id}</button>
  return (
    <>
      <Card title="Profile grades" note="Distribution of each profile’s grade before and after display rules. Changed counts compare both grades for the same result.">
        <div className={styles.controls}>
          <label className={styles.search}>Search profiles<input type="search" value={query} placeholder="Profile name or ID" onChange={event => { setQuery(event.target.value); setPage(0) }} /></label>
          <label>Grade<select value={gradeView} onChange={event => setGradeView(event.target.value === 'raw' ? 'raw' : 'displayed')}>
            <option value="displayed">Displayed grade</option><option value="raw">Raw grade</option>
          </select></label>
        </div>
        {detail && <section className={styles.detail} aria-label="Grade transitions">
          <div className={styles.detailHead}>
            <h3>{detail.name} grade transitions</h3>
            <button className={styles.secondary} type="button" onClick={() => setSelected('')}>Close</button>
          </div>
          <p className={styles.note}>Rows are raw grades. Columns are displayed grades.</p>
          <Table label="Raw to displayed grade transitions" headers={['Raw grade', ...grades.map(grade => grade === 'conflict' ? 'in conflict' : grade)]}>
            {rawGrades.map(grade => <tr key={grade}><td>{grade}</td>{grades.map(to => <td key={to}>{count(detail.transitions[grade][to] ?? 0)}</td>)}</tr>)}
          </Table>
        </section>}
        {profiles.length ? <>
          <Table label="Profile grades" headers={['Profile', ...grades.map(gradeName), 'Changed', 'Flags']}>
            {profiles.slice(page * pageSize, (page + 1) * pageSize).map(p => <tr key={p.id}>
              <td><button type="button" className={styles.link} onClick={() => setSelected(p.id === selected ? '' : p.id)} aria-expanded={p.id === selected}>{p.name}</button><br /><small>{p.id}</small></td>
              {grades.map(grade => <td key={grade}>{count(p[gradeView][grade] ?? 0)}</td>)}
              <td>{count(p.changed)}</td><td className={styles.wrapCell}><Flags flags={p.flags} /></td>
            </tr>)}
          </Table>
          <PageFooter page={page} total={profiles.length} onPage={setPage} />
        </> : <Empty>No profiles match this search.</Empty>}
      </Card>
      <Card title="Conflict and scope checks" note="Trigger rates use results with substantive evidence on both sides. Each check has its own denominator.">
        {d.conflicts.length ? <Table label="Conflict and scope checks" headers={['Check', 'Kind', 'Triggered', 'Flags']}>
          {d.conflicts.map((c, i) => <tr key={c.left + c.right + c.kind + i}>
            <td>{source(c.left)} × {source(c.right)}<br /><small>{c.note}</small></td>
            <td>{human(c.kind)}</td><td>{ratio(c.count, c.n)}</td>
            <td className={styles.wrapCell}><Flags flags={c.flags} /></td>
          </tr>)}
        </Table> : <Empty>No checks available for this edition.</Empty>}
      </Card>
    </>
  )
}

const measurementViews = [
  ['agreement', 'Pair agreement'],
  ['discrimination', 'Discrimination'],
  ['redundancy', 'Redundancy'],
] as const

type Measure = typeof measurementViews[number][0]

function MeasurementPane({ report: d, jump }: { report: Report; jump: Jump }) {
  const [view, setView] = useState<Measure>('agreement')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [withEstimates, setWithEstimates] = useState(false)
  const m = d.measurement
  const byId = new Map(d.questions.map(q => [q.id, q]))
  const searched = (...ids: string[]) => ids.some(id => matches(query, id, byId.get(id)?.stem))
  const link = (id: string) => (
    <button className={styles.link} type="button" onClick={() => jump('questions', { question: id })} title={byId.get(id)?.stem}>{id}</button>
  )
  const pair = (left: string, right: string) => <>{link(left)} × {link(right)}</>
  let table: ReactNode
  let total: number
  if (view === 'agreement') {
    const rows = m.agreement.filter(row => searched(row.left, row.right) && (!withEstimates || row.agreement !== null || row.kappa !== null))
    total = rows.length
    table = <Table label="Pair agreement" headers={['Question pair', 'Paired n', 'Agreement', 'Cohen’s κ']}>
      {rows.slice(page * pageSize, (page + 1) * pageSize).map(row => <tr key={row.left + row.right}>
        <td>{pair(row.left, row.right)}</td><td>{count(row.n)}</td>
        <td>{row.agreement === null ? '—' : percent(row.agreement, 1)}</td><td>{coefficient(row.kappa)}</td>
      </tr>)}
    </Table>
  } else if (view === 'discrimination') {
    const rows = m.discrimination.filter(row => searched(row.id) && (!withEstimates || row.spread !== null || row.association !== null))
    total = rows.length
    table = <Table label="Question discrimination" headers={['Question', 'Answer n', 'Option spread', 'Strongest adjusted V', 'Eligible peers']}>
      {rows.slice(page * pageSize, (page + 1) * pageSize).map(row => <tr key={row.id}>
        <td>{link(row.id)}<br /><small>{byId.get(row.id)?.stem}</small></td><td>{count(row.n)}</td>
        <td>{coefficient(row.spread)}</td><td>{coefficient(row.association)}</td><td>{count(row.peers)}</td>
      </tr>)}
    </Table>
  } else {
    const rows = m.redundancy.filter(row => searched(row.left, row.right) && (!withEstimates || row.association !== null))
      .sort((a, b) => (b.association ?? -1) - (a.association ?? -1) || b.n - a.n)
    total = rows.length
    table = <Table label="Question redundancy" headers={['Question pair', 'Paired n', 'Adjusted Cramér’s V']}>
      {rows.slice(page * pageSize, (page + 1) * pageSize).map(row => <tr key={row.left + row.right}>
        <td>{pair(row.left, row.right)}</td><td>{count(row.n)}</td><td>{coefficient(row.association)}</td>
      </tr>)}
    </Table>
  }
  const descriptions = {
    agreement: 'Agreement and chance-adjusted agreement across paired situations, using fresh, substantive responses on both questions.',
    discrimination: 'Option spread describes diversity in fresh answers. Adjusted Cramér’s V shows the strongest eligible association with a same-topic peer.',
    redundancy: 'Bias-adjusted Cramér’s V for eligible single-choice pairs within the same topic. It measures association between categorical answers.',
  }
  return (
    <Card title="Measurement diagnostics" note={'Exploratory estimates appear with at least ' + count(m.minimumSample) + ' eligible responses and sufficient variation. Select a question ID for its response distribution.'}>
      <div className={styles.controls}>
        <label>Diagnostic<select value={view} onChange={event => { setView(event.target.value as Measure); setPage(0) }}>
          {measurementViews.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
        </select></label>
        <label className={styles.search}>Search questions<input type="search" placeholder="Question text or ID" value={query} onChange={event => { setQuery(event.target.value); setPage(0) }} /></label>
        <label className={styles.check}><input type="checkbox" checked={withEstimates} onChange={event => { setWithEstimates(event.target.checked); setPage(0) }} /> Estimates only</label>
      </div>
      <p className={styles.note}>{descriptions[view]}</p>
      {total ? <>{table}<PageFooter page={page} total={total} onPage={setPage} /></> : <Empty>No matching diagnostics in this selection.</Empty>}
    </Card>
  )
}

function SharingPane({ overview: o }: { overview: Overview }) {
  const s = o.sharing
  return (
    <>
      <div className={styles.stats}>
        <Stat label="Live genome links" value={s.live} hint="Current across all editions" />
        <Stat label="Active account friends" value={s.friends} hint="Current across all editions" />
        <Stat label="Links created or rotated" value={s.created} hint="Tracked events in this date range" />
        <Stat label="Friends added" value={s.added} hint="Tracked account saves in this date range" />
      </div>
      <Card title="Sharing activity" note="Tracked events across all editions since instrumentation began. Guest friend saves are local and unavailable to this report.">
        <div className={styles.auditRow}><span>Links created or rotated</span><strong>{count(s.created)}</strong></div>
        <div className={styles.auditRow}><span>Links revoked</span><strong>{count(s.revoked)}</strong></div>
        <div className={styles.auditRow}><span>Friends added to accounts</span><strong>{count(s.added)}</strong></div>
      </Card>
    </>
  )
}

function QualityPane({ overview: o, report: d }: Payload) {
  const fresh = d.questions.reduce((total, q) => total + q.exposed - q.carried, 0)
  const carried = d.questions.reduce((total, q) => total + q.carried, 0)
  return (
    <>
      <div className={styles.stats}>
        <Stat label="Analyzed results" value={o.results} hint="Valid rows in the selected edition and date range" />
        <Stat label="Test records excluded" value={o.excluded} hint="Marked test results and drafts" />
        <Stat label="Invalid records" value={o.invalid} hint="Results or drafts rejected by validation" />
        <Stat label="Results with carry" value={o.updates} hint="At least one answer reused from an earlier result" />
      </div>
      <div className={styles.split}>
        <Card title="Question evidence" note="Recorded outcomes across the questions belonging to the selected edition.">
          <div className={styles.auditRow}><span>Fresh recorded outcomes</span><strong>{count(fresh)}</strong></div>
          <div className={styles.auditRow}><span>Carried-forward outcomes</span><strong>{count(carried)}</strong></div>
          <div className={styles.auditRow}><span>Bank questions</span><strong>{count(d.questions.length)}</strong></div>
        </Card>
        <Card title="Sample scope" note="Data availability and denominators for the current selection.">
          <div className={styles.auditRow}><span>Sample cap</span><strong>{o.limited ? 'Recent records capped' : 'Full matching window'}</strong></div>
          <div className={styles.auditRow}><span>Minimum eligible measurement n</span><strong>{count(d.measurement.minimumSample)}</strong></div>
          <div className={styles.auditRow}><span>Survey activity retention</span><strong>{count(o.engagement.retentionDays)} days</strong></div>
        </Card>
      </div>
    </>
  )
}

export default function D8Dashboard({ initialTab = 'overview' }: { initialTab?: 'engagement' | 'measurement' | 'overview' }) {
  const { user, isAdmin, loading } = useAuth()
  const router = useRouter()
  const allowed = !!user && isAdmin
  const [view, setView] = useState<Tab>(initialTab)
  const [target, setTarget] = useState<{ topic?: string; question?: string; metric?: string }>({})
  const [days, setDays] = useState('0')
  const [edition, setEdition] = useState<string>(newest)
  const [refresh, setRefresh] = useState(0)
  const [state, setState] = useState<{ key: string; data?: Payload; error?: string }>()
  const requestKey = [edition, days, refresh, user?.id].join('/')
  const data = state?.key === requestKey ? state.data : undefined
  const error = state?.key === requestKey ? state.error : undefined
  const pending = !data && !error

  useEffect(() => {
    if (loading) return
    if (!allowed) {
      router.replace('/')
      return
    }
    const controller = new AbortController()
    fetch('/api/admin/d8?' + new URLSearchParams({ days, edition }), { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const body = await response.json()
        if (!response.ok) throw new Error(body.error || 'D8 analytics is unavailable.')
        if (!controller.signal.aborted) setState({ key: requestKey, data: body })
      })
      .catch(cause => {
        if (!controller.signal.aborted) setState({ key: requestKey, error: cause instanceof Error ? cause.message : 'D8 analytics is unavailable.' })
      })
    return () => controller.abort()
  }, [allowed, days, edition, loading, requestKey, router])

  if (loading || !allowed) return null

  const jump: Jump = (tab, nextTarget = {}) => {
    setView(tab)
    setTarget(nextTarget)
    if (nextTarget.topic || nextTarget.question) window.scrollTo(0, 0)
  }
  const tabContent = data && {
    overview: <OverviewPane {...data} jump={jump} />,
    engagement: <EngagementPane {...data} jump={jump} />,
    questions: <QuestionsPane metric={target.metric} key={edition + (target.metric ?? "") + (target.topic ?? '') + (target.question ?? '')} report={data.report} topic={target.topic ?? ''} selected={target.question ?? ''} jump={jump} />,
    bands: <BandsPane key={edition + (target.question ?? '')} report={data.report} initialQuery={target.question ?? ''} jump={jump} />,
    profiles: <ProfilesPane report={data.report} jump={jump} />,
    measurement: <MeasurementPane report={data.report} jump={jump} />,
    sharing: <SharingPane overview={data.overview} />,
    quality: <QualityPane {...data} />,
  }[view]

  return (
    <main className={'paper ' + styles.root}>
      <div className={styles.wrap}>
        <AdminHeading active="Analytics" />
        <nav className={styles.navigation} aria-label="D8 analytics views">
          {tabs.map(([id, label]) => <button type="button" key={id} aria-current={view === id ? 'page' : undefined}
            onClick={() => jump(id)}>{label}</button>)}
        </nav>
        <div className={styles.toolbar}>
          <label>Edition<select value={edition} onChange={event => { setEdition(event.target.value); setTarget({}) }}>
            {adminEditions.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}
          </select></label>
          <label>Date range<select value={days} onChange={event => setDays(event.target.value)}>
            <option value="0">All time</option><option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option><option value="90">Last 90 days</option>
          </select></label>
          <button type="button" className={styles.secondary} onClick={() => setRefresh(i => i + 1)} disabled={pending}>Refresh</button>
          {data && <p className={styles.stamp}>Updated {new Date(data.overview.generated).toLocaleString()}</p>}
        </div>
        {pending && <div className={styles.loading}><p className={styles.note} role="status">Loading analytics…</p></div>}
        {error && <div className={styles.notice + ' ' + styles.error} role="alert"><strong>Analytics unavailable</strong><span>{error}</span><button className={styles.secondary} type="button" onClick={() => setRefresh(i => i + 1)}>Retry</button></div>}
        {data && <>
          {data.report.total < data.report.measurement.minimumSample && (
            <div className={styles.notice} role="status">
              <strong>{data.report.total ? 'Small sample' : 'No analyzed results'}</strong>
              <span>{data.report.total ? count(data.report.total) + ' results in this selection. Treat descriptive rankings as preliminary.' : 'Choose another edition or a wider date range to check for results.'}</span>
            </div>
          )}
          {data.overview.limited && <p className={styles.notice}>This selection exceeded a sample cap. Result and draft diagnostics use the most recent records sampled.</p>}
          {tabContent}
        </>}
        <Link className={styles.link} href="/admin/reports">Archived survey reports ↗</Link>
      </div>
    </main>
  )
}
