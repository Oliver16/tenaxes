'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { QuestionList } from '@/lib/admin/matching-map'
import { Card, count, Empty, PageFooter, pageSize, Table } from '../DashboardParts'
import styles from '../d8-dashboard.module.css'
import m from './matching.module.css'
import { Frame, Loading, Problem, questionPath, useAdminData } from './shared'

/** Every question of the unreleased edition, and which rules read it. The filters are in the address, so a list can be linked to. */
export function QuestionLibrary() {
  const { ready, data, error, reload } = useAdminData<QuestionList>('/api/admin/matching?view=questions')
  const params = useSearchParams()
  const get = (name: string) => params.get(name) ?? ''
  const [query, chapter, read, profile, page] = [get('find'), get('topic'), get('read'), get('profile'), Number(get('page')) || 0]
  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params.toString())
    if (name !== 'page') next.delete('page')
    if (value) next.set(name, value); else next.delete(name)
    window.history.replaceState(null, '', '/admin/questions?' + next)
  }
  if (!ready) return null
  if (!data) return <Frame active="Questions">{error ? <Problem text={error} retry={reload} /> : <Loading />}</Frame>
  const unread = data.questions.filter(q => q.unscored), stanceOnly = unread.filter(q => q.stances.length).length
  const rows = data.questions.filter(q => (!chapter || q.chapter === chapter) && (!profile || q.profiles.includes(profile) || q.stances.includes(profile))
    && (!read || (read === 'read' ? !q.unscored : !!q.unscored && (read === 'none' || (read === 'stance') === q.stances.length > 0)))
    && (q.slot + ' ' + q.text + ' ' + q.answers.map(a => a.label).join(' ')).toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <Frame active="Questions">
      <Card title={'Questions · ' + count(rows.length)} note={'Scenario edition 3' + (data.editable ? ', which is not released' : ', released and closed to edits') + '. The rules read ' + count(data.questions.length - unread.length) + ' of its ' + count(data.questions.length) + ' questions for a profile. Of the other ' + unread.length + ', ' + stanceOnly + ' count only for an issue stance or finding. Each one’s page says why no profile reads it.'}>
        <div className={styles.controls}>
          <label className={styles.search}>Search questions<input type="search" defaultValue={query} placeholder="Question, answer or ID" onChange={e => set('find', e.target.value)} /></label>
          <label>Topic<select value={chapter} onChange={e => set('topic', e.target.value)}>
            <option value="">All topics</option>{[...new Set(data.questions.map(q => q.chapter))].sort().map(c => <option key={c}>{c}</option>)}
          </select></label>
          <label>Scoring<select value={read} onChange={e => set('read', e.target.value)}>
            <option value="">All questions</option><option value="read">Read by a profile</option><option value="none">Read by no profile</option>
            <option value="stance">Read only by a stance or finding</option><option value="nothing">Read by nothing</option>
          </select></label>
          <label>Profile<select value={profile} onChange={e => set('profile', e.target.value)}>
            <option value="">All profiles</option>
            {([['profile', 'Profiles'], ['stance', 'Issue stances and personal beliefs'], ['finding', 'Specific findings']] as const).map(([group, name]) => <optgroup key={group} label={name}>
              {data.profiles.filter(p => p.group === group).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>)}
          </select></label>
        </div>
        {rows.length ? <>
          <Table label="Questions" headers={['Question', 'Answers', 'Shown to', 'Profiles that read it']}>
            {rows.slice(page * pageSize, (page + 1) * pageSize).map(q => <tr key={q.slot}>
              <td><Link className={styles.link} href={questionPath(q.slot)}>{q.text}</Link><br /><small>{q.chapter} · {q.slot}</small></td>
              <td>{q.answers.length}{q.multi && <><br /><small>Checklist</small></>}</td><td>{q.everyone ? 'Everyone' : 'Some people'}</td>
              <td>{q.unscored ? <span className={styles.chip + ' ' + m.warn}>None</span> : q.profiles.length}{q.stances.length > 0 && <><br /><small>{q.stances.length} {q.stances.length === 1 ? 'stance or finding' : 'stances and findings'}</small></>}</td>
            </tr>)}
          </Table>
          <PageFooter page={page} total={rows.length} onPage={n => set('page', n ? String(n) : '')} />
        </> : <Empty>No questions match these filters.</Empty>}
      </Card>
    </Frame>
  )
}
