import test from 'node:test'
import assert from 'node:assert/strict'
import {questions} from './bank.ts'
import {ladder, surveyChoices} from '../../app/d8/genome-map.ts'

test('traditional morality follow-ups display their own topic heading', () => {
  for (const suffix of ['Example', 'Funding', 'Schooling']) {
    assert.equal(questions['CU-06/Repair/' + suffix].lead, 'How should government promote traditional moral standards?')
  }
})

test('all D8 presentation orders preserve IDs and put non-steps last', () => {
  const counts = {ladder:0, agreement:0, multi:0, other:0}
  const cumulative = []
  for (const q of Object.values(questions)) {
    const ids = [...q.ids]
    const shown = surveyChoices(q.slot, q.ids)
    assert.deepEqual(q.ids, ids)
    assert.deepEqual([...shown].sort(), [...ids].sort(), q.slot)
    const rail = ladder(q.slot, shown)
    if (q.multi || ids.includes('sa')) {
      assert.deepEqual(shown, ids)
      counts[q.multi ? 'multi' : 'agreement']++
    } else if (rail) {
      counts.ladder++
      assert.ok(rail.size >= 3)
      assert.deepEqual([...rail], shown.slice(0, rail.size), q.slot)
      if ([...rail].some(k => /^also\b/i.test(q.options[k]))) cumulative.push(q.slot)
    } else counts.other++
  }
  assert.deepEqual(counts, {ladder:190,agreement:319,multi:96,other:96})
  assert.deepEqual(cumulative,['EC-13/Common/1','EC-14/Common/1'])
})

test('separate exceptions and keep conditions between forbidden and discretionary', () => {
  for(const slot of ['EC-23/Common/1','S1.c/Common/1']) {
    const ids = questions[slot].ids
    assert.deepEqual([...ladder(slot,ids)],ids.slice(0,3))
  }
  const slot='EC-15/Common/1'
  assert.deepEqual(surveyChoices(slot,questions[slot].ids),['opposed','other','permitted','required'])
  assert.deepEqual(surveyChoices(slot,['opposed','required']),['opposed','required'])
})

