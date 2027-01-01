'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import type { ShownLine, ShownTerm } from '@/lib/admin/matching-map'
import type { ShownDraft } from '@/lib/admin/drafts'
import { AdminHeading } from '../AdminHeading'
import styles from '../d8-dashboard.module.css'
import m from './matching.module.css'

export const profilePath = (id: string) => '/admin/profiles/' + encodeURIComponent(id)
export const pairPath = (a: string, b: string) => profilePath(a) + '/' + encodeURIComponent(b)
export const questionPath = (slot: string) => '/admin/questions/bank/' + slot.split('/').map(encodeURIComponent).join('/')

/** Loads an admin route for a signed-in administrator, and sends anyone else home as the other admin pages do. */
export function useAdminData<T>(url: string) {
  const { user, isAdmin, loading } = useAuth()
  const router = useRouter()
  const ready = !loading && !!user && isAdmin
  const [state, setState] = useState<{ url: string; data?: T; error?: string }>()
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (loading) return
    if (!ready) { router.replace('/'); return }
    const controller = new AbortController()
    fetch(url, { cache: 'no-store', signal: controller.signal }).then(async response => {
      const body = await response.json()
      if (!response.ok) throw Error(body.error || 'Unable to load this page.')
      if (!controller.signal.aborted) setState({ url, data: body })
    }).catch(cause => {
      if (!controller.signal.aborted) setState({ url, error: cause instanceof Error ? cause.message : 'Unable to load this page.' })
    })
    return () => controller.abort()
  }, [loading, ready, router, turn, url])
  const reload = useCallback(() => setTurn(n => n + 1), [])
  const mine = state?.url === url ? state : undefined
  return { ready, data: mine?.data, error: mine?.error, reload }
}

/** The open draft for one question or belief, if there is one. */
export function useDrafts() {
  const { data, error, reload } = useAdminData<{ drafts: ShownDraft[] }>('/api/admin/drafts')
  const open = (kind: 'question' | 'belief', item: string, profile: string | null = null) =>
    data?.drafts.find(d => d.kind === kind && d.item === item && d.profile === profile && (d.status === 'draft' || d.status === 'approved'))
  return { drafts: data?.drafts, error, reload, open }
}

export function Problem({ text, retry }: { text: string; retry: () => void }) {
  return <div className={styles.notice + ' ' + styles.error} role="alert"><strong>Unavailable</strong><span>{text}</span><button className={styles.secondary} type="button" onClick={retry}>Retry</button></div>
}
export const Loading = () => <div className={styles.loading}><p className={styles.note} role="status">Loading…</p></div>

/** The page around a list or a detail view. */
export function Frame({ active, back, children }: { active: 'Profiles' | 'Questions' | 'Drafts'; back?: { href: string; label: string }; children: ReactNode }) {
  return (
    <main className={'paper ' + styles.root}>
      <div className={styles.wrap}>
        <AdminHeading active={active} />
        {back && <Link className={styles.link + ' ' + m.back} href={back.href}>← {back.label}</Link>}
        {children}
      </div>
    </main>
  )
}

const how = { alone: ' (and no other box)', empty: ' (left empty)' }
export function Term({ term }: { term: ShownTerm }) {
  return (
    <>
      <Link className={styles.link} href={questionPath(term.slot)} title={term.slot}>{term.text}</Link>
      {' → '}{term.but && 'any answer but '}
      {term.choices.map((c, i) => <span key={c.code + c.how}>{i > 0 && ' or '}<b>“{c.label}”</b>{c.how && how[c.how]}</span>)}
      {term.but && ', or none'}
    </>
  )
}
/** Each line is one way on its own. Everything within a line is needed together. */
export function Lines({ lines }: { lines: ShownLine[] }) {
  return (
    <ul className={m.lines}>
      {lines.map((line, i) => <li key={i}>{line.map((term, n) => <span key={n}>{n > 0 && <span className={m.and}>and also</span>}<Term term={term} /></span>)}</li>)}
    </ul>
  )
}
