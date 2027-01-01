import 'server-only'
import { route, validateAnswers } from '@/lib/d8/bank'
import { validPresentation } from '@/lib/d8/edition'
import { catalogFor } from '@/lib/d8/catalogs'
import { adminEditions } from './d8-editions'
import { createReport, topicFor } from './d8-report'

export const editions: string[] = adminEditions.map(({ id }) => id)
export const day = 86400000
export const date = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export type Session = {
  last_activity_on: string
  completed_on: string | null
  discarded_on: string | null
  break_count: number
  edit_count: number
  active_seconds: number
}
export function summarizeSessions(rows: Session[], now: number, since: string, retentionDays: number) {
  const idle = date(now - 7 * day)
  const times: number[] = []
  let completed = 0,
    stale = 0,
    discarded = 0,
    breaks = 0,
    edits = 0
  for (const r of rows) {
    breaks += r.break_count
    edits += r.edit_count
    if (r.completed_on) {
      completed++
      if (r.active_seconds > 0) times.push(r.active_seconds)
    } else if (r.discarded_on) discarded++
    else if (r.last_activity_on <= idle) stale++
  }
  times.sort((a, b) => a - b)
  const mid = Math.floor(times.length / 2)
  const medianMinutes = times.length
    ? Math.round((times[mid] + times[Math.floor((times.length - 1) / 2)]) / 12) / 10
    : null
  return {
    since,
    starts: rows.length,
    completed,
    stale,
    breaks,
    edits,
    medianMinutes,
    timed: times.length,
    retentionDays,
    discarded,
    active: rows.length - completed - stale - discarded,
  }
}
export function aggregate(edition: string, now: number) {
  const wording = edition === 'original' ? undefined : edition
  const report = createReport(wording)
  const trend = new Map<string, number>(),
    topics = new Map<string, number>()
  const draftStages = ['0–24%', '25–49%', '50–74%', '75–99%', '100%'].map((label) => ({ label, count: 0 }))
  let results = 0,
    drafts = 0,
    updates = 0,
    invalid = 0
  function add(row: {
    answers: Record<string, unknown>
    scores?: Record<string, unknown>
    created_at?: string
    updated_at?: string
  }) {
    const { __wording, __order, __actions, __carried, ...answers } = row.answers
    if (
      __wording !== wording ||
      !validPresentation(wording, __order, __actions) ||
      !validateAnswers(answers, wording)
    ) {
      invalid++
      return
    }
    const order = __order as number | undefined
    const path = route(answers, wording, order)
    if (row.updated_at) {
      drafts++
      draftStages[Math.floor((4 * Object.keys(path.used).length) / Math.max(1, path.active.length))].count++
      if (date(Date.parse(row.updated_at)) <= date(now - 7 * day) && path.remaining.length) {
        const name = topicFor(path.remaining[0], wording)
        topics.set(name, (topics.get(name) ?? 0) + 1)
      }
      return
    }
    const slots = (__carried as { slots?: unknown } | undefined)?.slots
    const scores = row.scores
    if (
      !row.created_at ||
      path.remaining.length ||
      !scores ||
      (__carried !== undefined && (!Array.isArray(slots) || slots.some((s) => typeof s !== 'string'))) ||
      Object.keys(catalogFor(wording).names).some(
        (id) =>
          !['full', 'qualified', 'scoped', 'shared', 'hidden', 'missing'].includes(
            (scores[id] as { grade: string })?.grade,
          ),
      )
    ) {
      invalid++
      return
    }
    const carried = Array.isArray(slots) ? slots : []
    report.add(path.used, scores, carried, order)
    if (carried.length) updates++
    results++
    const d = date(Date.parse(row.created_at))
    trend.set(d, (trend.get(d) ?? 0) + 1)
  }
  return {
    add,
    finish: () => ({
      report: report.finish(),
      counts: {
        results,
        drafts,
        updates,
        invalid,
        draftStages,
        trend: Array.from(trend, ([date, results]) => ({ date, results })).reverse(),
        topics: Array.from(topics, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      },
    }),
  }
}
export type Overview = ReturnType<ReturnType<typeof aggregate>['finish']>['counts'] & {
  generated: string
  days: number
  edition: string
  editions: { edition: string; results: number; drafts: number }[]
  excluded: number
  limited: boolean
  engagement: ReturnType<typeof summarizeSessions>
  sharing: { live: number; friends: number; created: number; revoked: number; added: number }
}
