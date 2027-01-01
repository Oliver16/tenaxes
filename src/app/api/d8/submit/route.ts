import { carriedForward } from '@/lib/d8/edition'
import { failure, parseWrite, reply, scoreRouted } from '@/lib/d8/server'
import { sameDraftOwner, fetchProgress, saveResult } from '@/lib/d8/storage'

export const maxDuration = 30
export async function POST(request: Request) {
  const input = await parseWrite(request,true)
  if (input instanceof Response) return input
  let stage = 'load-progress'
  try {
    if (!await sameDraftOwner(request)) return failure('Account changed. Reload the survey.',412)
    const draft = await fetchProgress()
    if ((draft?.revision ?? 0) !== input.revision) return failure('Progress changed in another session',409)
    if (draft && (draft.edition !== input.edition || draft.orderIndex !== input.orderIndex)) return failure('Refresh to load the current survey',409)
    stage = 'score'
    const scores = await scoreRouted(input.answers,input.edition,input.orderIndex)
    stage = 'save-result'
    const sessionId = await saveResult(input.answers,scores,input.revision,input.edition,{...input, carried:carriedForward(draft,input.answers)})
    if (!sessionId) return failure('Progress changed in another session',409)
    return reply({sessionId},201)
  } catch (error) {
    // Only emit fixed labels. Exceptions can contain answers, URLs or owner identifiers.
    const message = error instanceof Error ? error.message : ''
    const reason = message === 'Unable to verify D8 owner' ? 'owner-verification'
      : message === 'Unable to save D8 result' ? 'insert'
      : message === 'Unexpected score response' ? 'invalid-scores'
      : message === 'Scorer unavailable' ? 'scorer-unavailable'
      : message === 'Invalid scorer URL' || message === 'Missing deployment domain' ? 'configuration'
      : error instanceof Error && error.name === 'TimeoutError' ? 'timeout'
      : error instanceof TypeError && message === 'fetch failed' ? 'fetch-failed'
      : 'unknown'
    console.error('d8.submit', { stage, reason })
    return failure('Unable to complete the assessment. Your saved progress is unchanged.',503)
  }
}
