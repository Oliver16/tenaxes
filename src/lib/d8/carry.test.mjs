import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { answerSets } from './freeze/sets.mjs'

// A rehearsal of a third update. The stand-in edition uses the cases-2 order with the original bank, so against
// cases-2 it has lost the NEW/ questions and three answer choices, as a real later edition will lose some.
const unwrap = m => m.default && Object.keys(m).filter(k => k !== 'module.exports').length === 1 ? m.default : m
const load = async path => unwrap(await import(path))
const { editions } = await load('./editions.ts')
const CHANGED = 'S5b.b/Common/1', LOST = 'EC-02/Cases/1'
mock.module(new URL('./editions.ts', import.meta.url), { namedExports: { newest: 'cases-8',
  editions: { ...editions, 'cases-8': { ...editions['cases-2'], bank: 'original', wording: 'original', updatesFrom: ['original', 'cases-1', 'cases-2'] } } } })
// Loaded after the stand-in, because it reads the registry.
const { updates } = await load('./updates.ts')
mock.module(new URL('./updates.ts', import.meta.url), { namedExports: { updates: { ...updates, 'cases-8': {
  original: [...updates['cases-2'].original, CHANGED], 'cases-1': [...updates['cases-2']['cases-1'], CHANGED], 'cases-2': [CHANGED],
} } } })
let source, draft, saved
mock.module(new URL('./storage.ts', import.meta.url), { namedExports: {
  sameDraftOwner: async () => true, hasPotentialDraft: async () => true, clearProgress: async () => true,
  fetchResult: async () => source, fetchProgress: async () => draft,
  saveProgress: async (answers, revision, edition, presentation) => { saved = { answers, edition, ...presentation }; return { ...saved, revision: revision + 1 } },
} })
process.env.D8_MODE = 'live'

const { route, validateAnswers, questions, cases2Bank, retiredCases2Slots } = await load('./bank.ts')
const { prepareUpdate, slotsToAskAgain } = await load('./patch.ts')
const { carriedForward, carryFrom, originOf } = await load('./edition.ts')
const update = await load('../../app/api/d8/results/[sessionId]/update/route.ts')
const progress = await load('../../app/api/d8/progress/route.ts')

const sets = answerSets()
const earlier = sets.find(s => s.name === 'earlier/replay:Target0').answers
/** A complete cases-2 result that had itself been updated from an older edition. */
const second = (() => {
  const base = sets.find(s => s.name === 'plan:template/L').answers
  const answers = { ...base, [LOST]: ['workers', 'management'] }
  const path = route(answers, 'cases-2', 9)
  assert.deepEqual([path.remaining, path.used[LOST]], [[], ['workers', 'management']])
  return path.used
})()
const request = (url, method, headers, body) => new Request('https://polyaxis.test' + url, { method, body: body && JSON.stringify(body),
  headers: { origin: 'https://polyaxis.test', 'x-d8-owner': 'guest', 'content-type': 'application/json', ...headers } })

test('no released answer is lost on the way to cases-2, so the check for lost answers changes nothing today', () => {
  for (const [slot, q] of Object.entries(questions)) {
    if (retiredCases2Slots.has(slot)) continue
    assert.equal(cases2Bank[slot].multi, q.multi)
    for (const id of q.ids) assert.ok(validateAnswers({ [slot]: q.multi ? [id] : id }, 'cases-2'), slot + ' ' + id)
    assert.deepEqual(cases2Bank[slot].exclusive, q.exclusive)
  }
})

test('an answer the new edition no longer has is asked again and never replaced', () => {
  const plan = prepareUpdate(second, 'cases-2', 20, 9)
  assert.equal(plan.edition, 'cases-8')
  for (const slot of [LOST, CHANGED]) {
    assert.ok(plan.remaining.includes(slot), slot)
    assert.equal(plan.draftAnswers[slot], undefined)
  }
  assert.ok(!slotsToAskAgain('cases-2').has(LOST))
  for (const [slot, answer] of Object.entries(plan.draftAnswers)) {
    assert.deepEqual(answer, second[slot])
    assert.ok(!slot.startsWith('NEW/'))
  }
  // The same answer without the lost choice is carried.
  assert.deepEqual(prepareUpdate({ ...second, [LOST]: ['workers'] }, 'cases-2', 20, 9).used[LOST], ['workers'])
})

