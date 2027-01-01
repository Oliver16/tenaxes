import test from 'node:test'
import assert from 'node:assert/strict'
import { friendChoices } from './friend-selector.ts'
import { visiblePositions, COMPARISON_VERSION } from './genome-model.ts'

test('saved friends use the overlay person index after filtering, even with duplicate labels', () => {
  const snapshot = visiblePositions({}, 'cases-2')
  const first = {id:'a', label:'Alex', snapshot}
  const second = {...first, id:'b'}
  const older = {id:'old', label:'Earlier', snapshot:visiblePositions({}, 'cases-1')}
  const unknown = {id:'bare', label:'Unknown', snapshot:{...snapshot, version:COMPARISON_VERSION}}
  const choices = friendChoices([older, first, unknown, second], 'cases-2')
  assert.deepEqual(choices.available, [first, second])
  assert.deepEqual(choices.unavailable, ['Earlier','Unknown'])
  assert.deepEqual([...choices.values], [['a','p:1'],['b','p:2']])
  assert.deepEqual([...friendChoices([older,second], 'cases-2').values], [['b','p:1']])
  assert.deepEqual([...friendChoices([older,second], 'cases-1').values], [['old','p:1']])
})

test('original results compare only against known original snapshots', () => {
  const original = {id:'a', label:'Taylor', snapshot:visiblePositions({})}
  const malformed = {id:'b', label:'Invalid', snapshot:{...original.snapshot, positions:{}}}
  const choices = friendChoices([malformed,original])
  assert.deepEqual(choices.available,[original])
  assert.deepEqual(choices.unavailable,['Invalid'])
})
