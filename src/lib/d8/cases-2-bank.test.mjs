import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { questions, retiredCases2Slots, route, validateAnswers } from './bank.ts'
import { case2Questions, caseQuestions, questionsForEdition, surveyQuestions } from './survey-questions.ts'

const require = createRequire(import.meta.url)
const { answers } = require('../../app/sample/example.json')
const { modules, orders } = require('./cases-2-order.json')
const additions = require('../../../d8_runtime/cases-2-additions.json')
const transition = ['EC-16/D07g/transition', 'EC-16/D07g/endpoint']
const moduleById = new Map(modules.map(module => [module.id, module]))

test('all 128 orders include each complete topic once and preserve the routed answer set', () => {
  assert.equal(orders.length, 128)
  assert.equal(new Set(orders.map(order => order.join())).size, 128)
  const historical = route(answers)
  const withoutChanges = slot => !retiredCases2Slots.has(slot) && !transition.includes(slot) && !slot.startsWith('NEW/')
  const expected = historical.active.filter(withoutChanges).sort()
  const modern = Object.fromEntries(Object.entries(answers).filter(([slot]) => !retiredCases2Slots.has(slot)))
  for (const [index, order] of orders.entries()) {
    const path = route(modern, 'cases-2', index)
    assert.deepEqual(path.modules.map(module => module.id), order)
    assert.deepEqual(path.modules.flatMap(module => module.slots), path.active)
    assert.deepEqual(path.active.filter(withoutChanges).sort(), expected)
    assert.equal(new Set(path.active).size, path.active.length)
    assert.equal(order.length, moduleById.size)
    const previous = new Map()
    for (const [position, module] of path.modules.entries()) {
      assert.equal(module.part, 1 + Math.floor(position / 16))
      assert.ok(module.lead)
      assert.ok(!previous.has(module.chapter) || position - previous.get(module.chapter) > 4)
      previous.set(module.chapter, position)
      for (const required of moduleById.get(module.id).after) assert.ok(order.indexOf(required) < position)
    }
  }
})

test('transition questions follow both prerequisites in every order and shut when either fails', () => {
  const ownership = 'EC-01/Common/1/Detail'
  const current = 'PH-04/Common/1'
  const endpoint = 'PH-04/Common/2'
  for (const [index, order] of orders.entries()) {
    const accepted = route({ [current]: 'replace', [ownership]: 'worker_coop' }, 'cases-2', index)
    const expectModule = order[Math.max(order.indexOf('chg-econ'), order.indexOf('own-mix'))]
    assert.deepEqual(accepted.modules.find(module => module.id === expectModule).slots.slice(-2), transition)
    assert.ok(accepted.active.indexOf(ownership) < accepted.active.indexOf(transition[0]))
    assert.ok(accepted.active.indexOf(endpoint) < accepted.active.indexOf(transition[0]))
    const byLongRun = route({ [endpoint]: 'replace', [ownership]: 'public' }, 'cases-2', index)
    assert.ok(byLongRun.active.includes(transition[1]))
    for (const rejected of [{ [current]: 'keep', [endpoint]: 'deep', [ownership]: 'worker_coop' }, { [current]: 'replace', [ownership]: 'working' }]) {
      const closed = route({ ...rejected, [transition[0]]: 'sa', [transition[1]]: 'sa' }, 'cases-2', index)
      assert.ok(!closed.active.includes(transition[0]))
      assert.equal(closed.draftAnswers[transition[0]], undefined)
    }
  }
  assert.ok(transition.every(slot => route({}).active.includes(slot)))
})

test('new, retired and extended slots validate by edition and keep their own copy', () => {
  const latest = route({}, 'cases-2', 0)
  assert.equal(Object.keys(additions).length, 10)
  for (const [slot, question] of Object.entries(additions)) {
    assert.ok(latest.remaining.includes(slot))
    assert.deepEqual(case2Questions[slot], question)
    assert.equal(questions[slot], undefined)
    assert.ok(validateAnswers({ [slot]: question.ids[0] }, 'cases-2'))
    assert.ok(!validateAnswers({ [slot]: question.ids[0] }, 'cases-1'))
  }
  for (const slot of retiredCases2Slots) {
    assert.ok(!latest.active.includes(slot))
    assert.ok(!case2Questions[slot])
    assert.ok(validateAnswers({ [slot]: questions[slot].ids[0] }, 'cases-1'))
    assert.ok(!validateAnswers({ [slot]: questions[slot].ids[0] }, 'cases-2'))
  }
  for (const slot of ['EC-02/Cases/1', 'EC-02/Cases/2']) {
    assert.equal(case2Questions[slot].options.management, 'Company management')
    assert.ok(validateAnswers({ [slot]: ['management'] }, 'cases-2'))
    assert.ok(!validateAnswers({ [slot]: ['management'] }, 'cases-1'))
    assert.equal(case2Questions[slot].ids.length, caseQuestions[slot].ids.length + 1)
  }
  assert.equal(questionsForEdition(), surveyQuestions)
  assert.equal(questionsForEdition('cases-1'), caseQuestions)
  assert.equal(questionsForEdition('cases-2'), case2Questions)
  for (const invalid of [undefined, -1, 128, 1.5]) assert.throws(() => route({}, 'cases-2', invalid), /Invalid survey order/)
})

test('late slots are in their topic and follow the same answer conditions', () => {
  const authority = 'G4a.a/D07e/authority'
  const goals = 'G4a.a/Common/1'
  const pilotRuns = [
    ['S1.b/Common/1', ['NEW/duty-own-government', 'NEW/duty-abusive-government', 'S1.b/P87/duty']],
    ['BE-01/D08/identity', ['BE-01/P87/sustain']],
    ['W2b.c/D07e/threshold', ['W2b.c/P87/purposes']],
  ]
  const path = route({ [authority]: 'a', [goals]: 'voters' }, 'cases-2', 52)
  for (const [precedes, slots] of pilotRuns) {
    const topic = path.modules.find(item => item.slots.includes(precedes))
    const afterAnchor = topic.slots.indexOf(precedes) + 1
    assert.deepEqual(topic.slots.slice(afterAnchor, afterAnchor + slots.length), slots)
  }
  const areas = ['budget','health','education','defense','climate'].map(suffix => goals + '/' + suffix)
  const position = path.active.indexOf(authority)
  assert.deepEqual(path.active.slice(position + 1, position + 1 + areas.length), areas)
  const removed = route({ [authority]: 'd', [goals]: 'voters' }, 'cases-2', 52)
  assert.ok(areas.every(slot => !removed.active.includes(slot)))
})
