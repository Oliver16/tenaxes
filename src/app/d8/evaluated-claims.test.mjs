import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluatedRules } from './evaluated-claims.ts'
import { buildGenome } from './genome-model.ts'
import catalog from '../../lib/d8/catalog.json' with {type:'json'}

// Scorer output for answers that make each profile a full match on a claim the catalog does not list.
const full = [
  ['AUTH.TEC', { 'G4a.a/D07e/authority':'a', 'G4a.a/Common/1':'experts' }, [50, 100]],
  ['AUTH.SOV', { 'W1.a/D07k/vital-veto':'sa', 'W1.a/D08/delegated':'refuse' }, [100, 100]],
  ['AUTH.INT', { 'W1.a/D08/delegated':'bind', 'W1.b/Common/1':'tribunal' }, [100, 100]],
  ['AUTH.PH', { 'S1.b/P87/duty':'none' }, [100]],
  ['OUT.10', { 'S6.a/Repair/preferred-route':'break', 'PH-04/Common/1':'replace' }, [100, 100]],
]
const record = (id, answers, values) => ({
  kind:'profile', grade:'full', display:'position', possible:1, policy:'', missing:[], conflicts:[],
  split:{ support:[id + '.87'], oppose:[] }, fields:{},
  evidence:Object.keys(answers).map((slot, i) => ({ claim:id + '.87', slot, role:'Core', weight:1, value:values[i] })),
})
// The page counts one defining belief per family of Core rules.
const counts = row => {
  const core = Object.entries(row.rules).filter(([, r]) => r.role === 'Core')
  return [new Set(core.filter(([k]) => row.split.support.includes(k)).map(([, r]) => r.family)).size, new Set(core.map(([, r]) => r.family)).size]
}

test('a full match on a claim outside the catalog agrees on that claim, worded from its answers', () => {
  for (const [id, answers, values] of full) {
    const source = record(id, answers, values), { C } = buildGenome(answers, { [id]:source }, undefined, 'cases-2')
    const row = C.people['01'][id]
    assert.ok(!(id + '.87' in catalog.rules[id]), id)
    assert.deepEqual(counts(row), [1, 1], id)
    assert.deepEqual(row.rules[id + '.87'].seen.map(e => e.slot), Object.keys(answers))
    for (const e of row.rules[id + '.87'].seen) assert.ok(C.questions[e.slot].stem, e.slot)
    assert.equal(row.grade, 'full')
    assert.equal(source.rules, undefined)
  }
})

test('the catalog stands whenever it covers the record, and a record’s own rules are left alone', () => {
  const rules = catalog.rules['AUTH.PH'], id = Object.keys(rules)[0], split = { support:[id], oppose:[] }
  assert.equal(evaluatedRules({ split, evidence:[] }, rules, () => true), null)
  assert.equal(evaluatedRules({ split:{ support:['x'], oppose:[] }, rules:{ x:{} } }, rules, () => true), null)
  assert.equal(evaluatedRules({}, rules, () => true), null)
})

test('a claim that cannot be worded gives no count instead of a wrong one', () => {
  const row = record('AUTH.PH', { 'S1.b/P87/duty':'none' }, [100])
  assert.deepEqual(evaluatedRules(row, catalog.rules['AUTH.PH'], () => false), {})
  assert.deepEqual(evaluatedRules({ split:row.split }, catalog.rules['AUTH.PH'], () => true), {})
})

test('an opposed claim outside the catalog stays opposed', () => {
  const row = { ...record('AUTH.PH', { 'S1.b/P87/duty':'yes' }, [-100]), grade:'hidden', split:{ support:[], oppose:['AUTH.PH.87'] } }
  const rules = evaluatedRules(row, catalog.rules['AUTH.PH'], () => true)
  assert.deepEqual(Object.keys(rules), ['AUTH.PH.87'])
  assert.deepEqual(rules['AUTH.PH.87'].seen, [{ slot:'S1.b/P87/duty', value:-100 }])
})
