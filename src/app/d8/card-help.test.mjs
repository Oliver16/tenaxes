import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { case2Questions, questionsForEdition } from '../../lib/d8/survey-questions.ts'
import { splitHelp } from './card-help.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
const { grids } = read('./survey-cards.json')
const marked = read('./card-assumptions.json')['cases-2']
const inGrid = new Set(grids.flatMap(g => g.rows.map(r => r.slot)))
const words = text => text.split(/\s+/).filter(Boolean)

test('each marked assumption opens its help line word for word, and nothing is lost or changed', () => {
  const lines = [
    ...Object.keys(marked.slots).map(id => ['slots', id, case2Questions[id].help]),
    ...Object.keys(marked.grids).map(id => ['grids', id, grids.find(g => g.id === id).help]),
  ]
  for (const [kind, id, help] of lines) {
    assert.ok(kind === 'grids' || !inGrid.has(id), id + ' is shown on its own card')
    const parts = splitHelp(help, 'cases-2', kind, id)
    assert.equal(parts.given, marked[kind][id])
    assert.deepEqual(words(parts.given + ' ' + parts.help), words(help))
  }
})

test('help without a mark, and older editions, are untouched', () => {
  for (const [id, { help }] of Object.entries(case2Questions)) {
    if (!marked.slots[id]) assert.deepEqual(splitHelp(help, 'cases-2', 'slots', id), { given: '', help: help ?? '' })
  }
  for (const edition of [undefined, 'cases-1']) {
    const { help } = questionsForEdition(edition)['S1.d.body/Common/1']
    assert.deepEqual(splitHelp(help, edition, 'slots', 'S1.d.body/Common/1'), { given: '', help: help ?? '' })
  }
})

test('no displayed help line that says to assume something is left unmarked', () => {
  const unmarked = Object.values(case2Questions)
    .filter(q => /\bassum(e|ing)\b/i.test(q.help ?? '') && !inGrid.has(q.slot) && !marked.slots[q.slot])
  assert.deepEqual(unmarked.map(q => q.slot), [])
})

test('each marked fact of cases-3 opens or ends its help line word for word, and nothing is lost', async () => {
  const load = async path => { const m = await import(path); return m.splitHelp || m.assumptions ? m : m.default }
  const { assumptions, bank, cards } = await load('../../lib/d8/cases-3-survey.ts')
  const row = Object.fromEntries(cards.grids.flatMap(g => g.rows.map(r => [r.slot, r])))
  assert.ok(Object.keys(assumptions.slots).length)
  for (const [slot, fact] of Object.entries(assumptions.slots)) {
    const help = row[slot] ? row[slot].help : bank.questions[slot].help, parts = splitHelp(help, 'cases-3', 'slots', slot)
    assert.equal(parts.given, fact, slot)
    assert.ok([fact + ' ' + parts.help, parts.help + ' ' + fact].some(text => text.trim() === help), slot)
  }
  const unmarked = Object.values(bank.questions).filter(q => /\bAssume\b/.test(q.help ?? '') && !assumptions.slots[q.slot])
  assert.deepEqual(unmarked.map(q => q.slot), [])
})
