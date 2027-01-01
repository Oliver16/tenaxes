import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { surveyQuestions as questions } from './survey-questions.ts'
import { order, route } from './bank.ts'

const require = createRequire(import.meta.url)
const original = require('./bank.generated.json').questions
const copy = require('./survey-copy.json')
test('survey revisions change only wording, preserving choices, conditions and stored answers', () => {
  assert.equal(original.length, 701)
  for (const key of Object.keys(copy)) assert.ok(order.includes(key), key)
  for (const { stem, options, ...source } of original) {
    const { stem: text, options: labels, ...current } = questions[source.slot]
    assert.deepEqual(current, source)
    assert.deepEqual(Object.keys(labels), Object.keys(options))
    assert.ok(Object.values(labels).every(v => v.trim()))
    assert.equal(text.split('**').length % 2, 1)
  }
  assert.equal(new Set(Object.values(questions).map(q => q.stem.toLowerCase().replace(/[^a-z0-9]/g,''))).size, 701)
})
test('profit entitlement and payout rule retain independent responses', () => {
  const a = order[31], b = order[33]
  assert.ok(questions[a].multi)
  assert.ok(!questions[b].multi)
  assert.match(questions[b].stem, /payout rule/)
  assert.deepEqual(route({ [a]: ['1','3'], [b]: 'shared' }).used, { [a]: ['1','3'], [b]: 'shared' })
})