test('each earlier edition updates straight to the current one, and an unfinished or unknown source does not', () => {
  for (const edition of [undefined, 'cases-1']) {
    const plan = prepareUpdate(earlier, edition, 5)
    const again = slotsToAskAgain(edition)
    assert.ok(again.has(CHANGED) && plan.remaining.length)
    assert.ok(Object.keys(plan.draftAnswers).every(slot => !again.has(slot)))
  }
  const { [CHANGED]: _, ...partial } = second
  assert.throws(() => prepareUpdate(partial, 'cases-2', 0, 9), /Incomplete source result/)
  for (const edition of ['original', 'cases-4']) assert.throws(() => slotsToAskAgain(edition), /Unknown survey edition/)
})

test('a source in any of its own orders gives the same update', () => {
  const plans = [0, 1, 63, 64, 127].map(order => prepareUpdate(second, 'cases-2', 20, order))
  for (const plan of plans) assert.deepEqual(plan, plans[0])
})

test('a second update records this source and keeps where older answers came from', async () => {
  const first = Object.keys(second).filter((_, i) => i % 3)
  source = { version: '08.9', edition: 'cases-2', orderIndex: 9, answers: second, carried: { from: 'cases-1', slots: first } }
  const response = await update.POST(request('/u', 'POST', { 'x-d8-action': 'update' }), { params: { sessionId: 'x' } })
  assert.equal(response.status, 201)
  const { carried, answers, edition } = saved
  assert.equal(edition, 'cases-8')
  assert.equal(carried.from, 'cases-2')
  assert.deepEqual(carried.slots, Object.keys(answers))
  assert.deepEqual(new Set(carried.origins['cases-1']), new Set(first.filter(slot => slot in answers)))
  for (const slot of carried.slots) assert.equal(originOf(carried, slot), first.includes(slot) ? 'cases-1' : 'cases-2')
  assert.equal(originOf(carried, LOST), undefined)

  // And a third time, the first source still stands.
  const third = carryFrom({ edition: 'cases-8', carried }, answers)
  assert.deepEqual([originOf(third, first.find(s => s in answers)), third.from], ['cases-1', 'cases-8'])
  assert.deepEqual(Object.keys(third.origins).sort(), ['cases-1', 'cases-2'])

  // A changed answer belongs to the new edition, whichever list it was in.
  const [old, recent] = ['cases-1', 'cases-2'].map(e => carried.slots.find(s => originOf(carried, s) === e))
  const kept = carriedForward({ answers, carried }, { ...answers, [old]: 'changed', [recent]: 'changed' })
  assert.deepEqual([originOf(kept, old), originOf(kept, recent), kept.slots.length], [undefined, undefined, carried.slots.length - 2])
  assert.equal(carriedForward({ answers, carried }, {}), undefined)
})

test('a first update is recorded exactly as before', () => {
  for (const [edition, from] of [[undefined, 'original'], ['cases-1', 'cases-1']]) {
    assert.equal(JSON.stringify(carryFrom({ edition }, { a: 'x', b: 'y' })), JSON.stringify({ from, slots: ['a', 'b'] }))
  }
})

test('saving an older draft keeps its carry record once a later edition is current', async () => {
  draft = { edition: 'cases-2', orderIndex: 9, answers: second, revision: 4, carried: { from: 'original', slots: Object.keys(second) } }
  const answers = { ...second, [LOST]: ['workers'] }
  const response = await progress.PUT(request('/p', 'PUT', {}, { version: '08.9', edition: 'cases-2', orderIndex: 9, revision: 4, answers }))
  assert.equal(response.status, 200)
  assert.equal(saved.edition, 'cases-2')
  assert.equal(saved.carried.from, 'original')
  assert.deepEqual(saved.carried.slots, Object.keys(second).filter(s => s !== LOST))
})
