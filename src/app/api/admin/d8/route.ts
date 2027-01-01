import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { supabaseAdmin as db } from '@/lib/supabase-admin'
import { STORAGE_VERSION } from '@/lib/d8/storage'
import {
  aggregate,
  date,
  day,
  editions,
  summarizeSessions,
  type Overview,
  type Session,
} from '@/lib/admin/d8-overview'

export const dynamic = 'force-dynamic'
export const maxDuration = 60
const headers = { 'Cache-Control': 'private, no-store' }
const cap = 500
function source(result: boolean, edition: string, since: string, head: boolean, test = false) {
  const q = db
    .from(result ? 'd8_results' : 'd8_progress')
    .select(
      head ? '*' : result ? 'answers,scores,created_at' : 'answers,updated_at',
      head ? { head: true, count: 'exact' } : {},
    )
    .eq('version', STORAGE_VERSION)
    .eq('analytics_test', test)
  if (since) q.gte(result ? 'created_at' : 'updated_at', since)
  return edition === 'original' ? q.is('answers->>__wording', null) : q.eq('answers->>__wording', edition)
}
async function total(q: PromiseLike<{ error: unknown; count: number | null }>) {
  const { error, count } = await q
  if (error || count === null) throw Error('Count unavailable')
  return count
}
async function dashboard(edition: string, days: number) {
  const now = Date.now(),
    generated = new Date(now).toISOString()
  const since = days ? date(now - (days - 1) * day) : ''
  const [counts, tests, live, friends, config] = await Promise.all([
    Promise.all(
      editions.map(async (e) => {
        const [results, drafts] = await Promise.all(
          [true, false].map((r) => total(source(r, e, since, true))),
        )
        return { edition: e, results, drafts }
      }),
    ),
    Promise.all([true, false].map((r) => total(source(r, edition, since, true, true)))),
    total(
      db.from('d8_genome_invites').select('*', { head: true, count: 'exact' }).gt('expires_at', generated),
    ),
    total(db.from('d8_friends').select('*', { head: true, count: 'exact' })),
    db.from('d8_analytics_config').select('*').single().throwOnError(),
  ])
  const retention = config.data.retention_days
  const start = [since, date(now - (retention - 1) * day), config.data.installed_on].sort().pop()!
  const sessions: Session[] = []
  for (let i = 0; ; i += 500) {
    const { data } = await db
      .from('d8_analytics_sessions')
      .select('completed_on,discarded_on,last_activity_on,edit_count,break_count,active_seconds')
      .eq('edition', edition)
      .eq('draft_observed', true)
      .gte('started_on', start)
      .order('started_on')
      .order('analytics_id')
      .range(i, i + 499)
      .throwOnError()
    sessions.push(...data)
    if (data.length < 500) break
  }
  const events = await db.from('d8_analytics_sharing').select('*').gte('day', start).throwOnError()
  const sharing = { live, friends, created: 0, revoked: 0, added: 0 }
  for (const row of events.data) {
    sharing.created += row.invite_creations
    sharing.revoked += row.invite_revocations
    sharing.added += row.friend_additions
  }
  const selected = counts.find((e) => e.edition === edition)!
  const acc = aggregate(edition, now)
  for (const result of [true, false]) {
    const limit = Math.min(cap, result ? selected.results : selected.drafts)
    const size = result ? 20 : 100
    for (let i = 0; i < limit; i += size) {
      const { data } = await source(result, edition, since, false)
        .order(result ? 'created_at' : 'updated_at', { ascending: false })
        .order(result ? 'session_id' : 'revision')
        .range(i, Math.min(i + size, limit) - 1)
        .throwOnError()
      for (const row of data) acc.add(row as unknown as Parameters<typeof acc.add>[0])
    }
  }
  const { report, counts: stats } = acc.finish()
  const overview: Overview = {
    ...stats,
    generated,
    days,
    edition,
    editions: counts,
    excluded: tests[0] + tests[1],
    limited: selected.results > cap || selected.drafts > cap,
    sharing,
    engagement: summarizeSessions(sessions, now, start, retention),
  }
  return { overview, report }
}
export async function GET(request: Request) {
  try {
    const auth = await requireAdmin()
    if (auth.response) {
      auth.response.headers.set('Cache-Control', headers['Cache-Control'])
      return auth.response
    }
    const p = new URL(request.url).searchParams
    const edition = p.get('edition') ?? editions[0],
      days = p.get('days') ?? '0'
    if (!editions.includes(edition) || !['0', '7', '30', '90'].includes(days))
      return NextResponse.json({ error: 'Unsupported filter' }, { status: 400, headers })
    return NextResponse.json(await dashboard(edition, Number(days)), { headers })
  } catch {
    console.error('D8 analytics unavailable')
    return NextResponse.json({ error: 'Analytics temporarily unavailable' }, { status: 503, headers })
  }
}
