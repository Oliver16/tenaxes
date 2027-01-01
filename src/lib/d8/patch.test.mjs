import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

// The move to cases-2, whichever edition is current. cases-3-join.test.mjs has the move to cases-3.
const load = async path => { const m = await import(path); return m.default && Object.keys(m).filter(k => k !== 'module.exports').length === 1 ? m.default : m }
const { editions } = await load('./editions.ts')
mock.module(new URL('./editions.ts', import.meta.url), { namedExports: { editions, newest: 'cases-2' } })
const { askAgain, latestEdition, prepareUpdate, slotsToAskAgain } = await load('./patch.ts')
const { route, order, retiredCases2Slots } = await load('./bank.ts')
const { case2Questions, caseQuestions, surveyQuestions } = await load('./survey-questions.ts')
const { topics } = await load('../../app/d8/profile-context.ts')
const { readPerson } = await load('../../app/d8/genome-model.ts')

const require = createRequire(import.meta.url)
const { answers } = require('../../app/sample/example.json')
const changes = require('./scenarios.json')
const carry = require('./wording-only.json')
test('scenario edition preserves routing, choice codes, answer modes and profile coverage', () => {
  assert.equal(order.length,701)
  for (const id of carry) assert.ok(changes[id])
  const stems = new Set()
  for (const [id,copy] of Object.entries(changes)) {
    assert.ok(surveyQuestions[id])
    for (const key of Object.keys(copy)) assert.ok(['stem','help','lead','options'].includes(key))
    assert.equal(askAgain.has(id),!carry.includes(id))
  }
  for (const id of order) {
    const q=caseQuestions[id]
    assert.deepEqual(Object.keys(q.options).sort(),[...q.ids].sort(),id)
    stems.add(q.stem.toLowerCase().replace(/[^a-z0-9]/g,''))
  }
  assert.equal(stems.size,701)
  const groups=Object.values(topics)
  assert.deepEqual(groups.flatMap(t=>t.slots).sort(),[...order].sort())
  assert.ok(groups.every(t=>t.profiles.length))
  assert.deepEqual(new Set(groups.flatMap(t=>t.profiles)),new Set(Object.keys(require('./catalog.json').names)))
})
test('original and cases-1 still resolve the same complete historical route',()=>{
  const prior=structuredClone(answers)
  assert.deepEqual(route(prior).used,prior)
  assert.deepEqual(route(prior,'cases-1').used,prior)
  const a=readPerson(prior,'test'), b=readPerson(prior,'test',caseQuestions)
  assert.equal(a.w.length,412)
  for(const key of ['w','cv','ps'])assert.deepEqual(a[key],b[key])
})

test('update carries answers based on the source edition and can complete without a retake',()=>{
  const prior=structuredClone(answers)
  assert.throws(()=>prepareUpdate({}))
  let plan=prepareUpdate(answers)
  assert.ok(plan.remaining.length && Object.keys(plan.used).length)
  assert.equal(plan.used.P2b, answers.P2b)
  assert.equal(prepareUpdate(answers,'cases-1',42).used.P2b, undefined)
  assert.equal(plan.used.P9a, undefined)
  assert.equal(prepareUpdate(answers,'cases-1',42).used.P9a, answers.P9a)
  for(const [key,value] of Object.entries(plan.draftAnswers)){
    assert.ok(!slotsToAskAgain().has(key))
    assert.ok(!retiredCases2Slots.has(key))
    assert.deepEqual(value,answers[key])
  }
  assert.equal(plan.used['S1.b/Clarify/1'], undefined)
  assert.equal(plan.draftAnswers['S1.b/Clarify/1'], answers['S1.b/Clarify/1'])
  const unableToCarry = route({...plan.draftAnswers, 'S1.b/Common/1': 'd'},latestEdition,0)
  assert.equal(unableToCarry.draftAnswers['S1.b/Clarify/1'], undefined)
  const canCarry = route({...plan.draftAnswers, 'S1.b/Common/1': 'a'},latestEdition,0)
  assert.equal(canCarry.used['S1.b/Clarify/1'], answers['S1.b/Clarify/1'])
  for(let i=0;i<10 && plan.remaining.length;i++){
    plan=route({...plan.draftAnswers,...Object.fromEntries(plan.remaining.map(id=>[id,answers[id] ?? case2Questions[id].ids[0]]))},latestEdition,0)
  }
  assert.deepEqual(plan.remaining,[])
  assert.deepEqual(answers,prior)
})

test('older complete results with stale conditional answers still update safely',()=>{
  const branch='S1.b/Clarify/1'
  const prior=route({...answers,'S1.b/Common/1':'d'},'cases-1')
  assert.equal(prior.used[branch],undefined)
  assert.deepEqual(prior.remaining,[])
  const update=prepareUpdate({...prior.used,[branch]:'sa'},'cases-1',25)
  assert.equal(update.draftAnswers[branch],undefined)
})
