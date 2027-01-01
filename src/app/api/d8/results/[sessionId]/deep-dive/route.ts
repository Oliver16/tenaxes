import { randomUUID } from 'node:crypto'
import { enabled, reply, failure } from '@/lib/d8/server'
import { fetchResult } from '@/lib/d8/storage'
import { supabaseAdmin as db } from '@/lib/supabase-admin'
import {
  editQuestions,
  accept,
  prepare,
  generate,
  requestSchema,
  rubric,
  sections,
  type Dive,
} from '@/lib/d8/deep-dive'

export const dynamic = 'force-dynamic'
export const maxDuration = 120
type Context = { params: { sessionId: string } }
const table = 'd8_deep_dives'
function model() {
  return process.env.D8_DEEP_DIVE === 'on' && process.env.OPENAI_API_KEY
    ? (process.env.D8_DEEP_DIVE_MODEL || process.env.OPENAI_ANALYSIS_MODEL || '').trim()
    : ''
}
function view(history: Dive[]) {
  const latest = history.at(-1)
  return reply({
    generation: latest?.generation ?? null,
    upgradeAvailable: !!latest && latest.rubric !== rubric,
    available: Boolean(model()),
    revision: history.length,
    history,
    rubric,
    sections,
  })
}
async function handle(req: Request, { params: { sessionId: id } }: Context, method: string) {
  if (!enabled()) return failure('unavailable', 404)
  if (
    method !== 'GET' &&
    (req.headers.get('origin') !== new URL(req.url).origin || req.headers.get('x-d8-action') !== 'deep-dive')
  )
    return failure('denied', 403)
  let lease: string | undefined
  try {
    const result = await fetchResult(id)
    if (!result) return failure('unavailable', 404)
    if (method === 'DELETE') {
      const { error } = await db
        .from(table)
        .update({ history: [], revision: 0, lease: null, lease_until: null })
        .eq('session_id', id)
      if (error) throw Error()
      return view([])
    }
    const { data, error } = await db.from(table).select('history').eq('session_id', id).maybeSingle()
    if (error) throw Error()
    const history: Dive[] = data?.history ?? []
    if (method === 'GET') return view(history)
    const provider = model()
    if (!provider) return failure('disabled', 503)
    if (req.headers.get('content-type')?.split(';')[0] !== 'application/json')
      return failure('json_required', 415)
    if (Number(req.headers.get('content-length')) > 16384) return failure('too_large', 413)
    const text = await req.text()
    if (text.length > 16384) return failure('too_large', 413)
    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      return failure('invalid_request', 400)
    }
    const parsed = requestSchema.safeParse(body)
    if (!parsed.success) return failure('invalid_request', 400)
    const { replies, revision, generation } = parsed.data
    const latest = history.at(-1)
    if (revision !== history.length || generation !== (latest?.generation ?? null))
      return failure('stale', 409)
    const previous = latest?.rubric === rubric ? latest : undefined
    if (Object.keys(replies).some((k) => !previous?.questions.some((q) => q.id === k)))
      return failure('unknown_question', 400)
    if (previous && previous.questions.every((q) => previous.replies[q.id] === replies[q.id]))
      return view(history)
    const packet = prepare(
      result,
      previous,
      replies,
      history.find((v) => v.generation === generation),
    )
    if (
      packet.mode === 'initial' &&
      new Set(packet.sources.filter((s) => s.kind === 'answer').map((s) => s.topic)).size < 2
    )
      return failure('insufficient_evidence', 422)
    const token = randomUUID()
    const reserve = await db.rpc('d8_reserve_dive', {
      p_id: id,
      p_revision: revision,
      p_lease: token,
      p_generation: generation,
    })
    if (reserve.error) throw Error()
    if (reserve.data === 'limit') return failure('limit', 429)
    if (reserve.data !== 'ok') return failure(reserve.data === 'busy' ? 'busy' : 'stale', 409)
    lease = token
    let report: Dive
    try {
      report = accept(await generate(packet, provider), packet, previous, replies, provider)
      if (packet.mode === 'initial') report = await editQuestions(report).catch(() => report)
    } catch {
      return failure('generation_failed', 502)
    }
    report.revision = revision + 1
    const next = [...history, report]
    const saved = await db
      .from(table)
      .update({ history: next, revision: revision + 1, lease: null, lease_until: null })
      .eq('session_id', id)
      .eq('revision', revision)
      .eq('lease', lease)
      .select('revision')
      .maybeSingle()
    if (saved.error) throw Error()
    if (!saved.data) return failure('stale', 409)
    lease = undefined
    return view(next)
  } catch {
    return failure('temporarily_unavailable', 503)
  } finally {
    if (lease)
      try {
        await db
          .from(table)
          .update({ lease: null, lease_until: null })
          .eq('session_id', id)
          .eq('lease', lease)
      } catch {
        /* The lease expires independently. */
      }
  }
}
export function GET(req: Request, ctx: Context) {
  return handle(req, ctx, 'GET')
}
export function POST(req: Request, ctx: Context) {
  return handle(req, ctx, 'POST')
}
export function DELETE(req: Request, ctx: Context) {
  return handle(req, ctx, 'DELETE')
}
