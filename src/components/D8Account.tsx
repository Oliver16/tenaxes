'use client'

import { clearLocalSurvey } from '@/lib/d8/browser-storage'
import { pendingAnswers } from '@/lib/d8/pending'
import SaveGuest from './SaveGuest'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'

import { editionName, newestFirst, savedDate, type ResultHistory as History } from '@/lib/d8/result-history'
import { isCurrent } from '@/lib/d8/edition'

type DraftScope = 'account' | 'guest'
type Target = { type: 'result', id: string } | { type: 'draft', scope: DraftScope, revision: number }


export default function D8Account({ onHistory, children, sessionId, compact = false, initialNotice = '', findSaved = false }: {
  onHistory?: (history: History | null) => void
  children?: React.ReactNode
  sessionId?: string
  compact?: boolean
  initialNotice?: string
  /** The person signed in to look for lost answers. Without a draft to open, show their saved results instead of a new survey. */
  findSaved?: boolean
}) {
  const { user, loading, signOut } = useAuth()
  const [data, setData] = useState<History | null>(null)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [unsentGuest, setUnsentGuest] = useState(false)
  const [continueAccount, setContinueAccount] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(initialNotice)
  const [reload, refresh] = useState(0)
  const router = useRouter()
  const userId = user?.id ?? null
  const looking = useRef(findSaved)

  useEffect(() => {
    if (loading) return
    const controller = new AbortController()
    fetch('/api/d8/account', { cache: 'no-store', signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('History unavailable')
      const result: History = await response.json()
      if (!controller.signal.aborted) {
        if (result.signedIn !== Boolean(userId)) {
          setData(null)
          setNotice('Your sign-in changed. Reload the page to check your saved results.')
          return
        }
        if (looking.current && result.signedIn) {
          looking.current = false
          if (!result.accountDraft && !result.guestDraft) { router.replace('/d8/history'); return }
        }
        setUnsentGuest(pendingAnswers('guest',result.guestDraft?.revision ?? 0))
        setLoadedFor(userId)
        setData(result)
      }
    }).catch(() => {
      if (!controller.signal.aborted) {
        setData(null)
        setNotice('Could not load your drafts and results. Please reload.')
      }
    })
    return () => controller.abort()
  }, [reload, sessionId, userId, loading, router])

  useEffect(() => {
    if (!loading && loadedFor === userId && data?.signedIn === Boolean(userId)) onHistory?.(data)
    else onHistory?.(null)
  }, [onHistory, loading, loadedFor, userId, data])

  useEffect(() => {
    if (!onHistory && (children || compact)) return
    const update = () => refresh(value => value + 1)
    window.addEventListener('focus', update)
    return () => window.removeEventListener('focus', update)
  }, [onHistory, children, compact])

  async function change(action: 'delete' | 'attach', target: Target) {
    if (busy) return
    if (action === 'attach' && target.type === 'draft' && pendingAnswers('guest',target.revision)) {
      setNotice('This browser has unsent answers. Sign out and resume the guest survey here to sync them before saving to your account.')
      return
    }
    if (action === 'delete') {
      const confirmation = target.type === 'result'
        ? 'Permanently delete this result and turn off its links and comparison code?'
        : `Discard your ${target.scope} draft and delete its saved answers?`
      if (!window.confirm(confirmation)) return
    }
    setBusy(true)
    setNotice('')
    try {
      const response = await fetch('/api/d8/account', {
        referrerPolicy: 'strict-origin',
        mode: 'same-origin',
        redirect: 'error',
        method: action === 'delete' ? 'DELETE' : 'POST',
        headers: { 'content-type': 'application/json', 'x-d8-action': action },
        body: JSON.stringify(action === 'attach' ? { ...target, account: userId } : target),
      })
      if (response.status === 409 && target.type === 'draft') {
        setData(null)
        setNotice('This draft changed. Review your current drafts before trying again.')
        return
      }
      if (!response.ok) throw new Error('Change failed')
      if (target.type === 'draft' && (target.scope === 'guest' || userId)) clearLocalSurvey(target.scope === 'guest' ? 'guest' : userId!)
      if (action === 'delete') {
        if (target.type === 'draft') {
          const key = target.scope === 'account' ? 'accountDraft' : 'guestDraft'
          setData(current => current ? { ...current, [key]: null } : null)
          setNotice('Draft discarded.')
          return
        }
        try {
          if (localStorage.getItem('d8.latest') === target.id) localStorage.removeItem('d8.latest')
        } catch {}
        if (sessionId) {
          router.replace('/d8/history?deleted=result')
          return
        }
        setData(current => current ? { ...current, records: current.records.filter(record => record.id !== target.id) } : null)
        setNotice('Result deleted.')
      } else {
        setData(null)
        setNotice('Saved to your account.')
      }
    } catch {
      setData(null)
      setNotice('Could not change this record. Check your current history before retrying.')
    } finally {
      refresh(value => value + 1)
      setBusy(false)
    }
  }

  // Keep the live survey mounted across session refreshes.
  if (children && loadedFor === userId && data?.signedIn && ((!data.guestDraft && !unsentGuest) || continueAccount)) {
    return <>{notice && <p role="status" className="mx-auto max-w-3xl p-3">{notice}</p>}{children}</>
  }
  if (!data || loading || loadedFor !== userId || Boolean(user) !== data.signedIn) {
    return compact ? null : <div className="mx-auto max-w-3xl p-4" role="status">{notice || 'Checking your saved progress…'}
      {notice && <button type="button" className="ml-3 underline" onClick={() => refresh(v => v + 1)}>Check again</button>}</div>
  }
  if (children && (data.guestDraft || unsentGuest)) {
    const draft = data.guestDraft
    return <main className="mx-auto max-w-xl px-5 py-12">
      <h1 className="text-2xl font-semibold">Your progress is still here</h1>
      <p className="my-4 break-words">Signed in as {user?.email}. {unsentGuest
        ? 'Guest changes may still be on this device. You can use your account separately or sign out to recover those changes.'
        : data.accountDraft
        ? 'This account already has a survey in progress. Your guest answers are separate. Neither draft has been overwritten.'
        : 'Save this browser’s guest answers privately to your account and continue where you left off.'}</p>
      <div className="flex flex-wrap gap-3">
        {data.accountDraft || unsentGuest || !draft
          ? <button className="rounded-lg bg-violet-700 p-3 text-white" onClick={() => setContinueAccount(true)}>{data.accountDraft ? 'Resume account draft' : 'Start a separate account draft'}</button>
          : <button className="rounded-lg bg-violet-700 p-3 text-white" disabled={busy}
              onClick={() => change('attach', { type: 'draft', scope: 'guest', revision: draft.revision })}>
              {busy ? 'Saving…' : 'Save my progress and continue'}
            </button>}
        <button className="p-3 underline" disabled={busy} onClick={() => void signOut()}>Sign out and keep going as a guest</button>
        <Link className="p-3 underline" href="/d8/history">Manage drafts</Link>
      </div>
      <p role="status" className="mt-3">{notice}</p>
    </main>
  }
  const ordered = newestFirst(data.records)
  const records = ordered.filter(record => !sessionId || sessionId === record.id)
  if (sessionId && !records.length) return null
  const activeDraft = data.signedIn ? data.accountDraft : data.guestDraft
  const drafts = [
    { scope: 'account' as const, draft: data.accountDraft },
    { scope: 'guest' as const, draft: data.guestDraft },
  ]

  return (
    <section className="mx-auto my-5 max-w-5xl rounded-xl border bg-white p-5 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{sessionId ? records[0]?.guest ? 'Keep your result across devices' : 'Saved to your account' : 'Your surveys'}</h2>
        {sessionId || compact
          ? <Link href="/d8/history" className="underline">Version history</Link>
          : !activeDraft && <Link className="underline" href="/d8/survey">Start survey</Link>}
      </div>
      {!data.signedIn && (
        <><p className="my-2 text-sm">Guest records are private to this browser. After signing in, choose what to save to your account.</p>
        {(data.guestDraft || records.length > 0) && <SaveGuest result={!!sessionId || !data.guestDraft} />}</>
      )}
      {!sessionId && drafts.map(({ scope, draft }) => draft && (
        <div key={scope} className="mt-3 flex flex-wrap items-center gap-x-4 border-t pt-3">
          <div className="mr-auto">
            <p className="font-medium">{scope === 'account' ? 'Account draft' : 'Guest draft'} · {editionName(draft.edition)}</p>
            <p className="text-sm text-slate-600">In progress · Saved {savedDate(draft.date)}</p>
          </div>
          {draft === activeDraft && !compact && <Link className="py-2 font-semibold text-violet-800 underline" href="/d8/survey">Resume draft</Link>}
          {scope === 'guest' && data.signedIn && !data.accountDraft && (
            <button type="button" className="py-2 underline" disabled={busy}
              onClick={() => change('attach', { type: 'draft', scope, revision: draft.revision })}>
              Save draft to my account
            </button>
          )}
          {!compact && (
            <button type="button" aria-label={`Discard ${scope} draft`} className="py-2 text-red-800 underline" disabled={busy}
              onClick={() => change('delete', { type: 'draft', scope, revision: draft.revision })}>
              Discard draft
            </button>
          )}
        </div>
      ))}
      {!sessionId && data.signedIn && data.accountDraft && data.guestDraft && (
        <p className="my-2 text-sm">Resume your account draft here. Sign out to resume your guest draft in this browser.</p>
      )}
      {!sessionId && !records.length && <p className="mt-2">No completed genomes yet.</p>}
      {sessionId && user && records[0]?.guest && <p className="break-words text-sm">Save this result privately to {user.email}?</p>}
      {!sessionId && !compact && records.length > 0 && <div className="mt-6">
        <h3 className="font-semibold">Completed results</h3>
        <p className="text-sm text-slate-600">Each submission keeps its own answers, survey edition and sharing links.</p>
      </div>}
      {records.slice(0, compact ? 3 : undefined).map(record => (
        <div key={record.id} className="mt-3 flex flex-wrap items-center gap-4 border-t pt-3">
          <Link className="mr-auto font-medium hover:underline text-violet-800" href={'/d8/results/' + record.id}>
            <span className="block">{editionName(record.edition)} · {savedDate(record.date)}</span>
            <span className="block text-sm text-slate-600">
              {record.guest ? 'Guest' : 'Account'}
              {ordered.find(row => row.guest === record.guest)?.id === record.id && ' · Latest result'}
              {isCurrent(record.edition) && ' · Current edition'}
            </span>
          </Link>
          {record.guest && data.signedIn && (
            <button type="button" disabled={busy} className="rounded-lg bg-violet-700 px-4 py-3 font-semibold text-white" onClick={() => change('attach', { type: 'result', id: record.id })}>
              Save to my account
            </button>
          )}
          <button type="button" disabled={busy} className="py-2 text-red-800 underline" onClick={() => change('delete', { type: 'result', id: record.id })}>
            Delete
          </button>
        </div>
      ))}
      <div role="status">{notice}</div>
    </section>
  )
}
