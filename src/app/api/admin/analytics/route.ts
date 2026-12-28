import { resolveBank } from '@/lib/admin/bank-scope'
import { empty, tally, type WindowedItem, type Submission } from '@/lib/item-stats'
import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import type { AnalyticsData } from '@/lib/analytics'
import { aggregateByDay, computeAxisAggregates, computeFlavorPopularity } from '@/lib/analytics-utils'
import { requireAdmin } from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'

async function pages<T>(query: (start: number, end: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>, consume: (row: T) => void) {
  let offset = 0
  while (true) {
    const {data, error} = await query(offset, offset + 249)
    if (error) throw error
    if (!data?.length) break
    data.forEach(row => consume(row as T))
    offset += data.length
  }
}

export async function GET() {
  const auth = await requireAdmin()
  if (auth.response) return auth.response

  try {
    const items = new Map<string, WindowedItem>()
    await pages<{id:number; bank_version:string; axis_id:string; text:string; question_type:string}>(
      (a,b) => supabaseAdmin.from('questions').select('id,bank_version,axis_id,text,question_type').order('id').range(a,b),
      q => items.set(q.bank_version + '/' + q.id, {
        ...empty(), week:empty(), month:empty(), id:q.id, bank:q.bank_version, text:q.text, axis:q.axis_id, kind:q.question_type,
        topic:'Unclassified', family:'Unclassified'
      }))
    await pages<{question_id:number; bank_version:string; policy_domain:string; item_family:string}>(
      (a,b) => supabaseAdmin.from('question_metadata').select('question_id,bank_version,policy_domain,item_family').order('question_id').order('bank_version').range(a,b),
      m => {
        const item = items.get(m.bank_version + '/' + m.question_id)
        if (item) {
          item.topic = m.policy_domain || item.topic
          item.family = m.item_family || item.family
        }
      })
    const now = new Date()
    const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    const day = 86400000
    const recentSessions: string[] = []
    const days: {created_at:string}[] = []
    let totalResponses = 0, responsesLast7Days = 0
    await pages<Submission & {created_at:string;session_id:string}>(
      (a,b) => supabaseAdmin.from('survey_responses').select('created_at,session_id,bank_version,responses,skipped_ids')
        .lte('created_at', now.toISOString()).order('created_at',{ascending:false}).order('session_id').range(a,b),
      row => {
        totalResponses++
        if (recentSessions.length < 10) recentSessions.push(row.session_id)
        const time = Date.parse(row.created_at)
        if (time >= start - 6*day) responsesLast7Days++
        if (time >= start - 29*day) days.push({created_at:new Date(time).toISOString()})
        tally(items,row,Math.ceil((start-time)/day))
      })
    const dailyCounts = aggregateByDay(days, now)
    const responsesLast30Days = days.length
    const {bank} = await resolveBank(null)
    const results: Array<{core_axes:any[]; facets:any[]; top_flavors:any[]}> = []
    await pages<typeof results[number]>((a,b) => supabaseAdmin.from('survey_results')
      .select('core_axes,facets,top_flavors').eq('bank_version',bank).lte('completed_at',now.toISOString()).order('session_id').range(a,b),
      row => results.push(row))
    const axisAggregates = computeAxisAggregates(results)
    const flavorPopularity = computeFlavorPopularity(results)

    const payload: AnalyticsData = {
      bank,
      items: Array.from(items.values()).filter(item => item.n),
      totalResponses: totalResponses || 0,
      responsesLast7Days: responsesLast7Days || 0,
      responsesLast30Days: responsesLast30Days || 0,
      dailyCounts,
      axisAggregates,
      flavorPopularity,
      recentSessions
    }

    return NextResponse.json(payload)
  } catch (error) {
    console.error('Error fetching analytics:', error)
    return NextResponse.json({ error: 'Failed to fetch analytics data' }, { status: 500 })
  }
}
