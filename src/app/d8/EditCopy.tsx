'use client'

import { useState } from 'react'
import { route, validateAnswers } from '@/lib/d8/bank'

export default function EditCopy({ id, owner }: { id: string; owner: string }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function copy() {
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
      // Only create. An existing draft must never be updated by this operation.
      const response = await fetch('/api/d8/progress', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', 'x-d8-owner': owner },
        body: JSON.stringify({ version: result.version, revision: 0, answers: result.answers }),
      })
      if (response.status === 409) {
        setProblem('A draft may already exist, or the survey version has changed. Check your saved survey. No existing draft was overwritten.')
        return
      }
      if (!response.ok) throw new Error()
      window.location.assign('/d8/survey#revised')
    } catch {
      setProblem('Couldn’t confirm the copy. Check your saved survey before retrying. Your original result is unchanged.')
    } finally {
      setBusy(false)
    }
  }
  return <details className="mx-auto max-w-5xl px-5 py-2">
    <summary className="cursor-pointer py-3 font-semibold">Edit a copy</summary>
    <p>Start a new {owner === 'guest' ? 'guest' : 'account'} draft with your previous answers. You can review the rewritten questions first. Changing an answer can open or close follow-ups. Submitting creates a separate result. Your original and its links stay unchanged.</p>
    <button className="d8g-btn my-3" type="button" disabled={busy} onClick={copy}>{busy ? 'Copying…' : 'Copy answers and review'}</button>
    {problem && <p role="alert">{problem} <a className="underline" href="/d8/survey">Open survey</a></p>}
  </details>
}
