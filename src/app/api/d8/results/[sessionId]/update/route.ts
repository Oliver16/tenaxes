import { enabled, failure, reply, VERSION } from '@/lib/d8/server'
import { fetchResult, sameDraftOwner, saveProgress } from '@/lib/d8/storage'
import { drawOrder, newest } from '@/lib/d8/edition'
import { prepareUpdate } from '@/lib/d8/patch'

export const dynamic = 'force-dynamic'

// One direct, create-only migration. The caller cannot override carried
// answers, the selected source edition, or the new order in this request.
export async function POST(request: Request, {params}: {params:{sessionId:string}}) {
  if (!enabled()) return failure('Unavailable',404)
  const copy = request.headers.get('x-d8-action') === 'copy'
  if (request.headers.get('origin') !== new URL(request.url).origin ||
      (!copy && request.headers.get('x-d8-action') !== 'update') || !request.headers.get('x-d8-owner'))
    return failure('Request denied',403)
  try {
    if (!await sameDraftOwner(request)) return failure('Account changed. Reload the result.',412)
    const source = await fetchResult(params.sessionId)
    if (!source) return failure('Result unavailable',404)
    if (copy) {
      const draft = await saveProgress(source.answers, 0, source.edition, source)
      return draft ? reply({revision:draft.revision},201) : failure('An existing draft must be finished or discarded first.',409)
    }
    if (source.version !== VERSION || source.edition === newest) return failure('No update available',422)
    const orderIndex = drawOrder()
    const plan = prepareUpdate(source.answers, source.edition, orderIndex)
    const answers = plan.draftAnswers ?? plan.used
    const from = source.edition === 'cases-1' ? 'cases-1' : 'original'
    const draft = await saveProgress(answers, 0, newest, { orderIndex, carried:{from,slots:Object.keys(answers)} })
    if (!draft) return failure('An existing draft must be finished or discarded first.',409)
    return reply({ revision:draft.revision, edition:draft.edition, orderIndex },201)
  } catch {
    return failure('Unable to prepare your update. Your original result is unchanged.',503)
  }
}
