import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { openers, route } from '../../lib/d8/bank.ts'
import { prepareUpdate } from '../../lib/d8/patch.ts'
import { questionsForEdition } from '../../lib/d8/survey-questions.ts'
import { earlierAnswers, surveyScreens } from './survey-path.ts'

const E = 'cases-3', RULE = 'CU-03/Common/1', STATUS = 'CU-03/Common/1/Status'
const sample = JSON.parse(readFileSync(new URL('../sample/example.json', import.meta.url), 'utf8')).answers
const single = (...slots) => ({ kind: 'single', key: slots[0], slots })
const at = (used, slots, from) => earlierAnswers({ used }, single(...slots), from && single(...from), E)

test('an update that carried the marriage rule shows it with its follow-up', () => {
  for (const rule of ['1', '3']) {
    const old = { ...sample, [RULE]: rule }
    for (const slot of route(old).remaining) old[slot] = 'skip'
    const plan = prepareUpdate(old, undefined, 5)
    assert.equal(plan.used[RULE], rule)
    assert.ok(plan.remaining.includes(STATUS))
    const screen = surveyScreens(plan, 5).find(s => s.slots.includes(STATUS))
    assert.deepEqual(earlierAnswers(plan, screen, undefined, E), [RULE])
  }
})

test('a follow-up right after the question that opened it shows nothing, in any order', () => {
  for (let order = 0; order < 128; order += 1) {
    const screens = surveyScreens(route({ [RULE]: '1' }, E, order), order)
    const i = screens.findIndex(s => s.slots.includes(STATUS))
    assert.ok(screens[i - 1].slots.includes(RULE))
    assert.deepEqual(earlierAnswers({ used: { [RULE]: '1' } }, screens[i], screens[i - 1], E), [])
  }
  assert.deepEqual(at({ [RULE]: '1' }, [STATUS], ['P1a']), [RULE])
})

test('a skipped or unsure answer is never shown as a position', () => {
  for (const pass of ['skip', 'unsure']) {
    assert.deepEqual(at({ [RULE]: pass }, [STATUS]), [])
    for (const edition of [undefined, 'cases-1', 'cases-2', E]) {
      const used = Object.fromEntries(Object.keys(questionsForEdition(edition)).map(slot => [slot, pass]))
      for (const slot of Object.keys(used)) assert.deepEqual(openers(slot, used, edition), [], slot)
    }
  }
  // Open only because an answer was not given: there is no answer to show.
  assert.deepEqual(at({ 'S1.a/Common/1': 'skip' }, ['S1.a/D07k/limits']), [])
})

test('with several openers, only a condition that holds is shown', () => {
  const sentence = ['O5.a/Clarify/1']
  assert.deepEqual(at({ 'O5.a/Common/1': 'd', 'O5.a/Common/2': 'a', 'O5.a/Common/3': 'd' }, sentence), ['O5.a/Common/1', 'O5.a/Common/2'])
  assert.deepEqual(at({ 'O5.a/Common/1': 'd', 'O5.a/Common/2': 'd', 'O5.a/Common/3': 'sa' }, sentence), ['O5.a/Common/3'])
  // One condition was met on the last screen, so the person has just seen what opened it.
  assert.deepEqual(at({ 'O5.a/Common/1': 'd', 'O5.a/Common/2': 'a', 'O5.a/Common/3': 'sa' }, sentence, ['O5.a/Common/3']), [])
  // Half of a condition was on the last screen: the other half is still shown.
  assert.deepEqual(at({ 'O5.a/Common/1': 'd', 'O5.a/Common/2': 'a' }, sentence, ['O5.a/Common/2']), ['O5.a/Common/1'])
})

test('a card shows an opener once, never one of its own rows, and at most two', () => {
  const goals = ['budget', 'health', 'education'].map(x => 'G4a.a/Common/1/' + x)
  assert.deepEqual(at({ 'G4a.a/Common/1': 'subject' }, goals), ['G4a.a/Common/1'])
  assert.deepEqual(at({ 'EC-16/Common/2': 'a' }, ['EC-16/Common/2', 'EC-16/Common/2/Preference']), [])
  assert.equal(at({ [RULE]: '1', 'SO-01/Common/1': 'stage', 'BE-07/Common/1': 'c' }, [STATUS, 'SO-01/Clarify/1', 'BE-07/Clarify/1']).length, 2)
})
