import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { route } from '../../lib/d8/bank.ts'
import { case2Questions } from '../../lib/d8/survey-questions.ts'
import { secondCase, surveyScreens } from './survey-path.ts'

const { pairs } = JSON.parse(readFileSync(new URL('./survey-cards.json', import.meta.url), 'utf8'))

test('every released pair keeps its second-case wording in both orders', () => {
  for (const pair of pairs) for (const [i, slot] of pair.slots.entries()) {
    const first = case2Questions[slot]
    assert.equal(first.slot, slot)
    const last = first.stem.replaceAll('**', '').split(/(?<=[.!?])\s+/).at(-1)
    assert.deepEqual(secondCase(pair, first), { intro: pair.switches[i], prompt: pair.prompt ?? last }, pair.id)
    assert.ok(pair.switches[i] && last)
  }
})

test('a pair can ask its second case differently depending on which came first', () => {
  const pair = { id: 'X', rule: null, slots: ['fee', 'rally'], switches: ['Now a rally.', 'Now a gun.'], prompts: ['Lower the rally fee?', 'Lower the gun fee?'], prompt: 'Unused' }
  assert.deepEqual(secondCase(pair, { slot: 'fee', stem: 'A. B.' }), { intro: 'Now a rally.', prompt: 'Lower the rally fee?' })
  assert.deepEqual(secondCase(pair, { slot: 'rally', stem: 'A. B.' }), { intro: 'Now a gun.', prompt: 'Lower the gun fee?' })
  // The general rule screen does not change which case counts as first.
  const { prompts, prompt, ...plain } = pair
  assert.equal(secondCase(plain, { slot: 'rally', stem: 'One **thing**. The **point**.' }).prompt, 'The point.')
})

test('cards come from the edition of the route, and a route without modules has none', () => {
  const modular = route({}, 'cases-2', 3)
  assert.equal(modular.edition, 'cases-2')
  assert.ok(surveyScreens(modular, 3).some(s => s.kind === 'pair') && surveyScreens(modular, 3).some(s => s.kind === 'grid'))
  for (const edition of [undefined, 'cases-1']) assert.ok(surveyScreens(route({}, edition), 3).every(s => s.kind === 'single'))
  assert.throws(() => surveyScreens({ ...modular, edition: 'cases-9' }, 3), /Unknown survey edition/)
})
