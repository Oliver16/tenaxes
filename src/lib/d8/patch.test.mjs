import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { askAgain, prepareUpdate } from './patch.ts'
import { route, order } from './bank.ts'
import { caseQuestions, surveyQuestions } from './survey-questions.ts'
import { topics } from '../../app/d8/profile-context.ts'
import { readPerson } from '../../app/d8/genome-model.ts'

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
test('update starts with only compatible reachable answers, then recomputes the complete path',()=>{
  const prior=structuredClone(answers)
  assert.throws(()=>prepareUpdate({}))
  let plan=prepareUpdate(answers)
  assert.ok(plan.remaining.length && Object.keys(plan.used).length)
  for(const [key,value] of Object.entries(plan.used)){
    assert.ok(!askAgain.has(key))
    assert.deepEqual(value,answers[key])
  }
  for(let i=0;i<10 && plan.remaining.length;i++){
    plan=route({...plan.used,...Object.fromEntries(plan.remaining.map(id=>[id,answers[id]]))})
  }
  assert.deepEqual(plan.used,prior)
  assert.deepEqual(answers,prior)
  const a=readPerson(prior,'test'), b=readPerson(plan.used,'test',caseQuestions)
  assert.equal(a.w.length,412)
  for(const key of ['w','cv','ps'])assert.deepEqual(a[key],b[key])
})
