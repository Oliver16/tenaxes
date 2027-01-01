import { carriedForward, newest, drawOrder, isModular } from '@/lib/d8/edition'
import { parseClosed, withClosed } from '@/lib/d8/closed'
import { enabled, failure, parseWrite, reply, VERSION } from '@/lib/d8/server'
import { sameDraftOwner, fetchProgress, saveProgress, clearProgress, hasPotentialDraft } from '@/lib/d8/storage'

export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  if (!enabled()) return failure('Not available',404)
  try {
    if (!await sameDraftOwner(request)) return failure('Account changed. Reload the survey.',412)
    const draft = await hasPotentialDraft() ? await fetchProgress() : null
    return reply(draft ?? {version:VERSION, answers:{}, revision:0, edition:newest, orderIndex:drawOrder()})
  } catch { return failure('Unable to load progress',503) }
}
export async function PUT(request: Request) {
  const input = await parseWrite(request,false)
  if (input instanceof Response) return input
  try {
    if (!await sameDraftOwner(request)) return failure('Account changed. Reload the survey.',412)
    const prior = isModular(input.edition) && input.revision ? await fetchProgress() : null
    const saved = await saveProgress(input.answers,input.revision,input.edition,{
      ...input,
      // A page opened before closed follow-ups were kept does not send them, so keep what the draft has.
      closed: input.closed ?? parseClosed(prior?.closed,input.edition,input.answers),
      carried: carriedForward(prior && {...prior, answers:withClosed(prior.answers,prior.closed)},withClosed(input.answers,input.closed)),
    })
    return saved ? reply(saved) : failure('Progress changed in another session',409)
  } catch { return failure('Unable to save progress',503) }
}
export async function DELETE(request: Request) {
  const input = await parseWrite(request,false)
  if (input instanceof Response) return input
  try {
    if (!await sameDraftOwner(request)) return failure('Account changed. Reload the survey.',412)
    return await clearProgress(input.revision) ? reply({cleared:true}) : failure('Progress changed',409)
  } catch { return failure('Unable to clear progress',503) }
}
