import test from 'node:test'
import assert from 'node:assert/strict'
import {
  launch,
  activeBank,
  checkContent,
  contentSchema,
  coverageWarnings,
  differences,
  original,
} from './bank.ts'
import { parseSubmission } from './submission.ts'
import {
  rc3Order,
  rc3PrioritySchedule,
  interpretRc3,
  rc3PriorityReport,
  RC3_TOTAL,
  RC3_REVISION,
  RC3_PRIORITY_WORDING,
} from './rc3-profile.ts'
import { historicalItems } from './rc3-people.ts'
import { report } from '../admin-report.ts'
const seed = '97029e38-f2a7-4d95-a0d1-32036cc82718'
const payload = {
  seed,
  revision: RC3_REVISION,
  priorityWording: RC3_PRIORITY_WORDING,
  index: RC3_TOTAL,
  ordinary: Object.fromEntries(rc3Order(seed).map((q) => [q.slot, 2 * q.key])),
  priority: Object.fromEntries(rc3PrioritySchedule(seed).map((p) => [p.id, 1])),
}
test('the launch bank round trips without a phantom change', () => {
  assert.deepEqual(checkContent(launch, launch), [])
  assert.deepEqual(coverageWarnings(launch), [])
  assert.deepEqual(differences(launch, contentSchema.parse(JSON.parse(JSON.stringify(launch)))), [])
  assert.deepEqual(parseSubmission(payload), payload)
})
test('key, premise and wording are edition-specific for the survey, evidence, historical comparisons and analytics', () => {
  const next = structuredClone(launch)
  const prior = historicalItems(original)[0]
  const q = next.items.find((i) => i.slot === prior.slot)
  q.question = 'Revised question'
  q.premise = 'Revised premise'
  q.key *= -1
  const edited = activeBank(next, 2)
  assert.equal(parseSubmission(payload, edited), null)
  assert.equal(parseSubmission({ ...payload, bankEdition: 2 }, original), null)
  assert.equal(rc3Order(seed, edited).find((i) => i.slot === q.slot).question, q.question)
  assert.ok(!historicalItems(edited).some((i) => i.slot === q.slot))
  const score = (bank) => interpretRc3(payload.ordinary, bank).scopes.find((s) => s.id === q.claimId).score
  assert.equal(score(original), 1)
  assert.ok(score(edited) < 1)
  const now = new Date()
  assert.equal(
    report(
      [{ created_at: now.toISOString(), payload: { ...payload, bankEdition: 2 } }],
      now,
      edited,
    ).items.find((i) => i.id === q.slot).text,
    q.question,
  )
  assert.equal(historicalItems(original)[0].question, prior.question)
})
test('priority wording follows randomized side placement and never alters archived prompts', () => {
  const next = structuredClone(launch)
  const before = rc3PrioritySchedule(seed)
  next.prompts.forEach((p) => {
    p.left = 'Updated A'
    p.right = 'Updated B'
    p.stem = 'Updated ' + p.id
  })
  const bank = activeBank(next, 2)
  const result = rc3PriorityReport(seed, payload.priority, interpretRc3(payload.ordinary, bank), bank)
  assert.deepEqual(
    before.map((p) => p.id),
    result.map((p) => p.id),
  )
  for (const r of result) {
    assert.equal(r.left, r.reversed ? 'Updated B' : 'Updated A')
    assert.equal(r.stem, 'Updated ' + (r.kind === 'agenda' ? 'U' : '') + r.source)
  }
  assert.deepEqual(rc3PrioritySchedule(seed), before)
})
test('new slots, disabled items, malformed IDs, duplicate text and lost context coverage', () => {
  const next = structuredClone(launch)
  next.items[0].enabled = false
  next.items.push({ ...next.items[0], slot: 500, enabled: true, question: 'New question' })
  const edited = activeBank(next, 2)
  assert.equal(parseSubmission({ ...payload, bankEdition: 2 }, edited), null)
  const ordinary = { ...payload.ordinary, 500: 1 }
  delete ordinary[1]
  assert.ok(parseSubmission({ ...payload, bankEdition: 2, ordinary }, edited))
  assert.deepEqual(checkContent(next, launch), [])
  next.items[2].slot = 500
  assert.ok(checkContent(next, launch).length)
  next.items.forEach((q) => (q.contextFamily = 'only'))
  assert.ok(coverageWarnings(next).length)
  assert.ok(!contentSchema.safeParse({ ...launch, prompts: [] }).success)
})
