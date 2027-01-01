import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cardDetails } from './card-details.ts'
import { shortForm } from './question-text.ts'
import { buildGenome } from './genome-model.ts'
import catalog from '../../lib/d8/cases-3-catalog.json' with { type: 'json' }
import noPosition from './no-position-cases-3.json' with { type: 'json' }
import readings from './readings-cases-3.json' with { type: 'json' }
import sample from '../sample/example.json' with { type: 'json' }

const python = code => JSON.parse(execFileSync('python3', ['-c', code], { cwd: new URL('../../../', import.meta.url), encoding: 'utf8', maxBuffer: 2 ** 28 }))
const surveys = python(`import json, random
from d8_runtime._cases3.export89 import evaluate89
bank = json.load(open('d8_runtime/cases-3-bank.json'))['questions']
pick = random.Random(5)
def answer(q):
    if pick.random() < .12: return pick.choice(['skip', 'unsure'])
    if not q['multi']: return pick.choice(q['ids'])
    some = [c for c in q['ids'] if c not in q['exclusive']]
    return pick.sample(some, min(len(some), pick.randint(1, 2)))
out = []
for _ in range(25):
    a = {s: answer(q) for s, q in bank.items()}
    out.append([a, evaluate89(a)])
print(json.dumps(out))`)
const built = surveys.map(([answers, scores]) => ({ answers, ...buildGenome(answers, scores, undefined, 'cases-3') }))

test('the answers that take no position are the ones the scorer names', () => {
  assert.deepEqual(noPosition, python(`import json
from d8_runtime._cases3 import answers as a
print(json.dumps(dict(always=a.NO_POSITION, definite=a.DEFINITE_OTHER, more=a.MORE_NO_POSITION)))`))
})

test('each defining belief is in one group, and the groups add up', () => {
  let mixed = 0, open = 0
  for (const { C } of built) for (const [id, card] of Object.entries(C.cards)) {
    const rules = Object.entries(catalog.rules[id]).filter(([, r]) => r.role === 'Core'), row = C.people['01'][id]
    const claims = [...card.agree, ...card.differ, ...card.both.map(b => b.claims), ...card.open.map(o => o.claims)]
    assert.equal(claims.length, new Set(rules.map(([, r]) => r.family)).size, id)
    assert.equal(new Set(claims.flat()).size, claims.flat().length, id)
    assert.equal(card.differ.length + card.both.length, row.opposed.length, id)
    for (const b of card.both) { mixed++; assert.ok(b.support.length && b.oppose.length, id) }
    for (const o of card.open) { open++; assert.ok(o.asks.length, id + ' ' + o.claims) }
  }
  assert.ok(mixed > 20 && open > 20)
})

test('an open belief gives the real reason, also where an answer counts only when it is ticked alone', () => {
  const rows = { 'AUTH.CL': { unsettled: ['ECON.02.571'], split: { support: [], oppose: [] }, evidence: [] } }
  const why = answer => cardDetails(answer === undefined ? {} : { 'EC-18/Common/1': answer }, rows, catalog.rules)['AUTH.CL'].open.find(o => o.claims.includes('ECON.02.571')).asks
  const slot = 'EC-18/Common/1'
  assert.deepEqual(why(undefined), [{ slot, why: '' }])
  assert.deepEqual(why('skip'), [{ slot, why: '' }])
  assert.deepEqual(why(['other']), [{ slot, why: 'no side' }])
  assert.deepEqual(why(['unfair', 'strategic']), [{ slot, why: 'unsettled' }])
})

test('a conflict offers only an open question, or names two different answers', () => {
  const question = 'W2b.c/P87/purposes', at = slot => ({ role: 'Core', value: 50, slot })
  const row = (id, slot) => ({ unsettled: [], split: { support: [], oppose: [] }, evidence: [at(slot)], conflict: { with: [{ kind: 'conflict', id, question }] } })
  const rows = { 'AUTH.HUM': row('AUTH.RES', 'W2b.a/Common/1'), 'AUTH.RES': row('AUTH.HUM', question) }
  const clash = value => cardDetails({ 'W2b.a/Common/1': 'a', [question]: value }, rows, catalog.rules)
  assert.deepEqual(clash('unsure')['AUTH.HUM'].clash, { 'AUTH.RES': { ask: question } })
  assert.deepEqual(clash('allies')['AUTH.HUM'].clash, { 'AUTH.RES': { answers: ['W2b.a/Common/1', question] } })
  assert.deepEqual(clash('allies')['AUTH.RES'].clash, { 'AUTH.HUM': { answers: [question, 'W2b.a/Common/1'] } })
})

test('each pair of questions is listed once, with both questions in short form', () => {
  for (const { D } of built) {
    const pairs = D.rv['01'], keys = pairs.map(r => [r.left.slot, r.right.slot].sort().join('|'))
    assert.equal(new Set(keys).size, keys.length)
    for (const r of pairs) assert.ok(r.left.short && r.right.short && r.left.short !== r.right.short, r.id)
  }
  assert.equal(shortForm('Congress passes limits on guns. A state refuses. It may.', 'Congress passes limits on visas. A state refuses. It may.'), 'Congress passes limits on guns. … It may.')
  assert.equal(shortForm('The U.S. Constitution is old. Is it good?', 'Other.'), 'The U.S. Constitution is old. Is it good?')
})

test('the eight added questions sit with the question they follow', () => {
  const band = { 'PH-06~1': ['sunday-closing', 'older-life-cost'], 'PH-01~1': ['leaving-religion', 'bribe-abroad', 'judge-other-societies'], 'PH-02~3': ['one-thing-behind', 'library-or-crossing', 'unfair-but-happier'] }
  for (const [id, names] of Object.entries(band)) for (const name of names) {
    assert.deepEqual(readings.slots['NEW/' + name], [id, 'detail'])
    for (const { D } of built) assert.ok(D.people[0].ev[D.chars.findIndex(c => c.id === id)].some(e => e[0] === 'NEW/' + name))
  }
})

test('released editions get none of this', () => {
  const { D, C } = buildGenome(sample.answers, sample.scores)
  assert.ok(!C.cards && Object.values(D.rv).flat().every(r => !r.left.short))
})
