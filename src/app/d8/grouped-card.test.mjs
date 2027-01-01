import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { mock } from 'node:test'
import { cases2Bank } from '../../lib/d8/bank.ts'

// The project has no DOM test library. These stand-ins keep state between calls, so the card can be rendered as a
// plain tree and its real handlers pressed.
let cells = [], at = 0
const useState = initial => {
  const i = at++
  if (!(i in cells)) cells[i] = initial
  return [cells[i], next => { cells[i] = typeof next === 'function' ? next(cells[i]) : next }]
}
const element = (type, props, ...children) => ({ type, props: { ...props, ...(children.length ? { children } : {}) } })
const jsx = (type, props) => ({ type, props })
const hooks = { useState, useRef: current => useState({ current })[0], useId: () => 'id', useLayoutEffect() {}, createElement: element, Fragment: 'fragment' }
globalThis.React = hooks
mock.module('react', { namedExports: hooks, defaultExport: hooks })
mock.module('react/jsx-runtime', { namedExports: { jsx, jsxs: jsx, Fragment: 'fragment' } })
mock.module('react/jsx-dev-runtime', { namedExports: { jsxDEV: jsx, Fragment: 'fragment' } })
const { default: GroupedSurveyCard } = await import('./GroupedSurveyCard.tsx')

const { grids, pairs } = JSON.parse(readFileSync(new URL('./survey-cards.json', import.meta.url), 'utf8'))

function expand(node) {
  if (Array.isArray(node)) return node.flatMap(expand)
  if (!node || typeof node !== 'object') return node === null || node === undefined || node === false ? [] : [String(node)]
  if (typeof node.type === 'function') return expand(node.type(node.props))
  return [{ type: node.type, props: node.props, children: expand(node.props.children ?? []) }]
}
const all = nodes => nodes.flatMap(n => typeof n === 'string' ? [] : [n, ...all(n.children)])
const text = n => typeof n === 'string' ? n : n.children.map(text).join('')

function mount(screen, used) {
  cells = []
  const sent = []
  const view = () => {
    at = 0
    return all(expand(GroupedSurveyCard({ screen, heading: {}, questions: cases2Bank, used, disabled: false,
      onAnswer: (values, interaction) => { sent.push([values, interaction]); used = { ...used, ...values } } })))
  }
  const button = name => view().find(n => n.type === 'button' && text(n) === name)
  const take = slot => { const { [slot]: _, ...rest } = used; used = rest }
  return { sent, view, button, take }
}

test('choosing in Same for all answers nothing until the apply button is pressed', () => {
  const grid = grids.find(g => g.id === 'moral-tools')
  const slots = grid.rows.map(r => r.slot)
  const card = mount({ kind: 'grid', key: 'g', slots, grid }, {})
  const menu = () => card.view().find(n => n.type === 'select')
  const codes = menu().children.slice(1).map(o => o.props.value)
  assert.equal(card.button('Apply to every row').props.disabled, true)
  // Pressing Down in a closed menu changes its value one step at a time.
  for (const value of codes) {
    menu().props.onChange({ target: { value } })
    assert.equal(menu().props.value, value)
  }
  assert.deepEqual(card.sent, [])
  menu().props.onChange({ target: { value: codes[1] } })
  card.button('Apply to every row').props.onClick()
  assert.deepEqual(card.sent, [[Object.fromEntries(slots.map(s => [s, codes[1]])), 'same-for-all']])
  // A row's own buttons answer that row only.
  card.view().find(n => n.type === 'button' && n.props['aria-pressed'] === false).props.onClick()
  assert.deepEqual(Object.keys(card.sent[1][0]), [slots[0]])
  assert.equal(card.sent[1][1], undefined)
})

test('a second case taken back says why and shows the earlier answer', () => {
  const pair = pairs.find(p => p.id === 'P9')
  const card = mount({ kind: 'pair', key: 'p', slots: ['P9b', 'P9a'], pair }, { P9b: 'a', P9a: 'a' })
  const status = () => text(card.view().find(n => n.props.role === 'status'))
  assert.equal(status(), '')
  card.button('Disagree').props.onClick()
  assert.deepEqual(card.sent, [[{ P9b: 'd' }, 'edit-first']])
  card.take('P9a')
  assert.match(status(), /changed your first answer.*“Agree” before/)
})
