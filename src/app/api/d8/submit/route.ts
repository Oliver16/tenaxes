import { failure, parseWrite, reply, scoreRouted } from '@/lib/d8/server'
import { clearProgress, fetchProgress, saveResult } from '@/lib/d8/storage'

export const maxDuration = 30
export async function POST(request: Request) {
  const input = await parseWrite(request,true)
  if (input instanceof Response) return input
  try {
    const draft = await fetchProgress()
    if ((draft?.revision ?? 0) !== input.revision) return failure('Progress changed in another session',409)
    const scores = await scoreRouted(input.answers)
    const sessionId = await saveResult(input.answers,scores)
    if (input.revision) await clearProgress(input.revision).catch(() => false)
    return reply({sessionId},201)
  } catch { return failure('Unable to complete the assessment. Your saved progress is unchanged.',503) }
}
