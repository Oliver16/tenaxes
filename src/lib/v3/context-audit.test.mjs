import assert from 'node:assert/strict'
import test from 'node:test'
import { contextName, impact, proposal, reviewCases } from './context-audit.ts'
import { launch, original, checkContent, coverageWarnings } from './bank.ts'
import { interpretRc3 } from './rc3-profile.ts'
const all = Object.fromEntries(launch.items.map((q) => [q.slot, q.key * 2]))
test('all published situations are named and duplicate aliases cannot simulate independent evidence', () => {
  const ids = new Set(launch.items.map((q) => q.contextFamily))
  const names = Array.from(ids, contextName)
  assert.equal(ids.size, 255)
  assert.equal(new Set(names).size, 255)
  assert.ok(names.every((s) => !s.startsWith('ctx:') && !s.startsWith('Separate situation')))
  const next = structuredClone(launch)
  next.items[0].contextFamily = 'STEEL   tariffs and domestic jobs'
  assert.ok(checkContent(next, launch).length)
})
test('audit changes are disjoint and the launch safeguards stop both false corroborations', () => {
  let items = launch.items
  const slots = reviewCases.flatMap((c) => c.groups.flatMap((g) => g.slots))
  assert.equal(slots.length, 47)
  assert.equal(new Set(slots).size, slots.length)
  const risks = []
  for (const r of reviewCases) {
    const p = proposal(items, r)
    assert.equal(p.edited, false)
    assert.equal(p.applied, false)
    assert.equal(p.blocked, coverageWarnings({ ...launch, items: p.next }).length > 0)
    if (p.blocked) {
      risks.push(p.affected.map((i) => i.slot))
      continue
    }
    items = p.next
    assert.ok(proposal(items, r).applied)
  }
  assert.deepEqual(risks, [
    [226, 235, 347, 348],
    [198, 202, 204, 210],
    [307, 337, 351, 352],
  ])
  assert.equal(new Set(items.map((i) => i.contextFamily)).size, 245)
  assert.deepEqual(checkContent({ ...launch, items }, launch), [])
  assert.deepEqual(coverageWarnings({ ...launch, items }), [])
})
test('preview counts agree with scoring at full numeric coverage for all 128 readings', () => {
  const items = reviewCases.reduce((a, r) => proposal(a, r).next, launch.items)
  const base = interpretRc3(all, original)
  const updated = interpretRc3(all, { ...original, items })
  const rows = impact(
    original.items,
    items,
    items.map((q) => q.claimId),
  )
  assert.equal(rows.length, 128)
  const changed = []
  for (const [i, r] of [...updated.scopes, ...updated.commitments].entries()) {
    const prev = [...base.scopes, ...base.commitments][i]
    const { before, after } = rows[i]
    assert.equal(prev.score, r.score)
    for (const [a, b] of [
      [prev, before],
      [r, after],
    ]) {
      assert.equal(a.contexts, b.total)
      assert.equal(a.positiveContexts, b.positive)
      assert.equal(a.negativeContexts, b.negative)
      assert.equal(a.status === 'backed', b.eligible)
    }
    if (before.eligible !== after.eligible) changed.push(r.id)
  }
  assert.deepEqual(changed.sort(), [
    'commitment-34',
    'constitution.amendment',
    'democracy.legitimacy',
    'econ.bargaining',
  ])
})
test('editorial review does not silently overwrite revised questions, premises, or custom groups', () => {
  for (const property of ['premise', 'question', 'contextFamily']) {
    const items = structuredClone(launch.items)
    items.find((q) => q.slot === 106)[property] = 'Modified by editor'
    assert.ok(
      proposal(
        items,
        reviewCases.find((c) => c.groups.some((g) => g.slots.includes(106))),
      ).edited,
    )
  }
})
