import assert from 'node:assert/strict'
import test from 'node:test'
import { cases2Bank, choicesFor, route } from './bank.ts'
import { editEffect, parseClosed, same, settle } from './closed.ts'

const edition = 'cases-2', orderIndex = 3
const go = (before, next, closed = {}) => settle({ before, next, closed, edition, orderIndex })

/** A complete path. `pick` chooses among the codes a question offers. */
function complete(seed, start = {}) {
  let n = seed, answers = start
  const random = max => ((n = (n * 1103515245 + 12345) % 2147483648) >> 8) % max
  for (;;) {
    const r = route(answers, edition, orderIndex)
    if (!r.remaining.length) return r.used
    const slot = r.remaining[0], codes = choicesFor(slot, r.used, edition), code = codes[random(codes.length)]
    answers = { ...r.used, [slot]: cases2Bank[slot].multi ? [code] : code }
  }
}

test('every gate on many complete paths keeps what it closes, and gives it back unchanged', () => {
  const gates = new Set(), seenClosed = new Set()
  for (let seed = 1; seed <= 12; seed++) {
    const used = complete(seed * 7919)
    for (const slot of Object.keys(used)) {
      const other = [...choicesFor(slot, used, edition), 'unsure'].map(code => code !== 'unsure' && cases2Bank[slot].multi ? [code] : code)
        .filter(value => !same(value, used[slot]))
      // Codes that only repeat a route already tried add nothing. Compare routes first.
      const tried = new Set()
      for (const value of other) {
        const r = route({ ...used, [slot]: value }, edition, orderIndex)
        const lost = Object.keys(used).filter(k => !(k in r.draftAnswers))
        const key = lost.join()
        if (!lost.length || tried.has(key)) continue
        tried.add(key); gates.add(slot); lost.forEach(k => seenClosed.add(k))
        const shut = go(used, { ...used, [slot]: value })
        assert.deepEqual(Object.keys(shut.closed).sort(), lost.sort(), slot)
        for (const k of lost) {
          assert.deepEqual(shut.closed[k], { value: used[k], gates: { [slot]: used[slot] } })
          assert.ok(!(k in shut.answers) && !(k in shut.routed.used))
        }
        assert.match(editEffect(route(used, edition, orderIndex), shut.routed, [slot]), /closes \d+ follow-ups?\. We keep|opens \d+ more question/)
        const back = go(shut.answers, { ...shut.answers, [slot]: used[slot] }, shut.closed)
        assert.deepEqual(back.routed.used, used, slot)
        assert.deepEqual(back.closed, {})
        assert.match(editEffect(shut.routed, back.routed, [slot]), /brings back your answers? to \d+ follow-ups?/)
      }
    }
  }
  assert.ok(gates.size > 50, gates.size + ' gates')
  for (const slot of ['BE-15/Explore/1', 'C4a.c/Common/1/Conditions']) assert.ok(seenClosed.has(slot), slot)
})

test('a follow-up opened by a different answer is asked afresh, and the fresh answer replaces the old one', () => {
  const slot = 'C4a.c/Common/1', child = slot + '/Conditions'
  const openers = cases2Bank[slot].ids.filter(id => route({ [slot]: id }, edition, orderIndex).active.includes(child))
  const closer = cases2Bank[slot].ids.find(id => !openers.includes(id))
  const value = [cases2Bank[child].ids[0]], first = { [slot]: openers[0], [child]: value }
  const shut = go(first, { ...first, [slot]: closer })
  assert.deepEqual(shut.closed[child].value, value)
  const again = go(shut.answers, { ...shut.answers, [slot]: openers[0] }, shut.closed)
  assert.deepEqual(again.answers, first)
  const entry = { [child]: { value, gates: { [slot]: closer } } }
  const open = go({ [slot]: closer }, { [slot]: openers[0] }, entry)
  assert.ok(open.routed.remaining.includes(child))
  assert.deepEqual(open.closed, entry)
  const fresh = go(open.answers, { ...open.answers, [child]: 'unsure' }, open.closed)
  assert.deepEqual(fresh.closed, {})
})

test('a second case taken back returns with its follow-ups when the first answer does', () => {
  const first = 'BE-15/Clarify/1', second = 'BE-15/Common/1', child = 'BE-15/Explore/1'
  const open = cases2Bank[second].ids.find(id => route({ [second]: id }, edition, orderIndex).active.includes(child))
  const shutCode = cases2Bank[second].ids.find(id => !route({ [second]: id }, edition, orderIndex).active.includes(child))
  const [a, b] = cases2Bank[first].ids
  const before = { [first]: a, [second]: open, [child]: cases2Bank[child].multi ? [cases2Bank[child].ids[0]] : cases2Bank[child].ids[0] }
  const { [second]: _, ...asked } = { ...before, [first]: b }
  const taken = go(before, asked)
  assert.deepEqual(taken.closed[second], { value: open, gates: { [first]: a } })
  assert.ok(!(child in taken.routed.used))
  assert.deepEqual(go(taken.answers, { ...taken.answers, [first]: a }, taken.closed).answers, before)
  // Answered differently, the follow-up closes. Answered as before, it is back.
  const different = go(taken.answers, { ...taken.answers, [second]: shutCode }, taken.closed)
  assert.deepEqual(different.closed, { [child]: { value: before[child], gates: { [second]: open } } })
  assert.deepEqual(go(different.answers, { ...different.answers, [second]: open }, different.closed).answers, { ...before, [first]: b })
})

test('malformed closed answers are dropped, and a live answer is never also closed', () => {
  const good = { value: 'a', gates: { N1: 'a' } }
  assert.deepEqual(parseClosed({ P9a: good, P9b: good, bogus: good, N2: { value: 'zzz', gates: {} }, N3: { value: 'a' }, N4: null }, edition, { P9b: 'd' }), { P9a: good })
  for (const raw of [undefined, null, [], 'x']) assert.deepEqual(parseClosed(raw, edition, {}), {})
  assert.deepEqual(parseClosed({ P9a: good }, 'cases-1', {}), {})
})
