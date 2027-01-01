'use client'
import Link from 'next/link'
import { useState } from 'react'
import type { QuestionView } from '@/lib/admin/matching-map'
import { Card, Empty } from '../DashboardParts'
import styles from '../d8-dashboard.module.css'
import m from './matching.module.css'
import { QuestionDraft } from './QuestionDraft'
import { Frame, Lines, Loading, Problem, profilePath, questionPath, useAdminData, useDrafts } from './shared'

type Group = QuestionView['effects'][number]['groups'][number]
const beliefs = { irreducible: 'a belief that holders cannot reject', application: 'a usual application', common: 'a usual case', contrary: 'a belief contrary to the profile' }
function heading({ effect, role, how, together }: Group) {
  const base = effect === 'support' ? 'Counts for ' + beliefs[role!] : effect === 'oppose' ? 'Counts against ' + beliefs[role!]
    : { finding: 'Shows this finding', blocks: 'Rules out', limits: 'Limits to a qualified match', confirm: 'Needed for a full match', deciding: 'One of the answers that can decide a full match' }[effect]
  return base + { given: '', alone: ', if it is the only box ticked', empty: ', if the box is left empty', but: ', as one of the other answers' }[how] + (together ? ', together with other answers' : '')
}
const order = ['support', 'oppose', 'finding', 'blocks', 'limits', 'confirm', 'deciding']
const roleOrder = ['irreducible', 'application', 'common', 'contrary', undefined]
const against = (g: Group) => g.effect === 'blocks' || g.effect === 'limits' || (g.effect === 'oppose') !== (g.role === 'contrary')

export function QuestionPage({ slot }: { slot: string }) {
  const { ready, data: q, error, reload } = useAdminData<QuestionView>('/api/admin/matching?' + new URLSearchParams({ view: 'question', slot }))
  const drafts = useDrafts()
  const [editing, edit] = useState(false)
  const [notice, notify] = useState('')
  if (!ready) return null
  const open = drafts.open('question', slot)
  return (
    <Frame active="Questions" back={{ href: '/admin/questions', label: 'All questions' }}>
      {error && <Problem text={error} retry={reload} />}
      {drafts.error && <Problem text={drafts.error} retry={drafts.reload} />}
      {!q && !error && <Loading />}
      {notice && <p className={styles.notice} role="status">{notice} <Link className={styles.link} href="/admin/drafts">See drafts</Link></p>}
      {q && <>
        <Card title={q.value.prompt.replaceAll('**', '') + (q.value.grid && q.value.grid.heading === q.value.prompt ? ' ' + q.value.grid.row : '')}>
          <div className={m.head}>
            <div>
              <div className={styles.metadata}>
                <span className={styles.chip}>{q.chapter}</span><span className={styles.chip}>{q.lead}</span>
                <span className={styles.chip}>{q.multi ? 'Checklist' : 'One answer'}</span>
                {q.unscored && <span className={styles.chip + ' ' + m.warn}>{q.stances.length ? 'Read only by a stance or finding' : 'Read by no profile'}</span>}
                {open && <Link className={styles.chip + ' ' + m.warn} href="/admin/drafts">{open.status === 'approved' ? 'Approved draft' : 'Open draft'}</Link>}
                <span className={m.code}>{q.slot}</span>
              </div>
              {q.value.setup && <p className={styles.note}><b>Setup:</b> {q.value.setup.replaceAll('**', '')}</p>}
              {q.help && <p className={styles.note}><b>Help:</b> {q.help}</p>}
              {q.value.grid && <p className={styles.note}><b>On screen</b> it is one of {q.rows} rows under “{q.value.grid.heading}”. Its row reads “{q.value.grid.row}”.</p>}
              {q.unscored && <p className={styles.note}><b>Why no profile reads it:</b> {q.unscored}</p>}
              {q.locked && <p className={styles.note}>{q.locked}</p>}
              {q.partner && <p className={styles.note}><b>Shown beside</b> <Link className={styles.link} href={questionPath(q.partner.slot)}>{q.partner.text}</Link>{q.value.second?.setup && <> After that one, this question opens with “{q.value.second.setup}”</>}</p>}
            </div>
            {q.editable && !q.locked && <button className={styles.secondary} type="button" disabled={!drafts.drafts} onClick={() => { notify(''); edit(true) }}>{open ? 'Edit draft' : 'Edit'}</button>}
          </div>
        </Card>
        <Card title="Who is shown it">
          {q.everyone && <p className={styles.note}>Everyone.</p>}
          {q.when.length > 0 && <div className={m.side}><p className={styles.note}>People who gave one of these. Each line is one way on its own.</p><Lines lines={q.when} /></div>}
          {q.endorsed.length > 0 && <><p className={styles.note}>Only the choices a person agreed with earlier are listed.</p>
            <ul className={m.answers}>{q.endorsed.map(e => <li key={e.label}>{e.label}: after agreeing with <Link className={styles.link} href={questionPath(e.slot)}>{e.text}</Link></li>)}</ul></>}
        </Card>
        <Card title="What each answer does" note="“Not sure” and a skip leave every belief open.">
          {q.effects.map(a => <article className={m.entry} key={a.code}>
            <h4>{a.label} <span className={m.code}>{a.code}</span></h4>
            {a.groups.length ? a.groups.slice().sort((x, y) => order.indexOf(x.effect) - order.indexOf(y.effect) || roleOrder.indexOf(x.role) - roleOrder.indexOf(y.role) || Number(x.together) - Number(y.together)).map(g => (
              <p className={m.side + (against(g) ? ' ' + m.against : '')} key={heading(g)}><strong>{heading(g)}:</strong>{' '}
                {g.profiles.map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link className={styles.link} href={profilePath(p.id)} title={p.notes.join(' ')}>{p.name}</Link></span>)}</p>
            )) : <Empty>No rule reads this answer.</Empty>}
          </article>)}
        </Card>
      </>}
      {editing && q && <QuestionDraft question={q} draft={open} close={() => edit(false)}
        saved={() => { edit(false); drafts.reload(); notify('Saved as a draft. The survey is unchanged.') }} />}
    </Frame>
  )
}
