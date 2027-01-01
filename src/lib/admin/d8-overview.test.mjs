import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { adminEditions } from './d8-editions.ts'
import { aggregate, editions, summarizeSessions } from './d8-overview.ts'

const now = Date.parse('2027-01-15T15:00Z')
const current = '2027-01-15'
test('open, idle, discarded and completed starts partition the cohort, excluding untimed completions from the median', () => {
  const row = { last_activity_on: current, edit_count: 1, break_count: 0, active_seconds: 0 }
  const engagement = summarizeSessions(
    [
      row,
      { ...row, last_activity_on: '2027-01-08' },
      { ...row, discarded_on: current },
      ...[0, 60, 120].map((active_seconds) => ({ ...row, active_seconds, completed_on: current })),
    ],
    now,
    '2027-01-01',
    90,
  )
  assert.deepEqual(engagement, {
    starts: 6,
    stale: 1,
    active: 1,
    completed: 3,
    timed: 2,
    discarded: 1,
    breaks: 0,
    edits: 6,
    medianMinutes: 1.5,
    since: '2027-01-01',
    retentionDays: 90,
  })
  assert.equal(summarizeSessions([], now, current, 90).medianMinutes, null)
})

test('reject mixed editions and incomplete records without exposing individual answers', () => {
  const original = aggregate('original', now)
  const example = JSON.parse(readFileSync(new URL('../../app/sample/example.json', import.meta.url)))
  const row = { ...example, created_at: current }
  original.add(row)
  original.add({ ...row, scores: {} })
  original.add({ ...row, answers: {} })
  original.add({ ...row, answers: { ...row.answers, __wording: 'cases-1' } })
  original.add({ answers: {}, updated_at: '2027-01-01' })
  const { report, counts } = original.finish()
  assert.equal(counts.invalid, 3)
  assert.equal(report.total, 1)
  assert.equal(counts.drafts, 1)
  assert.equal(counts.topics[0].count, 1)
  assert.deepEqual(counts.trend, [{ date: current, results: 1 }])
  assert.equal(counts.draftStages[0].count, 1)
  assert.ok(!('answers' in report))
})

test('the dashboard offers every registered edition, newest first', () => {
  assert.deepEqual(adminEditions, [
    { id: 'cases-3', label: 'Scenario edition 3' }, { id: 'cases-2', label: 'Module edition' }, { id: 'cases-1', label: 'Earlier case edition' }, { id: 'original', label: 'Original edition' },
  ])
  assert.deepEqual(editions, ['cases-3', 'cases-2', 'cases-1', 'original'])
})
