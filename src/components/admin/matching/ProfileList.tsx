'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { ProfileList as Data } from '@/lib/admin/matching-map'
import { editions, newest } from '@/lib/d8/editions'
import { Card, count, Empty, Table } from '../DashboardParts'
import styles from '../d8-dashboard.module.css'
import m from './matching.module.css'
import { Frame, Loading, Problem, profilePath, useAdminData } from './shared'

type Row = { id: string; displayed: Record<string, number> }
type Grades = { total: number; profiles: Row[]; stances: Row[] }
const checkNames = { pass: 'Pass', excepted: 'Pass, 1 exception', fail: 'Fail', none: 'No checks' }
const gradeNames: Record<string, string> = { full: 'Full', qualified: 'Qualified', scoped: 'Scoped', shared: 'Shared', hidden: 'Not a match', missing: 'Too few answers', conflict: 'In conflict' }

export function ProfileList() {
  const { ready, data, error, reload } = useAdminData<Data>('/api/admin/matching?view=profiles')
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('')
  const [grades, setGrades] = useState<Grades | null>()
  // The analytics page's own figures. They can take a while, and the list does not wait for them.
  useEffect(() => {
    if (!ready) return
    const controller = new AbortController()
    fetch('/api/admin/d8?' + new URLSearchParams({ days: '0', edition: newest }), { cache: 'no-store', signal: controller.signal })
      .then(r => (r.ok ? r.json() : Promise.reject())).then(body => setGrades(body.report)).catch(() => { if (!controller.signal.aborted) setGrades(null) })
    return () => controller.abort()
  }, [ready])
  if (!ready) return null
  const rows = data?.profiles.filter(p => (!kind || p.kind === kind) && (p.name + ' ' + p.id).toLowerCase().includes(query.trim().toLowerCase())) ?? []
  const columns = grades?.total ? Object.keys(grades.profiles[0]?.displayed ?? {}) : []
  const graded = new Map([...(grades?.profiles ?? []), ...(grades?.stances ?? [])].map(g => [g.id, g.displayed]))
  const many = (group: Data['profiles'][number]['group'], one: string, more: string) => { const n = data?.profiles.filter(p => p.group === group).length ?? 0; return n + ' ' + (n === 1 ? one : more) }
  const from = editions[newest].label
  return (
    <Frame active="Profiles">
      {error && <Problem text={error} retry={reload} />}
      {!data && !error && <Loading />}
      {data && (
        <Card title={'Profiles · ' + rows.length} note={'Scenario edition 3 has ' + many('profile', 'profile', 'profiles') + ', ' + many('stance', 'issue stance or personal belief', 'issue stances and personal beliefs') + ' and ' + many('finding', 'specific finding', 'specific findings') + '. Open one to see what each answer does to it.'}>
          <div className={styles.controls}>
            <label className={styles.search}>Search profiles<input type="search" value={query} placeholder="Profile name or ID" onChange={e => setQuery(e.target.value)} /></label>
            <label>Kind<select value={kind} onChange={e => setKind(e.target.value)}>
              <option value="">All kinds</option>
              {[...new Set(data.profiles.map(p => p.kind))].sort().map(k => <option key={k}>{k}</option>)}
            </select></label>
          </div>
          {rows.length ? (
            <Table label="Profiles" headers={['Profile', 'Kind', 'What shows it', 'Questions', 'Checks', ...columns.map(c => gradeNames[c] ?? c)]}>
              {rows.map(p => (
                <tr key={p.id}>
                  <td><Link className={styles.link} href={profilePath(p.id)}>{p.name}</Link><br /><small>{p.id}</small></td>
                  <td>{p.kind}</td><td>{p.group === 'finding' ? <>{p.triggers} {p.triggers === 1 ? 'answer' : 'answers'}<br /><small>{p.defining ? p.defining + ' beliefs' : 'No beliefs needed'}</small></>
                    : <>{p.defining} defining beliefs<br /><small>{p.irreducible} cannot be rejected</small></>}</td><td>{p.questions}</td>
                  <td><span className={styles.chip + ' ' + (p.checks === 'fail' ? m.fail : p.checks === 'pass' ? m.pass : p.checks === 'excepted' ? m.warn : '')}>{checkNames[p.checks]}</span></td>
                  {columns.map(c => <td key={c}>{graded.has(p.id) ? count(graded.get(p.id)![c] ?? 0) : '—'}</td>)}
                </tr>
              ))}
            </Table>
          ) : <Empty>No profiles match these filters.</Empty>}
          <p className={styles.note} role="status">
            {grades === undefined ? 'Loading how often each grade is given…' : grades === null ? 'How often each grade is given is unavailable right now.'
              : grades.total ? 'Grades are counts from ' + count(grades.total) + ' analyzed results in the ' + from.toLowerCase() + ', under the rules of that edition. A dash means that edition does not have it.'
              : 'There are no analyzed results in the ' + from.toLowerCase() + ' yet, so no grade counts are shown.'}
          </p>
        </Card>
      )}
    </Frame>
  )
}
