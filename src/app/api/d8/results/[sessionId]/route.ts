import { failure, reply, enabled } from '@/lib/d8/server'
import { fetchResult } from '@/lib/d8/storage'

export const dynamic = 'force-dynamic'
export async function GET(_request: Request, {params}: {params:{sessionId:string}}) {
  if (!enabled()) return failure('Not available',404)
  try {
    const result = await fetchResult(params.sessionId)
    return result ? reply(result) : failure('Result unavailable',404)
  } catch { return failure('Unable to load result',503) }
}
