import { NextResponse } from 'next/server'
import { isDeepStrictEqual } from 'node:util'
import { requireAdmin } from '@/lib/admin-auth'
import { supabaseAdmin as db } from '@/lib/supabase-admin'
import { checkDraft, current, present, requestSchema, TABLE, type DraftRow } from '@/lib/admin/drafts'
import { editable, EDITION } from '@/lib/admin/matching-map'

export const dynamic = 'force-dynamic'
const respond = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
const conflict = (error = 'This draft changed in another window. Reload before continuing.') => respond({ error }, 409)
const moved = 'This has changed since you opened it. Reload the page and start again.'

/** Every draft, newest first. */
export async function GET() {
  const auth = await requireAdmin()
  if (auth.response) return auth.response
  const { data, error } = await db.from(TABLE).select('*').order('updated_at', { ascending: false }).limit(500)
  if (error) return respond({ error: 'Drafts are unavailable. The d8_rule_drafts table may not be installed yet.' }, 503)
  return respond({ edition: EDITION, editable: editable(), drafts: (data as DraftRow[]).map(present) })
}

/** Saves a draft, or changes its status. Neither touches the survey or its scoring. */
export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (auth.response) return auth.response
  if (request.headers.get('origin') !== new URL(request.url).origin || !request.headers.get('content-type')?.startsWith('application/json'))
    return respond({ error: 'Invalid origin' }, 403)
  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    // A union reports one list of issues for each form it could have been. The shortest is the nearest.
    const issue = parsed.error.issues[0] as unknown as { message: string; errors?: { message: string }[][] }
    const nearest = issue.errors?.slice().sort((a, b) => a.length - b.length)[0]
    return respond({ error: 'Check the draft. ' + (nearest?.[0]?.message ?? issue.message) }, 400)
  }
  const body = parsed.data
  const by = { id: auth.user.id, email: auth.user.email ?? null }
  try {
    if (body.action === 'save') {
      let row
      try { row = checkDraft(body) } catch (e) { return respond({ error: (e as Error).message }, 422) }
      if (!isDeepStrictEqual(body.seen, row.base)) return conflict(moved)
      const signed = { ...row, author: by.id, author_email: by.email, status: 'draft' }
      if (!body.token) {
        const { data, error } = await db.from(TABLE).insert(signed).select('*').single()
        if (error?.code === '23505') return conflict('There is already an open draft for this. Reload to edit it.')
        if (error) throw error
        return respond({ draft: present(data as DraftRow) }, 201)
      }
      const { edition, kind, item, profile, ...text } = signed
      const at = db.from(TABLE).update({ ...text, decided_by: null, decided_email: null, decided_at: null })
        .eq('token', body.token).eq('edition', edition).eq('kind', kind).eq('item', item).in('status', ['draft', 'approved'])
      const { data, error } = await (profile ? at.eq('profile', profile) : at.is('profile', null)).select('*').maybeSingle()
      if (error) throw error
      return data ? respond({ draft: present(data as DraftRow) }) : conflict()
    }
    const found = await db.from(TABLE).select('*').eq('id', body.id).eq('token', body.token).maybeSingle()
    if (found.error) throw found.error
    if (!found.data) return conflict()
    const draft = found.data as DraftRow
    const allowed: Record<string, string[]> = { draft: ['approved', 'rejected'], approved: ['draft', 'rejected', 'applied'], rejected: ['draft'], applied: [] }
    if (!allowed[draft.status].includes(body.status)) return respond({ error: 'A draft cannot go from ' + draft.status + ' to ' + body.status }, 422)
    if (body.status === 'approved' && !editable()) return respond({ error: 'This edition is released, so its questions and rules are frozen' }, 422)
    if (body.status === 'approved' && present(draft).stale) return respond({ error: 'The text has changed since this draft was written. Reject it and write a new one.' }, 422)
    if (body.status === 'applied' && !isDeepStrictEqual(JSON.parse(JSON.stringify(current(draft) ?? null)), draft.value))
      return respond({ error: 'This version of the site does not have the change yet. Apply the draft, deploy it, and then mark it.' }, 422)
    const { data, error } = await db.from(TABLE)
      .update({ status: body.status, decided_by: by.id, decided_email: by.email, decided_at: new Date().toISOString() })
      .eq('id', body.id).eq('token', body.token).select('*').maybeSingle()
    if (error?.code === '23505') return conflict('There is already another open draft for this.')
    if (error) throw error
    return data ? respond({ draft: present(data as DraftRow) }) : conflict()
  } catch {
    return respond({ error: 'Could not save the draft. Reload to check its status.' }, 503)
  }
}
