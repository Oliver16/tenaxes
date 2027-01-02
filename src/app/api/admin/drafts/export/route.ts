import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { supabaseAdmin as db } from '@/lib/supabase-admin'
import { EXPORT_FORMAT, TABLE } from '@/lib/admin/drafts'
import { EDITION } from '@/lib/admin/matching-map'

export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'private, no-store' }

/** Approved drafts, as the file that scripts/cases-3/apply_drafts.py reads. */
export async function GET() {
  const auth = await requireAdmin()
  if (auth.response) return auth.response
  const { data, error } = await db.from(TABLE)
    .select('id,edition,kind,item,profile,base,value,note,old_answers,status,author_email,decided_email,decided_at')
    .eq('edition', EDITION).eq('status', 'approved').order('created_at')
  if (error) return NextResponse.json({ error: 'Drafts are unavailable' }, { status: 503, headers })
  return new NextResponse(JSON.stringify({ format: EXPORT_FORMAT, exported_at: new Date().toISOString(), drafts: data }, null, 1) + '\n', {
    headers: { ...headers, 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="approved-drafts.json"' },
  })
}
