// National Socialism on the results page: grouped with Fascism, shown beside it, and kept apart from the views it contradicts.
import test from 'node:test'
import assert from 'node:assert/strict'
import { matchCases3, cases3Tables as T } from './matching-cases-3.ts'
import { buildGenome } from './genome-model.ts'
import catalog from '../../lib/d8/cases-3-catalog.json' with { type: 'json' }

const ID = 'AUTH.NS'
const row = (grade = 'full') => ({ kind: 'profile', grade, policy: '', evidence: [], split: { support: ['x'], oppose: [] } })
const core = Object.entries(catalog.rules[ID]).filter(([, r]) => r.kind === 'irreducible')
const answers = { 'C8.a/D07b/nation-first': 'sa', 'C8.b/D07b/rebirth': 'sa', 'S5a.a/Common/1': 'monopoly', 'C4a.a/Common/1': 'sa', 'NEW/american-claim': 'ancestry_person', 'BE-13/Common/1': 'necessary' }
const evidence = core.flatMap(([claim, r]) => r.support.flat().filter(([slot]) => slot in answers).map(([slot]) => ({ claim, slot, role: 'Core', value: 100 })))

test('it has five required beliefs and three usual ones, every one a finished sentence with a source', () => {
  assert.equal(core.length, 5)
  assert.equal(Object.values(catalog.rules[ID]).filter(r => r.kind === 'application').length, 3)
  for (const r of Object.values(catalog.rules[ID])) assert.ok(/^[A-Z].*\.$/.test(r.claim) && r.source === 'sourced' && r.cites.length, r.claim)
})

test('a full match stays full beside Fascism and Ethnic nationalism', () => {
  const out = matchCases3(answers, { [ID]: { ...row(), evidence }, 'AUTH.FAS': row(), 'CULT.06': row() })
  assert.equal(out[ID].grade, 'full')
  for (const other of ['AUTH.FAS', 'CULT.06']) assert.notEqual(out[other].grade, 'conflict')
})

test('an answer that rules out Fascism, or equal moral worth, rules it out as well', () => {
  const plain = rules => rules.map(r => JSON.stringify(r.all))
  for (const rule of plain(T.blocks['AUTH.FAS'])) assert.ok(plain(T.blocks[ID]).includes(rule), rule)
  for (const extra of [{ 'BE-16/Common/1': 'a' }, { 'S2.a/Common/1': 'protect' }])
    assert.equal(matchCases3({ ...answers, ...extra }, { [ID]: { ...row(), evidence } })[ID].grade, 'shared')
})

test('it contradicts views open to any ancestry, and not its neighbors', () => {
  const against = T.incompatible.filter(p => p.slice(0, 2).includes(ID)).map(p => p.slice(0, 2).find(id => id !== ID))
  for (const id of ['CULT.05', 'CULT.07', 'CULT.09', 'CULT.10', 'AUTH.RD']) assert.ok(against.includes(id), id)
  for (const id of ['AUTH.FAS', 'CULT.06', 'AUTH.RAC', 'SOC.03', 'AUTH.AUTH', 'AUTH.OP']) assert.ok(!against.includes(id), id)
})

test('the page lists it with the ideologies, in the group Fascism is in', () => {
  const { D, C } = buildGenome({}, { [ID]: row('hidden') }, undefined, 'cases-3')
  assert.equal(D.kind[ID], D.kind['AUTH.FAS']); assert.ok(D.prof[ID].length)
  assert.ok(C.texts[ID].description && !(C.stances ?? []).includes(ID))
  for (const edition of [undefined, 'cases-1', 'cases-2']) assert.ok(!(ID in buildGenome({}, {}, undefined, edition).C.names))
})
