import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { answerSets, editionsOf, viewScores } from '../../lib/d8/freeze/sets.mjs'

const load = async path => { const m = await import(path); return m.default && Object.keys(m).filter(k => k !== 'module.exports').length === 1 ? m.default : m }
const real = await load('./profile-matching.ts')
const calls = []
mock.module(new URL('./profile-matching.ts', import.meta.url), { namedExports: { matchingFor: edition => (answers, profiles) => {
  calls.push([edition, answers])
  const result = real.matchingFor(edition)(answers, profiles)
  assert.equal(result, profiles)
  return result
} } })
const { presentProfiles } = await load('./profile-presentation.ts')

test('the matching step returns every profile untouched in every released edition', () => {
  const scores = viewScores()
  let seen = 0
  for (const { name, on, answers } of answerSets()) for (const edition of scores[name] ? editionsOf(on) : []) {
    const before = JSON.stringify(scores[name])
    const shown = presentProfiles(answers, scores[name], edition)
    assert.equal(Object.keys(shown).length, 82)
    assert.deepEqual(calls.at(-1), [edition, answers])
    assert.equal(JSON.stringify(scores[name]), before)
    seen += 1
  }
  assert.equal(calls.length, seen)
  assert.ok(seen > 20)
  assert.throws(() => real.matchingFor('cases-9'), /Unknown survey edition/)
})
