'use client'
import Link from 'next/link'
import { useState } from 'react'
import type { ShownDraft, Status } from '@/lib/admin/drafts'
import { Card, Empty } from '../DashboardParts'
import styles from '../d8-dashboard.module.css'
import m from './matching.module.css'
import { Frame, Loading, Problem, profilePath, questionPath, useAdminData } from './shared'

const names: Record<Status, string> = { draft: 'Draft', approved: 'Approved', applied: 'Applied', rejected: 'Rejected' }
const tone: Record<Status, string> = { draft: m.warn, approved: m.pass, applied: '', rejected: m.fail }
const moves: Record<Status, [Status, string][]> = {
  draft: [['approved', 'Approve'], ['rejected', 'Reject']],
  approved: [['applied', 'Mark applied'], ['draft', 'Take approval back'], ['rejected', 'Reject']],
  rejected: [['draft', 'Reopen']], applied: [],
}
const when = (time: string) => new Date(time).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })

export function DraftList() {
  const { ready, data, error, reload } = useAdminData<{ drafts: ShownDraft[]; editable: boolean }>('/api/admin/drafts')
  const [status, setStatus] = useState<Status | ''>('')
  const [busy, setBusy] = useState(false)
  const [failed, fail] = useState('')
  if (!ready) return null
  async function move(d: ShownDraft, to: Status) {
    setBusy(true)
    fail('')
    try {
      const response = await fetch('/api/admin/drafts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status', id: d.id, token: d.token, status: to }) })
      const body = await response.json()
      if (!response.ok) throw Error(body.error || 'Could not change the draft')
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not change the draft')
    } finally {
      setBusy(false)
      reload()
    }
  }
  const drafts = data?.drafts.filter(d => !status || d.status === status) ?? []
  const approved = data?.drafts.filter(d => d.status === 'approved').length ?? 0
  return (
    <Frame active="Drafts">
      {error && <Problem text={error} retry={reload} />}
      {!data && !error && <Loading />}
      {failed && <p className={styles.notice + ' ' + styles.error} role="alert">{failed}</p>}
      {data && (
        <Card title={'Drafts · ' + drafts.length} note="Proposed changes to scenario edition 3. Nothing here changes a survey or a score. Approved drafts are downloaded, applied to the code with scripts/cases-3/apply_drafts.py, and released with the next build.">
          <div className={styles.controls}>
            <label>Status<select value={status} onChange={e => setStatus(e.target.value as Status | '')}>
              <option value="">All</option>{Object.entries(names).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select></label>
            {approved > 0 && <a className={styles.secondary} href="/api/admin/drafts/export" download>Download approved drafts ({approved})</a>}
          </div>
          {drafts.map(d => (
            <article className={m.entry} key={d.id}>
              <h4><Link className={styles.link} href={d.kind === 'question' ? questionPath(d.item) : profilePath(d.profile!)}>{d.title}</Link></h4>
              <div className={styles.metadata}>
                <span className={styles.chip + ' ' + tone[d.status]}>{names[d.status]}</span>
                <span className={styles.chip}>{d.kind === 'question' ? 'Question' : 'Belief of ' + d.profileName}</span><span className={m.code}>{d.item}</span>
              </div>
              <p className={styles.note}>{d.author ?? 'A deleted account'}, {when(d.updated)}: {d.note}
                {d.decided && d.status !== 'draft' && <><br />{names[d.status]} by {d.decidedBy ?? 'a deleted account'}, {when(d.decided)}</>}
                {d.old_answers && <><br />{d.old_answers === 'keep' ? 'Earlier answers still count.' : 'People who answered before are asked again.'}</>}
                {d.alsoChanges.length > 0 && <><br />Also changes {d.alsoChanges.join(', ')}.</>}</p>
              {d.stale && <p className={styles.notice}>The text has changed since this draft was written, so it cannot be applied. Reject it and write a new one.</p>}
              {d.changes.map(c => <div className={m.diff} key={c.field}>
                <h5>{c.field}</h5>
                {([['Before', c.before, m.before], ['After', c.after, m.after]] as const).map(([label, rows, look]) => <div className={look} key={label}><small>{label}</small>{rows.length ? rows.map((r, i) => <p key={i}>{r}</p>) : <p>Empty</p>}</div>)}
              </div>)}
              {moves[d.status].length > 0 && <div className={m.actions}>{moves[d.status].map(([to, name]) =>
                <button className={styles.secondary} type="button" key={to} disabled={busy || (to === 'approved' && (d.stale || !data.editable)) || (to === 'applied' && !d.live)} title={to === 'applied' && !d.live ? 'This version of the site does not have the change yet' : undefined} onClick={() => void move(d, to)}>{name}</button>)}</div>}
            </article>
          ))}
          {!drafts.length && <Empty>{status ? 'No drafts with this status.' : 'No drafts yet. Use “Edit” on a question or on a belief.'}</Empty>}
        </Card>
      )}
    </Frame>
  )
}
