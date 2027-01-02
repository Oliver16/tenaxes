// The full rules for one profile, issue stance or finding. Every sentence about a rule is filled from the scorer's tables.
import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { criteria, criteriaFor, pathTo, published, type Belief } from '@/lib/d8/criteria'
import { editionOf, newest } from '@/lib/d8/edition'
import { page } from '@/lib/seo'
import { Lines } from '../../Lines'
import '../../methodology.css'

type Props = { params: { slug: string } }
export const dynamicParams = false
export const generateStaticParams = () => published ? criteria().map(({ slug }) => ({ slug })) : []

export function generateMetadata({ params }: Props) {
  const p = published && criteriaFor(params.slug)
  return p ? page(pathTo(p), `${p.name}: what it takes to match | Polyaxis`, `The beliefs, answers and rule-outs Polyaxis uses to decide whether someone matches ${p.name}, with sources.`) : {}
}

const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const stop = (s: string) => (/[.?!]$/.test(s) ? s : s + '.')
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
/** What a closed list holds. */
const show = (n: number, one: string) => (n === 1 ? 'Show the ' + one : `Show all ${count(n, one)}`)
const count = (n: number, one: string, many = one + 's') => `${words[n] ?? n} ${n === 1 ? one : many}`

function Entry({ family, contrary }: { family: Belief[]; contrary?: boolean }) {
  return <>{family.map((b, i) => (
    <div className="rule" key={b.id}>
      <h3>{i > 0 && <small>The same belief, read another way</small>}{b.claim}</h3>
      {b.neverOpen && <p>If this is left open, there is no match, not even a qualified one.</p>}
      <p className="side">{contrary ? 'You hold it if you answer' : 'Supported by'}</p><Lines lines={b.support} />
      {b.oppose.length > 0 ? <><p className="side">{contrary ? 'You reject it if you answer' : 'Rejected by'}</p><Lines lines={b.oppose} /></>
        : !contrary && <p>No answer counts as rejecting it. Someone who rejects it is shown it as open.</p>}
      {b.sources.length > 0 && <p className="from">Checked against {stop(b.sources.join('; '))}</p>}
    </div>
  ))}</>
}

