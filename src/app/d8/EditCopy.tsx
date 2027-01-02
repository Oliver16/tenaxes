'use client'

import { useEffect, useState } from 'react'
import { pendingAnswers } from '@/lib/d8/pending'
import { isLoaded, loadEdition } from '@/lib/d8/cases-3'
import { hasUpdate, newest } from '@/lib/d8/edition'
import { prepareUpdate } from '@/lib/d8/patch'
import { type Answers } from '@/lib/d8/bank'
import { updateTime } from './update-time'

function previewUpdate(previous: Answers, sourceEdition?: string, sourceOrder?: number) {
  try {
    return prepareUpdate(previous, sourceEdition, 0, sourceOrder)
  } catch {
    return null
  }
}

export default function EditCopy({ alreadyCompleted, id, owner, sourceEdition, sourceOrder, previous }: { alreadyCompleted: boolean; previous: Answers; id: string; owner: string; sourceEdition?: string; sourceOrder?: number }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const updatable = !alreadyCompleted && hasUpdate(sourceEdition)
  const [ready, setReady] = useState(() => isLoaded(newest))
  useEffect(() => {
    if (updatable && !ready) loadEdition(newest).then(() => setReady(true), () => setProblem('We couldn’t load the latest survey. Reload this page to see your update.'))
  }, [updatable, ready])
  const plan = updatable && ready ? previewUpdate(previous, sourceEdition, sourceOrder) : null
  async function copy(update = false) {
    if (busy) return
    setBusy(true)
    setProblem('')
    try {
      if (pendingAnswers(owner, 0)) {
        setProblem('This browser has unsent survey changes. Open your survey to recover them first.')
        return
      }
      const path = '/api/d8/results/' + encodeURIComponent(id)
      const response = await fetch(path + '/update', {
        method: 'POST', headers: { 'x-d8-action':update ? 'update' : 'copy', 'x-d8-owner': owner },
      })
      if (response.status === 409) {
        setProblem('A draft may already exist, or the survey version has changed. Check your saved survey. No existing draft was overwritten.')
        return
      }
      if (!response.ok) throw new Error()
      window.location.assign(update ? '/d8/survey#update' : '/d8/survey#revised')
    } catch {
      setProblem('Couldn’t confirm the copy. Check your saved survey before retrying. Your original result is unchanged.')
    } finally {
      setBusy(false)
    }
  }
  return <>
    {plan && <details className="d8g-act" open>
      <summary>Update your survey</summary>
      <p>This update takes you directly to the latest edition. Your earlier answers carry over wherever the question still means the same thing. You’ll answer only the questions that are new or have changed, which should take {updateTime(plan)}. Your choices may open follow-ups, and we’ll reuse your saved answers to those where we can. You can pause and return to your draft. Your old result and its links will stay unchanged.</p>
      <button className="d8g-btn my-3" type="button" disabled={busy} onClick={() => copy(true)}>{busy ? 'Preparing…' : 'Take the update'}</button>
    </details>}
    {!plan && updatable && ready && <p role="alert">We couldn’t verify the saved question path. Your original is intact. Contact help@polyaxis.org before starting over.</p>}
    <details className="d8g-act">
    <summary>Edit a copy</summary>
    <p>Start a new {owner === 'guest' ? 'guest' : 'account'} draft with your previous answers and the same question edition. You can review the rewritten questions first. Changing an answer can open or close follow-ups. Submitting creates a separate result. Your original and its links stay unchanged.</p>
    <button className="d8g-btn my-3" type="button" disabled={busy} onClick={() => copy()}>{busy ? 'Copying…' : 'Copy answers and review'}</button>
  </details>
    {problem && <p role="alert">{problem} <a className="underline" href="/d8/survey">Open survey</a></p>}
  </>
}
