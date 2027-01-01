'use client'
import Link from 'next/link'
import { useState } from 'react'
import type { PairStatus, ProfileView } from '@/lib/admin/matching-map'
import { roleNames } from '@/lib/admin/rule-lines'
import { Card, Empty, Table } from '../DashboardParts'
import styles from '../d8-dashboard.module.css'
import { BeliefDraft } from './BeliefDraft'
import m from './matching.module.css'
import { Frame, Lines, Loading, pairPath, Problem, Term, useAdminData, useDrafts } from './shared'

type Belief = ProfileView['beliefs'][number]
export const pairNames: Record<PairStatus, string> = {
  generated: 'Cannot both match', exception: 'Cannot both match, by a written exception', candidate: 'Candidate, not in use',
  impossible: 'No answers can show both', mix: 'Shown together as a mix', none: 'No rule',
  stance: 'Cannot both match. Only the stance is lowered', label: 'Shown beside it with a label', opposite: 'Shown as opposites',
}
const ruleNames = {
  blocks: ['Rules it out', 'Any one of these leaves at most shared beliefs.'],
  limits: ['Limits it', 'Any one of these leaves at most a qualified match.'],
  confirm: ['Needed for a full match', 'A different answer to any of these leaves a qualified match.'],
} as const

export function ProfilePage({ id }: { id: string }) {
  const { ready, data: p, error, reload } = useAdminData<ProfileView>('/api/admin/matching?' + new URLSearchParams({ view: 'profile', id }))
  const drafts = useDrafts()
  const [editing, edit] = useState<Belief>()
  const [notice, notify] = useState('')
  const [all, showAll] = useState(false)
  if (!ready) return null
  const show = (b: Belief) => {
    const open = drafts.open('belief', b.id, id)
    return (
      <article className={m.entry} key={b.id}>
        <div className={m.head}>
          <div>
            <h4>{b.claim}</h4>
            <div className={styles.metadata}>
              <span className={styles.chip}>{roleNames[b.role]}</span>
              {b.neverOpen && <span className={styles.chip + ' ' + m.warn}>Must be supported for any match</span>}
              {b.strength === 'partial' && <span className={styles.chip}>Weighs half</span>}
              {open && <Link className={styles.chip + ' ' + m.warn} href="/admin/drafts">{open.status === 'approved' ? 'Approved draft' : 'Open draft'}</Link>}
              <span className={m.code}>{b.id}</span>
            </div>
            {b.why && <p className={styles.note}>{b.why}</p>}
            {b.sources.length > 0 && <p className={styles.note}>Sources: {b.sources.join('; ')}</p>}
            {b.sharedWith.length > 0 && <p className={styles.note}>Shared with {b.sharedWith.join(', ')}.</p>}
          </div>
          {p?.editable && <button className={styles.secondary} type="button" disabled={!drafts.drafts} onClick={() => { notify(''); edit(b) }}>{open ? 'Edit draft' : 'Edit'}<span className="sr-only"> {b.claim}</span></button>}
        </div>
        <div className={m.sides}>
          <div className={m.side + (b.role === 'contrary' ? ' ' + m.against : '')}><strong>{b.role === 'contrary' ? 'Holds this, so it counts against the profile' : 'Counts for it'}</strong><Lines lines={b.support} /></div>
          <div className={m.side + (b.role === 'contrary' ? '' : ' ' + m.against)}><strong>{b.role === 'contrary' ? 'Rejects this' : 'Counts against it'}</strong>{b.oppose.length ? <Lines lines={b.oppose} /> : <p>No answer counts against it.</p>}</div>
        </div>
      </article>
    )
  }
  const by = (...roles: string[]) => p?.beliefs.filter(b => roles.includes(b.role)) ?? []
  const relations = p?.relations.filter(r => all || r.status !== 'none') ?? []
  return (
    <Frame active="Profiles" back={{ href: '/admin/profiles', label: 'All profiles' }}>
      {error && <Problem text={error} retry={reload} />}
      {drafts.error && <Problem text={drafts.error} retry={drafts.reload} />}
      {!p && !error && <Loading />}
      {notice && <p className={styles.notice} role="status">{notice} <Link className={styles.link} href="/admin/drafts">See drafts</Link></p>}
      {p && <>
        <Card title={p.name}>
          <div className={styles.metadata}>
            <span className={styles.chip}>{p.kind}</span>
            {p.defining > 0 && <span className={styles.chip}>{p.defining} defining beliefs, {p.irreducible} a holder cannot reject</span>}
            {p.group === 'finding' && <span className={styles.chip}>{p.triggers} {p.triggers === 1 ? 'answer shows' : 'answers show'} it</span>}
            <span className={styles.chip}>{p.questions} {p.questions === 1 ? 'question' : 'questions'} behind {p.group === 'finding' ? 'it' : 'them'}</span><span className={m.code}>{p.id}</span>
          </div>
          {p.description && <p className={styles.note}>{p.description}</p>}
          {p.matchesWhen && <p className={styles.note}>{p.matchesWhen}</p>}
          {p.beside && <p className={styles.note}><b>{p.beside.label ? 'Shown beside' : 'Opposite'}:</b> <Link className={styles.link} href={pairPath(id, p.beside.id)}>{p.beside.name}</Link>{p.beside.label && '. Label: “' + p.beside.label + '”'}</p>}
          {p.separating && <p className={styles.note}><b>What sets it apart:</b> {p.separating}</p>}
          {p.sources.length > 0 && <p className={styles.note}><b>Sources:</b> {p.sources.join('; ')}</p>}
          {p.readOnly && <p className={styles.note}>Read-only here. Its source file is converted from proposals kept outside the code, and the next conversion would undo an edit.</p>}
          <p className={styles.note}>In the lists below, each line is one way on its own. Answers joined by “and also” are needed together.</p>
          <Link className={styles.detailLink} href={'/admin/questions?' + new URLSearchParams({ profile: p.id })}>All questions it reads →</Link>
        </Card>
        {p.finding.length > 0 && <Card title="Shown when" note="This is a finding, never a match. Any one line shows it. It has no beliefs to edit.">{p.says && <p className={styles.note}><b>It says:</b> {p.says}</p>}<div className={m.side}><Lines lines={p.finding} /></div></Card>}
        {by('irreducible', 'application').length > 0 && <Card title="Defining beliefs">{by('irreducible', 'application').map(show)}</Card>}
        {(p.rules.length > 0 || p.deciding.length > 0) && <Card title={p.group === 'finding' ? 'What keeps it from showing' : 'Rules that lower the grade'}>
          {(['blocks', 'limits', 'confirm'] as const).map(kind => p.rules.some(r => r.kind === kind) && <section key={kind}>
            <h3 className={m.group}>{ruleNames[kind][0]}</h3><p className={styles.note}>{p.group === 'finding' && kind === 'blocks' ? 'With any one of these, the finding is not shown.' : ruleNames[kind][1]}</p>
            {p.rules.filter(r => r.kind === kind).map((r, i) => <div className={m.entry + ' ' + m.side} key={i}>{r.note}<Lines lines={[r.line]} /></div>)}
          </section>)}
          {p.deciding.length > 0 && <section><h3 className={m.group}>Deciding questions</h3><p className={styles.note}>A full match needs one answer from every group.</p>
            {p.deciding.map((group, i) => <div className={m.entry + ' ' + m.side} key={i}><strong>Group {i + 1}, any one of</strong><Lines lines={group.map(t => [t])} /></div>)}</section>}
        </Card>}
        {(['common', 'contrary'] as const).map(role => by(role).length > 0 && <details className={styles.card} key={role}>
          <summary className={styles.summary}>{role === 'common' ? 'Usual cases' : 'Beliefs that count against it'} ({by(role).length})</summary>{by(role).map(show)}
        </details>)}
        {p.checks.length > 0 && <Card title="Automatic checks" note="The checks that every build of the scorer runs, for this one.">
          {p.checks.map(c => <div className={styles.auditRow} key={c.name}><span>{c.name}{c.detail && <><br /><small>{c.detail}</small></>}</span>
            <strong className={styles.chip + ' ' + (c.state === 'pass' ? m.pass : c.state === 'fail' ? m.fail : m.warn)}>{c.state === 'pass' ? 'Pass' : c.state === 'fail' ? 'Fail' : 'Excepted'}</strong></div>)}
        </Card>}
        <Card title="Other profiles and stances" note="“In conflict on” counts questions where one way of holding a defining belief of one profile goes against the other. “Shared” counts questions where one answer is for a defining belief of both.">
          <div className={styles.controls}><label className={styles.check}><input type="checkbox" checked={all} onChange={e => showAll(e.target.checked)} /> Include pairs with no rule</label></div>
          {relations.length ? <Table label="Other profiles" headers={['Profile', 'Rule', 'In conflict on', 'Shared']}>
            {relations.map(r => <tr key={r.id}><td><Link className={styles.link} href={pairPath(id, r.id)}>{r.name}</Link></td>
              <td className={styles.wrapCell}>{pairNames[r.status]}{r.why && <><br /><small>{r.why}</small></>}</td><td>{r.conflict}</td><td>{r.shared}</td></tr>)}
          </Table> : <Empty>No rule pairs this profile with another.</Empty>}
        </Card>
      </>}
      {editing && p && <BeliefDraft profile={p} belief={editing} draft={drafts.open('belief', editing.id, id)} close={() => edit(undefined)}
        saved={() => { edit(undefined); drafts.reload(); notify('Saved as a draft. The survey and its scoring are unchanged.') }} />}
    </Frame>
  )
}
