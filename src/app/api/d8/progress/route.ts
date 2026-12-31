import { enabled, failure, parseWrite, reply, VERSION } from '@/lib/d8/server'
import { fetchProgress, saveProgress, clearProgress, hasPotentialDraft } from '@/lib/d8/storage'

export const dynamic = 'force-dynamic'
export async function GET() {
  if (!enabled()) return failure('Not available',404)
  try {
    const draft = await hasPotentialDraft() ? await fetchProgress() : null
    return reply(draft ?? {version:VERSION, answers:{}, revision:0})
  } catch { return failure('Unable to load progress',503) }
}
export async function PUT(request: Request) {
  const input = await parseWrite(request,false)
  if (input instanceof Response) return input
  try {
    const saved = await saveProgress(input.answers,input.revision)
    return saved ? reply(saved) : failure('Progress changed in another session',409)
  } catch { return failure('Unable to save progress',503) }
}
export async function DELETE(request: Request) {
  const input = await parseWrite(request,false)
  if (input instanceof Response) return input
  try {
    return await clearProgress(input.revision) ? reply({cleared:true}) : failure('Progress changed',409)
  } catch { return failure('Unable to clear progress',503) }
}
