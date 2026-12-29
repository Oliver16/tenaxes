import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { supabaseAdmin as db } from '@/lib/supabase-admin'
import { editorState, editions, published } from '@/lib/v3/bank-server'
import { contentSchema, checkContent, coverageWarnings, differences } from '@/lib/v3/bank'
import { z } from 'zod'
export const dynamic = 'force-dynamic'
const respond = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
const conflict = () =>
  respond({ error: 'The bank changed in another window. Reload before continuing.' }, 409)
export async function GET() {
  const auth = await requireAdmin()
  if (auth.response) return auth.response
  try {
    return respond(await editorState())
  } catch {
    return respond({ error: 'Could not load survey versions.' }, 503)
  }
}
const token = z.string().uuid()
const action = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    base: z.number().int().positive(),
    source: z.number().int().positive(),
  }),
  z.object({
    action: z.literal('save'),
    token,
    name: z.string().trim().min(1).max(100),
    content: contentSchema,
  }),
  z.object({ action: z.literal('publish'), token }),
])
export async function POST(req: Request) {
  const auth = await requireAdmin()
  if (auth.response) return auth.response
  if (
    req.headers.get('origin') !== new URL(req.url).origin ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    return respond({ error: 'Invalid origin' }, 403)
  const result = action.safeParse(await req.json().catch(() => null))
  if (!result.success)
    return respond(
      {
        error:
          'Check the draft fields. ' +
          result.error.issues[0].path.join('.') +
          ' ' +
          result.error.issues[0].message,
      },
      400,
    )
  const body = result.data
  try {
    const { live, draft } = await editorState()
    const edited_by = auth.user.id
    if (body.action === 'create') {
      if (draft || live.edition !== body.base) return conflict()
      const source = body.source === live.edition ? live : await published(body.source)
      if (!source) return respond({ error: 'Unknown source bank' }, 400)
      const ids = new Set(source.content.items.map((q) => q.slot))
      const content = {
        ...source.content,
        items: [
          ...source.content.items,
          ...live.content.items.filter((q) => !ids.has(q.slot)).map((q) => ({ ...q, enabled: false })),
        ],
      }
      const { error } = await db
        .from(editions)
        .insert({ edition: live.edition + 1, name: 'Survey ' + (live.edition + 1), content, edited_by })
      if (error?.code === '23505') return conflict()
      if (error) throw error
    } else {
      if (!draft || body.token !== draft.token || draft.edition !== live.edition + 1) return conflict()
      const content = body.action === 'publish' ? draft.content : body.content
      const errors = checkContent(content, live.content)
      if (body.action === 'publish') {
        errors.push(...coverageWarnings(content))
        if (!differences(live.content, content).length)
          errors.push('There are no question changes to publish.')
      }
      if (errors.length) return respond({ error: errors.slice(0, 5).join(' ') }, 422)
      const changes =
        body.action === 'publish'
          ? { published_at: new Date().toISOString() }
          : { content, name: body.name }
      const { data, error } = await db
        .from(editions)
        .update({ ...changes, edited_by })
        .eq('edition', draft.edition)
        .eq('token', body.token)
        .is('published_at', null)
        .select('edition')
        .maybeSingle()
      if (error) throw error
      if (!data) return conflict()
    }
    return respond(await editorState())
  } catch {
    return respond({ error: 'Could not confirm the bank update. Reload to check its status.' }, 503)
  }
}
