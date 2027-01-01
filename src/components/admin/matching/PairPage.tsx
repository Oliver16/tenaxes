'use client'
import Link from 'next/link'
import type { PairView } from '@/lib/admin/matching-map'
import { Card, Empty } from '../DashboardParts'
import styles from '../d8-dashboard.module.css'
import m from './matching.module.css'
import { pairNames } from './ProfilePage'
import { Frame, Lines, Loading, Problem, profilePath, questionPath, useAdminData } from './shared'

const origins: Record<PairView['status'], string> = {
  generated: 'The build found this pair from the two profiles’ beliefs, and the scorer uses it. When the answers support both, neither is a full match.',
  exception: 'The build does not find this pair. It is kept by hand, with the reason below, and the scorer uses it. When the answers support both, neither is a full match.',
  candidate: 'The build found this pair, but the scorer does not use it, because using it could move a grade. It waits for a decision.',
  impossible: 'No set of answers can show both, so no rule is needed.',
  mix: 'Both can show. The results page explains them together.',
  stance: 'No answers can fully match both. When the answers support both, only the issue stance is lowered, never a profile.',
  label: 'The page shows them beside each other with the label below, and never as in conflict.',
  opposite: 'The page shows them as opposites. A finding has no grade, so there is nothing to lower.',
  none: 'Nothing keeps these two apart, and nothing joins them.',
}

export function PairPage({ a, b }: { a: string; b: string }) {
  const { ready, data: p, error, reload } = useAdminData<PairView>('/api/admin/matching?' + new URLSearchParams({ view: 'pair', a, b }))
  if (!ready) return null
  const side = (x: PairView['a'], y: PairView['a'], rows: PairView['forA']) => (
    <Card title={'For ' + x.name + ', against ' + y.name}>
      {rows.length ? rows.map((r, i) => <div className={m.entry + ' ' + m.side} key={i}>
        <Lines lines={[r.line]} />
        <p className={styles.note}><b>For {x.name}:</b> {r.yes.join(' ')}<br /><b>Against {y.name}:</b> {r.no.join(' ')}</p>
      </div>) : <Empty>No way of holding a defining belief of {x.name} goes against {y.name}.</Empty>}
    </Card>
  )
  return (
    <Frame active="Profiles" back={{ href: profilePath(a), label: p?.a.name ?? 'Profile' }}>
      {error && <Problem text={error} retry={reload} />}
      {!p && !error && <Loading />}
      {p && <>
        <Card title={p.a.name + ' and ' + p.b.name}>
          <div className={styles.metadata}>
            <span className={styles.chip + (p.status === 'candidate' ? ' ' + m.warn : '')}>{pairNames[p.status]}</span>
            <span className={styles.chip}>In conflict on {p.conflict} {p.conflict === 1 ? 'question' : 'questions'}</span><span className={styles.chip}>Shared on {p.shared}</span>
          </div>
          <p className={styles.note}>{origins[p.status]}</p>
          {p.why && <p className={styles.note}><b>{p.status === 'label' ? 'Label:' : 'Reason:'}</b> {p.why}</p>}
          {p.questions.length > 0 && <div className={m.side}><strong>Questions that settle it</strong><ul className={m.lines}>{p.questions.map(q => <li key={q.slot}><Link className={styles.link} href={questionPath(q.slot)}>{q.text}</Link></li>)}</ul></div>}
          <Link className={styles.detailLink} href={profilePath(b)}>Open {p.b.name} →</Link>
        </Card>
        {side(p.a, p.b, p.forA)}
        {side(p.b, p.a, p.forB)}
        <Card title="For both" note="Each of these answers is for a defining belief of both profiles. Some count only together with other answers, which each profile’s page shows.">
          {p.both.length ? <div className={m.side}><Lines lines={p.both.map(t => [t])} /></div> : <Empty>No answer is for a defining belief of both.</Empty>}
        </Card>
      </>}
    </Frame>
  )
}
