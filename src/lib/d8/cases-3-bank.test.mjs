import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { case2Questions } from './survey-questions.ts'

// The bank is generated and not yet an edition. scripts/cases-3 holds the script, and d8_runtime/test_cases3_bank.py
// compares every approved card with it. These tests cover what the app relies on when it loads the files.
const require = createRequire(import.meta.url)
const bank = require('../../../d8_runtime/cases-3-bank.json')
const order = require('./cases-3-order.json')
const carry = require('../../../scripts/cases-3/record/carry-full.json')
const cards = require('../../app/d8/cases-3-cards.json')
const packet = require('../../../scripts/cases-3/packet/packet.json')
const trace = require('../../../scripts/cases-3/record/trace.json')
const { revises } = require('../../../scripts/cases-3/manual.json')
const { questions, children, roots } = bank

test('approved wording is on screen character for character', () => {
  const byId = new Map(packet.cards.map(card => [card.id, card]))
  const rows = new Map(cards.grids.flatMap(grid => grid.rows.map(row => [row.slot, { grid, row }])))
  const half = { first: '/a', second: '/b' }
  const fixed = new Map(packet.fixes.when_second.map(f => [f.card + (f.half ? half[f.half.split(' ')[0]] : ''), f.setup]))
  const shown = new Set(cards.pairs.flatMap(pair => pair.switches))
  for (const setup of fixed.values()) assert.ok(shown.has(setup), setup)
  let compared = 0
  for (const [slot, { card: id }] of Object.entries(trace.cards)) {
    const card = byId.get(id)
    // A card that corrects several questions changes only the fields it names. The rest is the earlier card's text.
    const text = revises[id]
      ? { ...byId.get(revises[id].rows[slot]).proposed, ...Object.fromEntries(revises[id].takes.map(field => [field, card.proposed[field]])) }
      : slot.endsWith('/b') ? card.pair : card.proposed
    if (text.grid?.row.includes('\n')) continue // One card for a whole grid: checked in test_cases3_bank.py.
    const q = questions[slot]
    assert.deepEqual([q.lead ?? '', q.stem, q.help ?? ''], [text.setup, text.prompt, text.context], slot)
    assert.deepEqual(q.ids.map(code => [code, q.options[code]]), text.answers.map(a => [a.code, a.label]), slot)
    if (text.grid) assert.deepEqual([rows.get(slot).grid.stem, rows.get(slot).row.label], [text.grid.stem, text.grid.row], slot)
    if (text.when_second) {
      const pair = cards.pairs.find(p => p.slots.includes(slot))
      const first = 1 - pair.slots.indexOf(slot)
      assert.deepEqual([pair.switches[first], pair.prompts[first]], [fixed.get(id + slot.slice(-2)) ?? fixed.get(id) ?? text.when_second.setup, text.when_second.prompt], slot)
    }
    compared++
  }
  assert.ok(compared > 500)
})

test('each question has the fields the survey reads, and unique answer codes', () => {
  for (const [slot, q] of Object.entries(questions)) {
    assert.equal(q.slot, slot)
    assert.ok(q.stem)
    assert.equal(typeof q.multi, 'boolean')
    assert.equal(new Set(q.ids).size, q.ids.length, slot)
    assert.deepEqual([...q.ids].sort(), Object.keys(q.options).sort(), slot)
    for (const text of [q.lead, q.help]) assert.ok(text === null || text, slot)
    for (const code of q.exclusive) assert.ok(q.multi && q.ids.includes(code), slot)
  }
})

test('every condition names a real answer and every question has one way in', () => {
  const opened = new Set(Object.values(children).flat())
  for (const slot of [...roots, ...opened, ...Object.keys(children)]) assert.ok(questions[slot], slot)
  assert.deepEqual([...roots].sort(), Object.keys(questions).filter(slot => !opened.has(slot)).sort())
  for (const [slot, { when = [] }] of Object.entries(questions)) for (const { id, values } of when.flat()) {
    const codes = values.filter(code => code !== '$unless')
    assert.ok(codes.length && codes.every(code => questions[id]?.ids.includes(code)), slot + ' reads ' + id)
  }
})

test('all orders hold every module once, after the modules it needs', () => {
  assert.equal(order.orders.length, 128)
  assert.equal(new Set(order.orders.map(String)).size, 128)
  for (const ids of order.orders) {
    assert.equal(new Set(ids).size, order.modules.length)
    for (const { id, after } of order.modules) for (const needed of after) assert.ok(ids.indexOf(needed) < ids.indexOf(id), id)
  }
  assert.deepEqual([...new Set(order.modules.flatMap(m => m.roots))].sort(), [...roots].sort())
})

test('pairs have both cases and both second wordings, and the rows of a grid share one scale', () => {
  for (const pair of cards.pairs) {
    assert.equal(pair.slots.filter(slot => questions[slot]).length, 2, pair.id)
    assert.equal(pair.switches.filter(Boolean).length, 2, pair.id)
  }
  for (const grid of cards.grids) for (const { slot, label } of grid.rows) {
    assert.ok(label, slot)
    assert.deepEqual([...questions[slot].ids].sort(), Object.keys(grid.options).sort(), slot)
  }
})

test('undecided cards keep the released wording and block a release', () => {
  assert.equal(bank.release, bank.pending.length === 0)
  for (const { slot, kept } of bank.pending) {
    if (kept === 'left out') assert.ok(![slot, slot + '/a', slot + '/b'].some(s => questions[s]), slot)
    else for (const key of ['stem', 'options']) assert.deepEqual(questions[slot][key], case2Questions[slot][key], slot)
  }
})

test('every released question and answer has a place to go', () => {
  for (const [slot, q] of Object.entries(case2Questions)) {
    const entry = carry['cases-2'][slot]
    assert.ok(['carry', 'some', 'ask', 'retired'].includes(entry.result), slot)
    for (const code of q.ids) assert.ok(code in entry.codes, slot + ' ' + code)
    for (const code of Object.values(entry.codes)) {
      assert.ok(code === null || ['skip', 'unsure'].includes(code) || questions[entry.to ?? slot].ids.includes(code), slot)
    }
  }
})
