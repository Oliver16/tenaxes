'use client'

import { useState } from 'react'
import { prepareUpdate, edition } from '@/lib/d8/patch'
import { route, validateAnswers, type Answers } from '@/lib/d8/bank'

function previewUpdate(previous: Answers) {
  try {
    return prepareUpdate(previous)
  } catch {
    return null
  }
}

export default function EditCopy({ id, owner, legacy, previous }: { previous: Answers; id: string; owner: string; legacy: boolean }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const plan = legacy ? previewUpdate(previous) : null
  async function copy(update = false) {
    if (busy) return
    setBusy(true)
    setProblem('')
    try {
      const prefix = 'polyaxis-d8-unsent:' + owner + ':'
      if (Object.keys(localStorage).some(key => key.startsWith(prefix))) {
        setProblem('This browser has unsent survey changes. Open your survey to recover them first.')
        return
      }
      const source = await fetch('/api/d8/results/' + encodeURIComponent(id), { cache: 'no-store' })
      if (!source.ok) throw new Error()
      const result = await source.json()
      if (result.sessionId !== id || !validateAnswers(result.answers)) throw new Error()
      const routed = route(result.answers)
      if (Object.keys(routed.used).length !== Object.keys(result.answers).length) {
        setProblem('This result uses a different question path and cannot be copied safely.')
        return
      }
      if (update && (result.edition || result.version !== '08.9')) throw new Error()
      const answers = update ? prepareUpdate(result.answers).used : result.answers
      // Only create. An existing draft must never be updated by this operation.
      const response = await fetch('/api/d8/progress', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', 'x-d8-owner': owner },
        body: JSON.stringify({ version: result.version, edition: update ? edition : result.edition, revision: 0, answers }),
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
    {plan && <details className="mx-auto max-w-5xl px-5 py-2">
      <summary className="cursor-pointer py-3 font-semibold">Update your survey</summary>
      <p>You’ll keep {Object.keys(plan.used).length} answers. There are {plan.remaining.length} questions open now. Your choices may open more follow-ups. You can pause and return to your draft. Your old result and its links will stay unchanged.</p>
      <button className="d8g-btn my-3" type="button" disabled={busy} onClick={() => copy(true)}>{busy ? 'Preparing…' : 'Take the update'}</button>
    </details>}
    <details className="mx-auto max-w-5xl px-5 py-2">
    <summary className="cursor-pointer py-3 font-semibold">Edit a copy</summary>
    <p>Start a new {owner === 'guest' ? 'guest' : 'account'} draft with your previous answers and the same question edition. You can review the rewritten questions first. Changing an answer can open or close follow-ups. Submitting creates a separate result. Your original and its links stay unchanged.</p>
    <button className="d8g-btn my-3" type="button" disabled={busy} onClick={() => copy()}>{busy ? 'Copying…' : 'Copy answers and review'}</button>
  </details>
    {problem && <p role="alert">{problem} <a className="underline" href="/d8/survey">Open survey</a></p>}
  </>
}
