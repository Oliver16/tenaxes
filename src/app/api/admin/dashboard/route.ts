import { editionList, loadBank } from '@/lib/v3/bank-server'
import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { table } from '@/lib/v3/reports'
import { RC3_REVISION, RC3_PRIORITY_WORDING } from '@/lib/v3/rc3-profile'
import { parseSubmission } from '@/lib/v3/submission'
import { report, type Input, type Report } from '@/lib/admin-report'
export const dynamic = 'force-dynamic'
const smokeTest = '25acedf7-ef4a-4b49-8774-5bebf849c6b4'
export async function GET(request: Request) {
  const auth = await requireAdmin()
  if (auth.response) return auth.response
  const days = Number(new URL(request.url).searchParams.get('days') || 0)
  if (![0, 7, 30, 90].includes(days))
    return NextResponse.json({ error: 'Invalid date range' }, { status: 400 })
  const now = new Date(),
    generated = now.toISOString()
  const rows: Input[] = []
  let total = 0,
    offset = 0
  try {
    const editions = (await editionList()).map((r) => r.edition)
    const edition = Number(new URL(request.url).searchParams.get('edition') || editions[0])
    const bank = await loadBank(edition)
    if (!bank) return NextResponse.json({ error: 'Unknown survey version' }, { status: 400 })
    do {
      const query = supabaseAdmin
        .from(table)
        .select('created_at,payload', { count: 'exact' })
        .neq('id', smokeTest)
        .eq('bank_edition', edition)
        .eq('revision', RC3_REVISION)
        .eq('wording', RC3_PRIORITY_WORDING)
        .lte('created_at', generated)
      if (days)
        query.gte(
          'created_at',
          new Date(Date.parse(generated.slice(0, 10)) - (days - 1) * 86400000).toISOString(),
        )
      const { data, count, error } = await query
        .order('created_at', { ascending: false })
        .order('id')
        .range(offset, Math.min(offset + 199, 1999))
      if (error) throw error
      total = count ?? 0
      if (!data.length) break
      for (const row of data) {
        const payload = parseSubmission(row.payload, bank)
        if (payload) rows.push({ payload, created_at: row.created_at })
      }
      offset += data.length
    } while (offset < Math.min(total, 2000))
    const body: Report = {
      ...report(rows, now, bank),
      editions,
      edition,
      generated,
      total,
      days,
      excluded: offset - rows.length,
    }
    return NextResponse.json(body, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch {
    return NextResponse.json({ error: 'Could not load current survey reports.' }, { status: 500 })
  }
}