export default function ProfileCriteria({ params }: Props) {
  const p = published ? criteriaFor(params.slug) : undefined
  if (!p) notFound()
  const all = criteria(), link = (id: string) => { const o = all.find(c => c.id === id)!; return <Link href={pathTo(o)}>{o.name}</Link> }
  const stance = p.kind === 'Issue stance' || p.kind === 'Personal belief', finding = p.group === 'finding'
  const rules = (kind: 'blocks' | 'limits' | 'confirm') => p.rules.filter(r => r.kind === kind)
  const pairs = p.relations.filter(r => ['generated', 'exception', 'stance'].includes(r.status)), mixes = p.relations.filter(r => r.status === 'mix'), never = p.relations.filter(r => r.status === 'impossible')
  const half = p.common.filter(b => b.strength === 'partial').length

  const parts: [id: string, title: string, body: ReactNode][] = []
  if (finding) {
    parts.push(['shown', 'When it shows', <>
      <p>This is a finding, never a match. It can only appear as a narrow finding{p.says ? <>, and it says: “{p.says}”</> : '.'}</p>
      {p.finding.length > 0 && <><p className="side">Shown by any one of these</p><Lines lines={p.finding} /></>}
      {p.irreducible.length > 0 && <p>It shows when your answers support {p.irreducible.length === 1 ? 'the belief' : 'the beliefs'} below and reject none of them.</p>}
    </>])
  } else parts.push(['needs', 'What a full match needs', <>
    <ul>
      <li>{p.irreducible.length === 1 ? 'Its one defining belief supported.' : p.irreducible.length === 2 ? 'Both defining beliefs supported.' : `All ${count(p.irreducible.length, 'defining belief')} supported.`} Rejecting {p.irreducible.length === 1 ? 'it' : 'one'}, or answering both ways on {p.irreducible.length === 1 ? 'it' : 'one'}, ends the match.</li>
      {p.usual.length > 0 && <li>{p.usual.length === 1 ? 'Its one usual case not rejected. Leaving it open costs nothing.' : p.usual.length === 2 ? 'Neither of its two usual cases rejected. Leaving one open costs nothing.' : `None of its ${count(p.usual.length, 'usual case')} rejected. Leaving one open costs nothing.`}</li>}
      {p.contrary.length > 0 && <li>No contradictory belief held. {p.contrary.length === 1 ? 'One is listed' : `${cap(words[p.contrary.length] ?? String(p.contrary.length))} are listed`} below.</li>}
      {p.tradition && <li>Enough of its common beliefs: at least 25% supported, by weight, of those you were asked about; at least 60% of the settled weight in favor; and support from two questions beyond its defining beliefs and usual cases.</li>}
      <li>At least three separate answers behind the match.</li>
      {p.deciding.length > 0 && <li>A listed answer to {p.deciding.length === 1 ? 'its deciding question' : `each of its ${words[p.deciding.length] ?? p.deciding.length} deciding questions`}.</li>}
      {rules('confirm').length > 0 && <li>No answer that departs from {rules('confirm').length === 1 ? 'the one a holder would give' : 'those a holder would give'} to the expected {rules('confirm').length === 1 ? 'question' : 'questions'} below.</li>}
      {rules('limits').length + rules('blocks').length > 0 && <li>No {[rules('limits').length && 'limit', rules('blocks').length && 'rule-out'].filter(Boolean).join(' or ')} applying. {cap([rules('limits').length && count(rules('limits').length, 'limit'), rules('blocks').length && count(rules('blocks').length, 'rule-out')].filter(Boolean).join(' and '))} {rules('limits').length + rules('blocks').length === 1 ? 'is' : 'are'} listed below.</li>}
      {pairs.length > 0 && <li>No {stance ? 'profile or stance' : 'profile'} that contradicts it fitting your answers as well.</li>}
    </ul>
    <p>With a defining belief left open, the most it can be is a qualified match, and only if you support more of them than you leave open. <Link href="/methodology#grades">How grades are decided</Link></p>
    {p.id === 'CULT.06' && <p>One more rule applies here. If you say ancestry is irrelevant to belonging, it is not a match, whatever your other answers.</p>}
  </>])
  if (p.irreducible.length) parts.push(['defining', p.irreducible.length === 1 ? 'Defining belief' : 'Defining beliefs', <><p>Nobody who rejects {p.irreducible.length === 1 ? 'this' : 'one of these'} could hold the view.</p>{p.irreducible.map(f => <Entry key={f[0].id} family={f} />)}</>])
  if (p.usual.length) parts.push(['usual', 'Usual cases', <><p>Most holders accept these, and some do not. Supporting one counts toward the three answers. Rejecting one leaves a qualified match.</p>{p.usual.map(f => <Entry key={f[0].id} family={f} />)}</>])
  if (p.deciding.length && !finding) parts.push(['deciding', 'Deciding questions', <><p>A full match needs one of the listed answers{p.deciding.length > 1 ? ' from each group' : ''}. Any other answer, or none, leaves it qualified.</p>
    {p.deciding.map((g, i) => <div className="rule" key={i}>{p.deciding.length > 1 && <p className="side">Group {i + 1}</p>}<Lines lines={g.map(t => [t])} /></div>)}</>])
  if (rules('confirm').length && !finding) parts.push(['expected', 'Expected answers', <><p>A holder would usually give these. A different answer leaves a qualified match. Leaving the question open costs nothing.</p>{rules('confirm').map((r, i) => <div className="rule" key={i}><Lines lines={[r.line]} /></div>)}</>])
  if (rules('limits').length && !finding) parts.push(['limits', 'Limits', <><p>Any one of these keeps a full match at qualified.</p><details><summary>{show(rules('limits').length, 'limit')}</summary>{rules('limits').map((r, i) => <div className="rule" key={i}><h3>{r.note}</h3><Lines lines={[r.line]} /></div>)}</details></>])
  if (rules('blocks').length) parts.push(['rule-outs', 'Rule-outs', <><p>{finding ? 'With any one of these, the finding is not shown.' : 'Any one of these leaves at most shared beliefs.'}</p><details><summary>{show(rules('blocks').length, 'rule-out')}</summary>{rules('blocks').map((r, i) => <div className="rule" key={i}><h3>{r.note}</h3><Lines lines={[r.line]} /></div>)}</details></>])
  if (p.contrary.length) parts.push(['contradictory', 'Contradictory beliefs', <><p>The view rejects these. Holding one leaves a qualified match, or no match if a defining belief is open.</p><details><summary>{show(p.contrary.length, 'contradictory belief')}</summary>{p.contrary.map(b => <Entry key={b.id} family={[b]} contrary />)}</details></>])
  if (p.common.length) parts.push(['common', 'Common beliefs', <>
    <p>{p.tradition ? <>These often go with the view and do not define it. They decide the 25% and 60% tests.{half > 0 && <> Those marked ½ are tested only in part and weigh half.</>}</> : 'These often go with the view. They are shown on your card and never change the grade.'}</p>
    <details><summary>{show(p.common.length, 'common belief')}</summary>{p.common.map(b => <div key={b.id}>{p.tradition && b.strength === 'partial' && <p className="half">½</p>}<Entry family={[b]} /></div>)}</details>
  </>])
  if (pairs.length + mixes.length + never.length || p.beside) parts.push(['others', 'Other profiles', <>
    {p.beside && <p>{p.beside.label ? 'Shown beside' : 'Shown as the opposite of'} {link(p.beside.id)}.{p.beside.label && <> The label reads “{p.beside.label}.”</>}</p>}
    {pairs.length > 0 && <><p>These contradict it. If your answers fit both equally well, {stance ? 'both stances move to “In conflict.” Beside a profile, only the stance moves.' : 'neither is counted as a match. An issue stance on this list can be lowered by this profile and never lowers it.'}</p>
      <details><summary>{show(pairs.length, 'contradiction')}</summary><dl className="pairs">{pairs.sort((a, b) => a.name.localeCompare(b.name)).map(r => <div key={r.id}><dt>{link(r.id)}</dt><dd>{r.why}</dd></div>)}</dl></details></>}
    {mixes.map(r => <p key={r.id}><b>Mix with {link(r.id)}.</b> If you fully match both, both are shown as qualified. {r.why}</p>)}
    {never.length > 0 && <p>No set of answers can fully match this and {never.map((r, i) => <span key={r.id}>{i > 0 && (i === never.length - 1 ? ' or ' : ', ')}{link(r.id)}</span>)}, so no rule is needed for {never.length === 1 ? 'that pair' : 'those pairs'}.</p>}
  </>])
  if (p.read.length) parts.push(['sources', 'Sources', <><p>The description and the list of beliefs draw on these. Turning a tradition into a short list of beliefs is our judgment, and so is the choice of answers that show each one.</p>
    <ul>{p.read.map(s => <li key={s.url}>{s.author}, <a href={s.url!} rel="noreferrer">{s.title}</a>{stop(s.year && s.year !== 'n.d.' ? ', ' + s.year : '')} {s.type === 'primary' ? 'Primary text' : 'Scholarly or reference work'}{s.opened ? '.' : ', read only as a search extract.'}</li>)}</ul></>])

  return (
    <main className="paper meth">
      <header>
        <p className="paper-kicker"><Link href="/methodology#criteria">Methodology</Link> / {p.kind}</p>
        <h1>{p.name}</h1>
        <p className="lead">{p.description}</p>
        {p.matchesWhen && <p className="lead">{p.matchesWhen}</p>}
      </header>
      <div className="cols">
        <nav aria-label="On this page"><ol>{parts.map(([id, title]) => <li key={id}><a href={'#' + id}>{title}</a></li>)}</ol></nav>
        <article>
          {parts.map(([id, title, body], i) => <section key={id} id={id} aria-labelledby={id + '-h'}><h2 id={id + '-h'}><span>{i + 1}</span>{title}</h2>{body}</section>)}
          <p className="ends"><Link href="/methodology#criteria">All profiles</Link><Link href="/d8/survey">Start the survey</Link></p>
          <p className="from">Rules for {editionOf(newest).label}. In each list, one item is enough on its own. Answers joined by “and also” are needed together.</p>
        </article>
      </div>
    </main>
  )
}
