import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { reconcile, PAIR_RULE } from './reconcile.ts'
import { cases3Tables } from './matching-cases-3.ts'
import { applicationTopics } from './application-readings.ts'
import { cases3Notes, cutNotes } from './notes-cases-3.ts'
import { presentProfiles } from './profile-presentation.ts'
import { buildGenome } from './genome-model.ts'
import { case2Questions } from '../../lib/d8/survey-questions.ts'
import cards from './cases-3-cards.json' with { type: 'json' }
import profileNotes from '../../../scripts/cases-3/profile-notes.json' with { type: 'json' }
import tables from './reconcile-cases-3.json' with { type: 'json' }
import unscored from '../../../scripts/cases-3/unscored.json' with { type: 'json' }
import notes from './notes-cases-3.json' with { type: 'json' }
import readings from './readings-cases-3.json' with { type: 'json' }
import released from './genome-readings.json' with { type: 'json' }
import catalog from '../../lib/d8/cases-3-catalog.json' with { type: 'json' }
import frozenCatalog from '../../lib/d8/catalog.json' with { type: 'json' }
import bank from '../../../d8_runtime/cases-3-bank.json' with { type: 'json' }
import sample from '../sample/example.json' with { type: 'json' }

// Made-up rows carry no evidence, so the step's other rules are tested in the mode that asks for every defining belief.
// The mode the site uses has its own tests at the end, and the scored surveys go through the real step.
const T = { ...cases3Tables, mode: 'minimum-three-defining' }, matchCases3 = (answers, rows) => reconcile(answers, rows, T)
const Q = bank.questions, ids = Object.keys(catalog.names), rank = { hidden: 0, shared: 1, scoped: 2, conflict: 2.5, qualified: 3, full: 4 }
const row = (grade = 'full') => ({ kind: 'profile', grade, policy: '', evidence: [], split: { support: ['x'], oppose: [] } })
// The best grade the scorer can give. No test may hand a profile more than that. The flip test checks it against the scorer.
const BEST = { 'AUTH.RAC': 'scoped' }
/** What a full or a qualified match is shown as: a finding is never a match. */
const shownAs = (id, grade = 'full') => T.findings.includes(id) && ['full', 'qualified'].includes(upTo(id, grade)) ? 'scoped' : upTo(id, grade)
const ruled = id => T.findings.includes(id) ? 'hidden' : 'shared'
const upTo = (id, grade) => rank[grade] > rank[BEST[id] ?? 'full'] ? BEST[id] : grade
const all = (grade = 'full') => Object.fromEntries(ids.map(id => [id, row(upTo(id, grade))]))
const only = (...list) => Object.fromEntries(ids.map(id => [id, row(list.includes(id) ? upTo(id, 'full') : 'hidden')]))
const give = rules => Object.fromEntries(rules.flatMap(r => r.all).map(x => [x.slot, Q[x.slot].multi ? [x.codes[0]] : x.codes[0]]))
/** Answers that satisfy what a full match needs, and answer every deciding question. */
const ready = (...list) => {
  const out = {}
  for (const id of list) {
    Object.assign(out, give(T.confirm[id] ?? []))
    for (const group of T.deciding[id] ?? []) for (const { slot, codes } of group) {
      if (out[slot] !== undefined) continue
      const stops = [...(T.blocks[id] ?? []), ...(T.limits[id] ?? [])].filter(r => r.all.some(x => x.slot === slot)).flatMap(r => r.all.filter(x => x.slot === slot).flatMap(x => x.codes))
      const free = codes.find(c => !stops.includes(c)) ?? codes[0]; out[slot] = Q[slot].multi ? [free] : free
    }
  }
  return out
}
let state = 7
const next = n => (state = (state * 48271) % 2147483647) % n
const survey = () => Object.fromEntries(Object.values(Q).flatMap(q => next(10) < 2 ? next(2) ? [[q.slot, 'skip']] : [] : [[q.slot, q.multi ? [q.ids[next(q.ids.length)]] : q.ids[next(q.ids.length)]]]))

test('every table names only questions and answers the bank has', () => {
  const rules = [T.blocks, T.limits, T.confirm].flatMap(t => Object.entries(t))
  for (const [id, list] of rules) {
    assert.ok(catalog.names[id], id)
    for (const rule of list) {
      assert.ok(rule.note.endsWith('.'), rule.note)
      for (const { slot, codes } of rule.all) {
        assert.ok(Q[slot], slot); assert.ok(codes.length)
        for (const c of codes) assert.ok(Q[slot].ids.includes(c), `${id}: ${slot} ${c}`)
      }
    }
  }
  for (const groups of Object.values(T.deciding)) for (const g of groups) for (const { slot, codes } of g) assert.ok(codes.length && codes.every(c => Q[slot].ids.includes(c)), slot)
  assert.equal(T.incompatible.length, 329)
  assert.equal(new Set(T.incompatible.map(p => [p[0], p[1]].sort().join())).size, 329)
  for (const [a, b, why, slots] of T.incompatible) {
    assert.ok(catalog.names[a] && catalog.names[b] && why && slots.length, a + b)
    for (const s of slots) assert.ok(Q[s], s)
  }
  for (const [a, b] of T.mixes) assert.ok(!T.incompatible.some(p => p.includes(a) && p.includes(b)), a + b)
})

test('neutral, skipped, unsure and missing answers, and an unticked box, never block or limit a match', () => {
  for (const t of [T.blocks, T.limits]) for (const list of Object.values(t)) for (const rule of list) for (const x of rule.all) {
    // On the royal order, “other” is “another authority”: someone besides the monarch has the last word.
    assert.ok(!x.codes.some(c => ['n', 'neutral', ...(x.slot === 'S5b.c/D08/royal' ? [] : ['other']), 'skip', 'unsure', 'no_party'].includes(c)), x.slot)
  }
  for (const answers of [{}, Object.fromEntries(Object.keys(Q).map(s => [s, 'skip'])), Object.fromEntries(Object.keys(Q).map(s => [s, 'unsure']))]) {
    const out = reconcile(answers, all('qualified'), { ...T, incompatible: [] })
    for (const id of ids) assert.ok(rank[out[id].grade] >= rank[shownAs(id, 'qualified')], id)
  }
  const agree = Object.fromEntries(Object.values(Q).filter(q => q.ids.includes('n')).map(q => [q.slot, 'n']))
  // Two qualified matches that contradict each other would both move, so the pairs are left out here.
  const out = reconcile(agree, all('qualified'), { ...T, incompatible: [] })
  for (const id of ids) assert.equal(out[id].grade, shownAs(id, 'qualified'), id)
})

test('the step only lowers grades, keeps all 83 and does not change what it was given', () => {
  for (let i = 0; i < 60; i++) {
    const answers = survey(), before = Object.fromEntries(ids.map(id => [id, row(upTo(id, ['full', 'full', 'qualified', 'scoped', 'shared', 'hidden'][next(6)]))])), copy = structuredClone(before)
    const after = matchCases3(answers, before)
    assert.deepEqual(before, copy)
    assert.deepEqual(Object.keys(after), ids)
    for (const id of ids) {
      assert.ok(rank[after[id].grade] <= rank[before[id].grade], id)
      if (after[id].grade !== before[id].grade) { assert.ok(T.findings.includes(id) || after[id].conflict && after[id].policy, id); assert.equal(after[id].baseline, before[id].grade) }
    }
    for (const [a, b] of T.incompatible) assert.ok(!(after[a].grade === 'full' && after[b].grade === 'full'), a + b)
    const turned = { ...T, incompatible: T.incompatible.map(([a, b, w, q]) => [b, a, w, q]).reverse(), mixes: [...T.mixes].reverse() }
    const grade = x => ids.map(id => x[id].grade)
    assert.deepEqual(grade(reconcile(answers, before, turned)), grade(after))
  }
})

test('each block and each limit works, and says which answers it rests on', () => {
  for (const [table, grade] of [['blocks', 'shared'], ['limits', 'qualified']]) for (const [id, list] of Object.entries(T[table])) for (const rule of list) {
    const answers = give([rule]), blocked = (T.blocks[id] ?? []).some(r => r.all.every(x => [answers[x.slot]].flat().some(v => x.codes.includes(v))))
    const out = matchCases3(answers, only(id))[id]
    const contrary = (T.confirm[id] ?? []).some(n => !n.strict && n.all.some(x => x.slot in answers && !Array.isArray(answers[x.slot]) && !x.codes.includes(answers[x.slot])))
    assert.equal(out.grade, blocked ? ruled(id) : contrary ? 'shared' : shownAs(id, grade), `${id} ${rule.note}`)
    if (!contrary && (!blocked || table === 'blocks') && (table === 'blocks' || upTo(id, 'full') === 'full')) { assert.ok(out.policy.includes(rule.note)); for (const x of rule.all) assert.ok(out.conflict.slots.includes(x.slot)) }
  }
})

test('a limit that needs several answers does not fire on one of them', () => {
  const many = Object.entries(T.limits).flatMap(([id, l]) => l.filter(r => r.all.length > 1).map(r => [id, r]))
  assert.ok(many.length >= 3)
  for (const [id, rule] of many) for (const x of rule.all) {
    const answers = give([{ all: rule.all.filter(y => y !== x) }])
    assert.ok(!(matchCases3(answers, only(id))[id].policy ?? '').includes(rule.note), id)
  }
  const map = { 'NEW/districts-pair/a': 'no_party', 'NEW/districts-pair/b': 'no_party', 'NEW/who-draws-districts': 'legislature' }
  for (const id of ['AUTH.RD', 'AUTH.CD']) assert.equal(matchCases3({ ...ready(id), ...map }, only(id))[id].grade, 'full', id)
})

test('a full match has every defining belief, and the card names the one that is open', () => {
  const core = Object.entries(catalog.rules['CULT.02']).filter(([, r]) => r.role === 'Core').map(([k]) => k), held = ready('CULT.02'), open = core.find(k => catalog.rules['CULT.02'][k].support.length === 1 && catalog.rules['CULT.02'][k].support[0].every(([slot]) => !held[slot]))
  const rows = { ...only('CULT.02'), 'CULT.02': { ...row(), unsettled: [open] } }, out = matchCases3(ready('CULT.02'), rows)['CULT.02']
  assert.deepEqual([out.grade, out.conflict.kind, out.conflict.slots], ['qualified', 'unsettled', catalog.rules['CULT.02'][open].support[0].map(x => x[0])])
  assert.match(out.policy, /^Your answers do not settle one of its defining beliefs: “/); assert.ok(out.policy.includes(catalog.rules['CULT.02'][open].claim.replace(/\.$/, '')))
  assert.equal(matchCases3(ready('CULT.02'), { ...rows, 'CULT.02': { ...row(), unsettled: [] } })['CULT.02'].grade, 'full')
  // It still counts in a contradictory pair, so leaving a belief open never takes a profile out of a conflict.
  const [a, b] = T.incompatible[0], tables = { ...T, blocks: {}, limits: {}, confirm: {}, deciding: {} }
  assert.equal(reconcile({}, { ...only(a, b), [a]: { ...row(), unsettled: [Object.keys(catalog.rules[a])[0]] } }, tables)[a].grade, 'conflict')
})

test('two contradictory full matches are both put in conflict, each naming the other and the deciding question', () => {
  assert.ok(T.incompatible.every(([a, b]) => shownAs(a) === 'full' && shownAs(b) === 'full'))
  for (const [a, b, why, slots] of T.incompatible) {
    const out = reconcile({}, only(a, b), { ...T, blocks: {}, limits: {}, confirm: {}, deciding: {} })
    for (const [x, y] of [[a, b], [b, a]]) {
      assert.equal(out[x].grade, 'conflict')
      assert.deepEqual(out[x].conflict.with.map(w => [w.id, w.why]), [[y, why]])
      assert.ok(slots.includes(out[x].conflict.with[0].question))
      assert.ok(out[x].policy.includes(T.names[y].replace(/ \([A-Z]{2}\)$/, '')))
    }
  }
})

test('beside a full match, a qualified one that contradicts it moves to "In conflict", and two qualified ones both move', () => {
  const [a, b] = T.incompatible[0], tables = { ...T, blocks: {}, limits: {}, confirm: {}, deciding: {} }
  const out = reconcile({}, { ...only(a), [b]: row('qualified') }, tables)
  assert.deepEqual([out[a].grade, out[b].grade, out[b].conflict.with[0].id], ['full', 'conflict', a])
  const both = reconcile({}, { ...all('hidden'), [a]: row('qualified'), [b]: row('qualified') }, tables)
  assert.deepEqual([both[a].grade, both[b].grade, both[a].conflict.kind], ['conflict', 'conflict', 'conflict'])
})

test('the pair rule decides which contradictory pairs move, and only that', () => {
  assert.equal(PAIR_RULE, 'both')
  const tables = { ...T, blocks: {}, limits: {}, confirm: {}, deciding: {}, mixes: [] }
  const want = {   // [first, second] -> [grades after] for each rule
    'full,full': { full: 'conflict,conflict', both: 'conflict,conflict', any: 'conflict,conflict' },
    'full,qualified': { full: 'full,conflict', both: 'full,conflict', any: 'conflict,conflict' },
    'qualified,qualified': { full: 'qualified,qualified', both: 'conflict,conflict', any: 'conflict,conflict' },
    'full,shared': { full: 'full,shared', both: 'full,shared', any: 'full,shared' },
  }
  const matchable = T.incompatible.filter(([a, b]) => shownAs(a) === 'full' && shownAs(b) === 'full')
  for (const [a, b] of matchable.slice(0, 40)) for (const [pair, by] of Object.entries(want)) for (const [rule, after] of Object.entries(by)) {
    const [x, y] = pair.split(','), rows = { ...all('hidden'), [a]: row(x), [b]: row(y) }
    const out = reconcile({}, rows, tables, rule), other = reconcile({}, rows, { ...tables, incompatible: T.incompatible.map(([p, q, w, s]) => [q, p, w, s]).reverse() }, rule)
    assert.equal([out[a].grade, out[b].grade].join(), after, pair + ' ' + rule)
    assert.deepEqual(other[a].grade, out[a].grade)
    if (y !== 'shared') for (const [me, them] of [[a, b], [b, a]]) assert.deepEqual((out[me].conflict?.with ?? [them].map(id => ({ id }))).map(w => w.id), [them])
  }
})

test('a limited profile beside a full match it contradicts is in conflict, and keeps the limit and its answers', () => {
  const [a, b] = T.incompatible.find(([a, b]) => shownAs(a) === 'full' && shownAs(b) === 'full' && T.limits[a]?.some(r => r.all.length === 1)), rule = T.limits[a].find(r => r.all.length === 1)
  const out = reconcile(give([rule]), only(a, b), { ...T, blocks: {}, confirm: {}, deciding: {}, limits: { [a]: [rule] } })
  assert.deepEqual([out[a].grade, out[a].conflict.kind, out[a].conflict.slots, out[a].conflict.with[0].id], ['conflict', 'limit', [rule.all[0].slot], b])
  assert.ok(out[a].policy.includes(rule.note) && out[a].policy.includes('more fully'))
  assert.equal(out[b].grade, 'full')
})

test('profiles that can be held together stay full, except the three named mixes', () => {
  const listed = new Set([...T.incompatible, ...T.mixes].map(p => [p[0], p[1]].sort().join()))
  const tables = { ...T, blocks: {}, limits: {}, confirm: {}, deciding: {} }
  for (let i = 0; i < 300; i++) {
    const a = ids[next(ids.length)], b = ids[next(ids.length)]
    if (a === b || shownAs(a) !== 'full' || shownAs(b) !== 'full') continue
    const out = reconcile({}, only(a, b), tables)
    assert.equal(out[a].grade === 'full' && out[b].grade === 'full', !listed.has([a, b].sort().join()), a + b)
  }
  for (const [a, b, note] of T.mixes) {
    const out = reconcile({}, only(a, b), tables)
    assert.deepEqual([out[a].grade, out[b].grade, out[a].conflict.kind], ['qualified', 'qualified', 'mix'])
    assert.ok(out[a].policy.includes(note))
  }
})

test('the older confirming answers still only qualify a match, and a full match needs an answer to its deciding questions', () => {
  const sl = ready('AUTH.SL'), help = ['S1.e/D07i/public-duty', 'NEW/tenant-lawyer'], sl2 = answers => matchCases3({ ...sl, ...answers }, only('AUTH.SL'))['AUTH.SL'].grade
  // Either one shows that a right needs the means to use it.
  assert.deepEqual([sl2({}), sl2({ [help[0]]: 'd', [help[1]]: 'a' }), sl2({ [help[0]]: 'a', [help[1]]: 'd' }), sl2({ [help[0]]: 'd', [help[1]]: 'd' })], ['full', 'full', 'full', 'qualified'])
  for (const [id, groups] of Object.entries(T.deciding)) {
    const full = ready(id)
    assert.equal(matchCases3(full, only(id))[id].grade, shownAs(id), id)
    for (const group of groups) {
      const open = Object.fromEntries(Object.entries(full).filter(([s]) => !group.some(r => r.slot === s)))
      // Only the named answers settle it. Not sure, neutral and every other answer leave it at most qualified.
      for (const { slot, codes } of group) for (const c of ['unsure', 'skip', ...Q[slot].ids.filter(c => !codes.includes(c))]) {
        const out = matchCases3({ ...open, [slot]: Q[slot].multi && Q[slot].ids.includes(c) ? [c] : c }, only(id))[id]
        assert.ok(rank[out.grade] <= rank[shownAs(id, 'qualified')], `${id} ${slot} ${c}`)
      }
      const out = matchCases3({ ...open, [group[0].slot]: 'unsure' }, only(id))[id]
      assert.equal(out.grade, shownAs(id, 'qualified'), id); // Legal moralism asks the second question only after the first, so that one is named.
      assert.ok(out.conflict.slots.includes(group[0].slot) || T.gates[out.conflict.slots[0]]?.flat().some(x => x.slot === group[0].slot), id)
    }
  }
})

/** Does a rule-out name this one answer, as “none of these” does on a checklist? */
const give1 = (id, slot, c) => (T.blocks[id] ?? []).some(r => r.all.length === 1 && r.all[0].slot === slot && r.all[0].codes.includes(c))
test('another answer to what a full match needs leaves shared beliefs, and no answer leaves it qualified', () => {
  for (const [id, needs] of Object.entries(T.confirm)) {
    const full = ready(id)
    assert.equal(matchCases3(full, only(id))[id].grade, 'full', id)
    for (const need of needs) for (const { slot, codes } of need.all) {
      const q = Q[slot], grades = value => matchCases3({ ...full, [slot]: value }, only(id))[id]
      for (const value of ['skip', 'unsure', ...(q.ids.includes('n') ? ['n'] : []), ...(T.noSide[slot] ?? []).filter(c => !codes.includes(c)).map(c => q.multi ? [c] : c)]) {
        const out = grades(value); assert.equal(out.grade, 'qualified', `${id} ${slot} ${value}`); assert.ok(out.conflict.slots.includes(slot))
      }
      const others = q.ids.filter(c => c !== 'n' && !codes.includes(c) && !(T.noSide[slot] ?? []).includes(c))
      for (const c of others) {
        const out = grades(q.multi ? [c] : c)
        // An unticked box is not a rejection. A requirement stricter than its sources never rules a match out.
        if (q.multi) { assert.equal(out.grade, give1(id, slot, c) ? 'shared' : 'qualified', `${id} ${slot} ${c}`); continue }
        // A rule-out may need two answers together, such as one side's speaker allowed and the other's refused.
        const now = { ...full, [slot]: c }, ruledOut = (T.blocks[id] ?? []).some(r => r.all.some(x => x.slot === slot) && r.all.every(x => [now[x.slot]].flat().some(v => x.codes.includes(v)))) || needs.some(n => !n.strict && n.all.some(x => x.slot === slot && !x.codes.includes(c)))
        assert.equal(out.grade, ruledOut ? 'shared' : 'qualified', `${id} ${slot} ${c}`)
      }
    }
  }
})

test('a question the survey never asked does not hold a match back', () => {
  // No requirement of the table can be closed for a holder today, so this one is made up. The gate is the bank's own.
  const slot = 'S1.e/Common/1/Priority', gate = Q[slot].when.map(g => g.map(x => x.values[0] === '$unless' ? { slot: x.id, codes: x.values.slice(1), unless: true } : { slot: x.id, codes: x.values }))
  const tables = { ...T, confirm: { 'AUTH.REP': [{ all: [{ slot, codes: ['independence'] }], note: 'Made up.' }] }, gates: { ...T.gates, [slot]: gate } }
  const closed = { 'S1.e/Common/1': 'd', 'S1.e/Common/2': 'd', 'S1.e/Common/3': 'sa' }, asked = { ...closed, 'S1.e/Common/1': 'a' }
  const grade = answers => reconcile(answers, only('AUTH.REP'), tables)['AUTH.REP'].grade
  assert.deepEqual([grade(closed), grade(asked), grade({ ...closed, 'S1.e/Common/1': 'skip' })], ['full', 'qualified', 'qualified'])
  // Each gate is the one in the bank.
  for (const [slot, groups] of Object.entries(T.gates)) assert.deepEqual(groups.map(g => g.map(x => [x.slot, x.unless ? ['$unless', ...x.codes] : x.codes])), Q[slot].when.map(g => g.map(x => [x.id, x.values])))
  // And an answer to a follow-up the survey had closed is not read.
  const party = { 'S5a.a/Common/1': 'monopoly', 'S5a.d/D07b/one-party': 'a' }, op = answers => matchCases3(answers, only('AUTH.OP'))['AUTH.OP'].grade
  assert.deepEqual([op(party), op({ ...party, 'S5a.a/D08b/rivals': 'yes' })], ['full', 'full'])
})

test('an answer that takes no side does not settle a deciding question', () => {
  for (const [slot, codes] of Object.entries(T.noSide)) {
    assert.ok(codes.every(c => Q[slot].ids.includes(c)), slot)
    assert.ok(Object.values(T.confirm).flat().some(r => r.all.some(x => x.slot === slot)), slot)
  }
  const fits = purposes => reconcile({ ...ready('AUTH.RES'), 'W2b.c/P87/purposes': purposes }, only('AUTH.RES'), T)['AUTH.RES']
  assert.equal(fits('us_only').grade, 'full')
  assert.equal(fits('other').grade, 'qualified')
  const noAnswer = reconcile({ ...ready('AUTH.DD'), 'G5.a/Common/1': 'other' }, only('AUTH.DD'), T)['AUTH.DD']
  assert.deepEqual([noAnswer.grade, noAnswer.conflict.kind], ['qualified', 'unanswered'])
  assert.match(noAnswer.policy, /does not settle it/)
})

test('restricted ballot access and a small edge limit the democratic profiles and block none', () => {
  for (const [slot, code] of [['S5a.a/Common/1', 'restricted'], ['S5a.b/Common/1', 'edge']]) {
    for (const id of ['AUTH.RD', 'AUTH.CD', 'AUTH.CL', 'AUTH.SL', 'CULT.02', 'CULT.07', 'ECON.03', 'ECON.04', 'ECON.17', 'SOC.04', 'OUT.01']) {
      assert.equal(matchCases3({ ...ready(id), [slot]: code }, only(id))[id].grade, 'qualified', id)
    }
    assert.ok(!Object.values(T.blocks).flat().some(r => r.all.some(x => x.slot === slot && x.codes.includes(code))))
  }
})

test('released editions do not go through the step', () => {
  for (const edition of [undefined, 'cases-1', 'cases-2']) {
    const out = presentProfiles(sample.answers, sample.scores, edition)
    assert.ok(Object.values(out).every(r => r.conflict === undefined && r.grade !== 'conflict'))
  }
  const rows = all()
  assert.ok(Object.entries(presentProfiles({}, rows, 'cases-2')).every(([id, r]) => r.grade === upTo(id, 'full')))
  assert.ok(Object.values(presentProfiles({}, rows, 'cases-3')).some(r => r.grade === 'conflict'))
})

test('the cases-3 catalog adds one profile, 27 sourced typical beliefs and 376 from the question review, and two are rebuilt', () => {
  assert.deepEqual(catalog.names, { ...frozenCatalog.names, 'AUTH.NS': 'National Socialism (neo-Nazism)' })
  // The added profile has no earlier rules to compare with. natsoc-cases-3.test.mjs covers it.
  const rebuilt = ['OUT.09', 'SOC.03'], old = Object.entries(catalog.rules).filter(([p]) => p !== 'AUTH.NS')
  for (const id of rebuilt) assert.ok(Object.values(catalog.rules[id]).filter(x => x.kind).length >= 3 && !Object.keys(frozenCatalog.rules[id]).length)
  const added = old.filter(([p]) => !rebuilt.includes(p)).flatMap(([p, r]) => Object.entries(r).filter(([k, x]) => !frozenCatalog.rules[p][k] && !x.defining && x.source).map(([, x]) => x.role))
  assert.deepEqual([added.length, new Set(added)], [27, new Set(['Typical'])])
  const news = old.flatMap(([p, r]) => Object.entries(r).filter(([k]) => !frozenCatalog.rules[p][k]).map(([, x]) => x))
  // The beliefs from the question review have no source passage yet, and none of them is required for a match.
  const reviewed = news.filter(x => !x.source && !x.defining)
  assert.equal(reviewed.length, 376); assert.ok(reviewed.every(x => x.kind !== 'irreducible' && x.role !== 'Core'))
  assert.ok(news.filter(x => !reviewed.includes(x)).every(x => ['sourced', 'provisional'].includes(x.source) && (x.cites.length || x.defining) && x.cites.every(c => c.title && /^https:/.test(c.url))))
})

test('every defining belief is marked irreducible or application, and every profile but one finding has an irreducible one', () => {
  for (const id of ids) {
    const rules = Object.values(catalog.rules[id]), core = rules.filter(r => r.kind)
    assert.ok(core.every(r => ['irreducible', 'application'].includes(r.kind) && r.claim && r.support.length && r.role === (r.kind === 'irreducible' ? 'Core' : 'Typical')), id)
    assert.ok(rules.every(r => r.kind || r.role !== 'Core'), id)
    assert.equal(core.some(r => r.kind === 'irreducible'), id !== 'AUTH.RAC', id)
    // At least three defining beliefs of both kinds. Only the two findings have fewer.
    const short = { 'AUTH.EA': 2, 'AUTH.RAC': 0 }, n = new Set(core.map(r => r.family)).size
    assert.equal(id in short ? n : Math.min(n, 3), short[id] ?? 3, id)
  }
})

// ---- the reading list
const bands = readings.bands, visible = readings.chromosomes.flatMap(c => c.regions.flatMap(r => r.bands))
test('460 visible positions, each on a real question with a place for every answer', () => {
  assert.equal(visible.length, 460); assert.equal(new Set(visible).size, 460)
  const before = released.chromosomes.flatMap(c => c.regions.flatMap(r => r.bands))
  assert.deepEqual(visible.filter(b => before.includes(b)), before)
  for (const [id, b] of Object.entries(bands)) {
    assert.ok(Q[b.slot], id)
    assert.deepEqual(new Set(b.k === 'o' ? Object.keys(b.map) : b.codes), new Set(Q[b.slot].ids), id)
    if (b.k === 'o') {
      for (const [c, v] of Object.entries(b.map)) if (['n', 'neutral', 'other'].includes(c) && released.bands[id]?.map?.[c] !== v) assert.equal(v, null, id)
      const v = Object.values(b.map).filter(x => x !== null); assert.ok(Math.min(...v) === -100 && Math.max(...v) === 100, id)
    }
    for (const c of b.cases ?? []) assert.deepEqual(new Set(Object.keys(c.map)), new Set(Q[c.slot].ids), id)
  }
  for (const [slot, [band]] of Object.entries(readings.slots)) { assert.ok(Q[slot], slot); assert.ok(band === null || bands[band], slot) }
  assert.equal(readings.slots['EC-10/Common/1/Detail'][0], 'EC-10~1')   // card 71
  assert.notEqual(readings.compare, released.compare)
})

test('every tension reads real answers and has a position to show it on', () => {
  const home = id => bands[id]?.host ?? id
  for (const c of readings.cases) {
    for (const [p, k] of c.flags) assert.ok(Q[c.p].ids.includes(p) && Q[c.c].ids.includes(k), c.id)
    assert.ok(visible.includes(home(c.id)), c.id)
  }
  const keys = readings.prompts.map(p => p.id)
  assert.equal(new Set(keys).size, keys.length)
  for (const p of readings.prompts) {
    for (const [slot, codes, band] of [[p.l, p.lc, p.lb], [p.r, p.rc, p.rb]]) {
      assert.ok(codes.length && codes.every(c => Q[slot]?.ids.includes(c)), `${p.id} ${slot}`)
      assert.ok(visible.includes(home(band)), `${p.id} ${band}`)
    }
    assert.ok(p.note && !/\bn\b|\bneutral\b/.test([...p.lc, ...p.rc].join(' ')), p.id)
  }
  assert.deepEqual([readings.cases.length, readings.prompts.length], [31, 191])
  assert.deepEqual([readings.first, readings.order], [10, ['paired cases', 'principle and case', 'scope check', 'trade-off']])
})

test('the results page is the built one, and shows conflicts and the first ten pairs', () => {
  const view = readFileSync(new URL('./genome-view.js', import.meta.url), 'utf8')
  for (const text of ['In conflict', 'data-cf', 'Show the rest', 'D.tens']) assert.ok(view.includes(text), text)
})

// ---- the words people read
const strings = x => typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []
test('no results sentence carries card marks, rule ids or our own terms', () => {
  const added = Object.entries(catalog.rules).flatMap(([p, r]) => Object.entries(r).filter(([k]) => frozenCatalog.rules[p]?.[k]?.claim !== r[k].claim).map(([, x]) => x.claim))
  const shown = [
    ...Object.values(bands).flatMap(b => [b.t, b.lo, b.hi, ...strings(b.stops)]),
    ...readings.cases.map(c => c.note), ...readings.prompts.map(p => p.note),
    ...Object.values(tables.blocks).flat().map(x => x.why), ...Object.values(tables.limits).flat().map(x => x.why), ...Object.values(tables.confirm).flat().map(x => x.why),
    ...tables.incompatible.flatMap(x => strings(x.slice(2))), ...tables.mixes.flatMap(x => strings(x.slice(2))),
    ...strings(notes.notes), ...added,
  ].filter(Boolean)
  assert.ok(shown.length > 2000, String(shown.length))
  const ids = new RegExp('\\b(?:' + Object.keys(catalog.names).map(x => x.replace('.', '\\.')).join('|') + ')\\b')
  for (const text of shown) {
    assert.ok(!/\*\*|choose this alone|\bbands?\b|core claim|typical claim/i.test(text), text)
    assert.ok(!ids.test(text), text)
  }
})

test('an answer between the two ends is named in its own words', () => {
  for (const id of visible) {
    const b = bands[id]; if (b.k !== 'o') continue
    for (const [code, v] of Object.entries(b.map)) if (v !== null && Math.abs(v) < 100 && !['a', 'd', 'sa', 'sd'].includes(code)) assert.ok(b.stops?.[code] ?? b.stops?.[v], `${id} ${code}`)
  }
})

test('a results page shows the setup and the grid row of a question, and plain answers', () => {
  const { C } = buildGenome({}, {}, Q, 'cases-3')
  for (const grid of cards.grids) assert.equal(new Set(grid.rows.map(r => C.questions[r.slot].stem)).size, grid.rows.length, grid.rows[0].slot)
  for (const [slot, q] of Object.entries(C.questions)) {
    if (Q[slot].lead) assert.ok(q.stem.startsWith(Q[slot].lead), slot)
    for (const label of Object.values(q.options)) assert.ok(!/\*\*|choose this alone/i.test(label), slot)
  }
  // An older edition keeps its bank. Only a pair of answers now comes with the setup of both questions.
  const old = { 'S1.f/Common/3': 'a' }
  assert.equal(buildGenome(old, {}, case2Questions, 'cases-2').C.questions, case2Questions)
})

test('every question feeds a rule, a position or a tension, apart from the listed ones', () => {
  const read = new Set([
    ...Object.values(catalog.rules).flatMap(r => Object.values(r).flatMap(x => [...x.support, ...x.oppose].flat().map(([slot]) => slot))),
    ...[T.blocks, T.limits, T.confirm].flatMap(t => Object.values(t).flat().flatMap(r => r.all.map(x => x.slot))), ...Object.values(T.deciding).flat(2).map(r => r.slot),
    ...Object.values(bands).flatMap(b => [b.slot, ...(b.cases ?? []).map(c => c.slot)]),
    ...readings.cases.flatMap(c => [c.p, c.c]), ...readings.prompts.flatMap(p => [p.l, p.r]),
  ])
  const unread = Object.values(unscored).filter(g => g.reason?.endsWith('It feeds a private note.')).flatMap(g => g.slots)
  assert.deepEqual(Object.keys(Q).filter(slot => !read.has(slot)).sort(), [...unread].sort())
  // Those still give the person a private sentence, so no question feeds nothing.
  for (const slot of unread) assert.ok(cases3Notes[slot] || applicationTopics[slot] && !cutNotes.includes(slot), slot)
})

test('a match that turns on few questions is still a match, and says which answers it rests on', () => {
  const answers = { 'PH-01/Common/1': 'core', 'SO-12/Common/2': 'a' }
  const out = matchCases3(answers, { ...only('OUT.12'), 'OUT.12': { ...row(), evidence: [{ slot: 'PH-01/Common/1', role: 'Core', value: 1 }] } })['OUT.12']
  assert.deepEqual([out.grade, out.rests], ['full', ['PH-01/Common/1', 'SO-12/Common/2']])
})

const scored = answers => JSON.parse(execFileSync('python3', ['-c', "import json,sys\nfrom d8_runtime import cases3\nprint(json.dumps(cases3.score(json.load(sys.stdin))))"], { input: JSON.stringify(answers), maxBuffer: 2 ** 28 }).toString())
/** Real surveys, through the real scorer and the step the page runs. */
const shown = surveys => {
  const code = "import json,sys\nfrom d8_runtime import cases3\nprint(json.dumps([cases3.score(a) for a in json.load(sys.stdin)]))"
  const scores = JSON.parse(execFileSync('python3', ['-c', code], { input: JSON.stringify(surveys), maxBuffer: 2 ** 30 }).toString())
  return surveys.map((a, i) => presentProfiles(a, scores[i], 'cases-3'))
}

test('refusing one side or both sides ends a Civil libertarianism match, and taking no side does not', () => {
  const full = ready('AUTH.CIV')
  for (const [a, b] of [['P7a', 'P7b'], ['NEW/unpopular-groups-pair/a', 'NEW/unpopular-groups-pair/b']]) {
    const grade = (x, y) => matchCases3({ ...full, [a]: x, [b]: y }, only('AUTH.CIV'))['AUTH.CIV'].grade
    assert.deepEqual([grade('a', 'sd'), grade('d', 'a'), grade('d', 'sd')], ['shared', 'shared', 'shared'], a)
    assert.equal(grade('a', 'sa'), 'full', a); assert.notEqual(grade('n', 'n'), 'shared', a)
  }
})

test('the faults the two reviews proved stay fixed, from the answers to the page', () => {
  const grades = (id, base, ...more) => shown([base, ...more.map(x => ({ ...base, ...x }))]).map(r => r[id].grade)
  // Only an explicit claim shows the finding. The question on police protection is not one.
  assert.deepEqual(grades('AUTH.RAC', {}, { 'C4a.b/Explore/1': 'd' }, { 'C4a.b/Common/1': 'd' }, { 'C4a.a/Common/1': 'a' }, { 'C4a.b/Common/1': 'd', 'BE-16/Common/1': 'a' }), ['hidden', 'hidden', 'scoped', 'scoped', 'hidden'])
  // One question left blank never costs a match. An answer against the view does.
  const lost = ['shared', 'qualified', 'hidden']
  for (const [id, base, slot, yes, no] of [
    ['AUTH.REST', { 'O5.b/Common/1': 'own_aim', 'O5.c/Common/1': 'decides', 'O5.a/Common/2': 'd', 'NEW/repaired-burglary': 'repair_enough' }, 'O5.c/Clarify/1', 'voluntary', 'unavailable'],
    ['AUTH.SUB', { 'G1.c/Common/1': 'lowest_capable', 'G1.c/Clarify/1': 'assist', 'CU-09/D07b/subsidiarity': 'a', 'G1.a/Common/1': 'local' }, 'G1.c/D07b/spillover', 'a', 'd'],
    ['AUTH.FED', { 'G1.a/D07b/state-decisions': 'state', 'G1.b.powers/Common/1': 'd', 'G1.a/Common/1': 'local', 'G1.b.powers/07/reserved': 'a' }, 'G1.b.voice/Common/1', 'equal', 'none'],
    ['AUTH.RL', Object.fromEntries(Object.entries(profileNotes.fewest['AUTH.RL']).filter(([k]) => k !== 'S3.d/D07b/only-defense')), 'S3.d/D07b/only-defense', 'a', 'd'],
  ]) {
    const [blank, good, bad] = grades(id, base, { [slot]: yes }, { [slot]: no })
    assert.deepEqual([blank, good], ['full', 'full'], id); assert.ok(lost.includes(bad), id)
  }
  // One answer about a court is no match for a view that turns on following joint decisions.
  assert.ok(grades('AUTH.INT', { 'W1.b/Common/1': 'tribunal' }, { 'W1.a/D08/delegated': 'bind' }).every(g => ['shared', 'hidden'].includes(g)))
  // "Legislators decide most laws, but voters decide some" is no match for Direct democracy, which is about most laws. The same sheet with most laws is.
  const some = { 'G5.a/Common/1': 'some_binding', 'G5.a/D07b/more-direct': 'a', 'G5.b/Common/1': ['initiative'], 'G5.a/D07i/regular': 'final' }
  assert.deepEqual(grades('AUTH.DD', some, { 'G5.a/D07i/regular': 'revisable' }, { 'G5.a/Common/1': 'binding' }), ['shared', 'shared', 'full'])
  // Mild answers on public morals are not Social conservatism: officials speaking up is not enough without schools, and without the belief there is no match.
  const holders = JSON.parse(readFileSync('scripts/cases-3/holders.json', 'utf8')), { 'CU-06/Common/1': _a, 'CU-06/Clarify/1': _b, ...mild } = holders['SOC.02']
  assert.deepEqual(grades('SOC.02', holders['SOC.02']), ['full'])
  assert.deepEqual(grades('SOC.02', mild, { 'CU-06/Repair/Example': 'favored' }, { 'CU-06/Repair/Example': 'favored', 'CU-06/Repair/Schooling': 'favored' }), ['shared', 'shared', 'full'])
  // Collective leadership with the last word does not rule out Marxism-Leninism.
  assert.deepEqual(grades('ECON.08', holders['ECON.08'], { 'S5b.c/Common/1': 'final' }), ['full', 'full'])
  // "Except when a vital national interest is at stake" keeps a veto, so it never lifts the view that gives it up. It limits it.
  const [full, vital] = shown([profileNotes.fewest['AUTH.INT'], { ...profileNotes.fewest['AUTH.INT'], 'W1.a/D08/delegated': 'vital' }]).map(r => r['AUTH.INT'].grade)
  assert.deepEqual([full, vital], ['full', 'qualified'])
})

test('on import limits, defense and some other reason is not defense alone', () => {
  const score = JSON.parse(execFileSync('python3', ['-c', "import json\nfrom d8_runtime import cases3\nprint(json.dumps([[e for e in cases3.score({'EC-18/Common/1': v})['AUTH.CL']['evidence'] if e['slot'] == 'EC-18/Common/1'] for v in (['strategic'], ['strategic', 'other'], ['other'])]))"], { maxBuffer: 2 ** 28 }).toString())
  assert.deepEqual(score.map(x => x.some(e => e.value > 0)), [true, false, false])
})

test('a box that counts only when ticked alone is still an open question beside another box', () => {
  assert.deepEqual(catalog.rules['AUTH.CL']['ECON.02.571'].alone, { support: { 'EC-18/Common/1': ['strategic'] } })
  const slot = 'EC-18/Common/1', base = JSON.parse(readFileSync('scripts/cases-3/holders.json', 'utf8'))['AUTH.CL']
  const [alone, two, other, open] = shown([['strategic'], ['strategic', 'unfair'], ['strategic', 'other'], ['open']].map(v => ({ ...base, [slot]: v }))).map(r => r['AUTH.CL'])
  for (const x of [alone, open]) assert.ok(!x.unsettled.includes('ECON.02.571') && !x.conflict?.slots.includes(slot), JSON.stringify(x.conflict))
  for (const x of [two, other]) { assert.ok(x.unsettled.includes('ECON.02.571')); assert.ok(x.conflict.slots.includes(slot), JSON.stringify(x.conflict)) }
  assert.deepEqual([alone, two, other, open].map(x => x.grade), ['full', 'qualified', 'qualified', 'full'])
})

test('an answer that keeps a belief from counting leaves its question open, and the catalog names that answer', () => {
  assert.deepEqual(catalog.rules['OUT.04']['OUT.04.353'].unless, { support: [[['EN-09/Common/2', ['reject']]]] })
  // Ties you chose count against only when you do not also agree that you owe your hometown. The line before that has no such condition.
  assert.deepEqual(catalog.rules['CULT.08']['CULT.08.659'].unless, { oppose: [[], [['BE-01/D07h/unchosen', ['a', 'sa']]]] })
  const slot = 'EN-09/Common/2', claim = 'OUT.04.353', base = { ...JSON.parse(readFileSync('scripts/cases-3/holders.json', 'utf8'))['OUT.04'], 'EN-09/Common/1': 'growth' }
  const real = [{}, { [slot]: 'means' }, { [slot]: 'reject' }].map(x => scored({ ...base, ...x })['OUT.04'])
  assert.deepEqual(real.map(r => [r.grade, r.unsettled.includes(claim)]), [['full', false], ['full', false], ['shared', true]])
  // This profile has two irreducible beliefs, so one left open is no match and its card asks nothing. A row that is still a match asks.
  const asks = answers => reconcile(answers, { ...only('OUT.04'), 'OUT.04': { ...row('qualified'), unsettled: [claim] } }, cases3Tables)['OUT.04'].conflict.slots
  assert.deepEqual(asks({ ...base, [slot]: 'reject' }), [slot])
  assert.deepEqual(asks({ [slot]: 'reject' }), ['EN-09/D08/prosperity', slot])
  assert.deepEqual(asks({ [slot]: 'means' }), ['EN-09/D08/prosperity'])
})

test('the choices added to older questions count only where their card says', () => {
  const both = { 'S5b.d.appointments/Common/1': 'voters', 'S5b.d.policy/Common/1': 'voters' }
  const reads = (id, claim, answers) => { const e = scored(answers)[id].evidence.filter(x => x.claim === claim); return e.map(x => Math.sign(x.value)) }
  assert.deepEqual([['AUTH.PER', 'PER.1'], ['AUTH.PER', 'PER.2'], ['AUTH.OP', 'OP.3']].map(([id, claim]) => reads(id, claim, both)), [[-1], [-1], [-1]])
  // The rest are evidence for nothing, and the step across profiles reads them nowhere.
  for (const [slot, code] of [['EC-03/Common/1', 'members'], ['EC-24/Common/1', ['ballot']], ['EC-24/D07b/main-route', 'ballot'], ['BE-11/Common/1', 'neither'], ['NEW/coal-and-gas', 'nuclear']]) {
    assert.ok(Q[slot].ids.includes([code].flat()[0]), slot)
    assert.ok(Object.values(scored({ [slot]: code })).every(r => !(r.evidence ?? []).some(e => e.slot === slot)), slot)
    assert.ok(![T.blocks, T.limits, T.confirm].flatMap(t => Object.values(t).flat()).some(r => r.all.some(x => x.slot === slot && x.codes.includes([code].flat()[0]))), slot)
  }
  // Syndicalism needs unions or direct action as the main route. A ballot measure leaves that open and is not an answer against it.
  const route = code => reconcile({ ...ready('ECON.14'), 'EC-24/D07b/main-route': code }, only('ECON.14'), cases3Tables)['ECON.14'].conflict?.kind === 'confirm'
  assert.deepEqual(['unions', 'ballot', 'other', 'elected'].map(route), [false, false, false, true])
})

test('the smallest example recorded for each profile gives a full match, and only the two findings have none', () => {
  const surveys = Object.entries(profileNotes.fewest)
  assert.deepEqual(ids.filter(id => !profileNotes.fewest[id]).sort(), ['AUTH.EA', 'AUTH.RAC'])
  const pages = shown(surveys.map(x => x[1]))
  assert.deepEqual(surveys.filter(([id], i) => pages[i][id].grade !== 'full').map(x => x[0]), [])
  assert.ok(surveys.every(([id], i) => pages[i][id].rests.length >= 3))
})

test('the other two ways to decide a full match: what is required, what lowers it, and the floor of three answers', () => {
  assert.equal(cases3Tables.mode, 'irreducible-plus-evidence')
  const [id, claim] = ids.flatMap(p => Object.entries(catalog.rules[p]).filter(([, r]) => r.kind === 'application').map(([k]) => [p, k])).find(([p]) => p === 'AUTH.CIV')
  const evidence = ['S2.a/Common/1', 'S2.a/Clarify/1', 'S3.a/Common/1'].map(slot => ({ claim: 'CIV.1', slot, role: 'Core', value: 100 })), answers = Object.fromEntries(evidence.map(e => [e.slot, 'sa']))
  const tables = mode => ({ ...T, mode, blocks: {}, limits: {}, confirm: {}, deciding: {}, mixes: [] }), run = (mode, over = {}, given = answers) => reconcile(given, { [id]: { ...row(), evidence, ...over } }, tables(mode))[id]
  for (const mode of ['minimum-three-defining', 'by-kind', 'irreducible-plus-evidence']) assert.equal(run(mode).grade, 'full')
  const two = { evidence: evidence.slice(0, 2) }
  assert.deepEqual(['by-kind', 'irreducible-plus-evidence'].map(mode => run(mode, two).grade), ['full', 'qualified'])
  assert.equal(run('irreducible-plus-evidence', two).conflict.kind, 'few')
  const against = { against: [claim] }
  assert.deepEqual(['by-kind', 'irreducible-plus-evidence'].map(mode => run(mode, against).grade), ['full', 'qualified'])
  assert.match(run('irreducible-plus-evidence', against).policy, /^You disagree, at least in one answer, with a belief that most holders share: “/)
  const need = { ...tables('irreducible-plus-evidence'), confirm: { [id]: [{ all: [{ slot: 'S2.a/Clarify/1', codes: ['sa'] }], note: 'A full match needs this.' }] } }, grade = value => reconcile({ ...answers, 'S2.a/Clarify/1': value }, { [id]: { ...row(), evidence: evidence.concat({ claim: 'CIV.1', slot: 'S3.b/Common/1', role: 'Core', value: 100 }) } }, need)[id].grade
  assert.deepEqual(['sa', 'skip', 'd'].map(grade), ['full', 'full', 'qualified'])
  // No card says that a full match needs an answer that it can do without.
  for (const [p, needs] of Object.entries(T.confirm)) for (const r of needs) {
    const { slot, codes } = r.all[0], q = Q[slot], c = q.ids.find(x => x !== 'n' && !codes.includes(x) && !(T.noSide[slot] ?? []).includes(x))
    if (q.multi || !c) continue
    const out = reconcile({ [slot]: c }, { [p]: row() }, { ...tables('irreducible-plus-evidence'), confirm: { [p]: [r] } })[p]
    assert.match(out.policy, /^(A typical holder would |For a typical holder, )\w.* You answered otherwise, so this match is qualified\.$/, p); assert.ok(!/ your /.test(out.policy.split(' You answered')[0]), out.policy)
  }
})

test('a pair that no answers can show together is not in the table of contradictory pairs', () => {
  const listed = new Set(tables.incompatible.map(([a, b]) => [a, b].sort().join(' ')))
  assert.deepEqual([tables.incompatible.length, tables.impossible.length], [329, 43])
  for (const pair of tables.impossible) assert.ok(pair.every(id => ids.includes(id)) && !listed.has([...pair].sort().join(' ')), pair.join())
  // Every rule-out that took the place of a pair names the passage of the profile's own description that it rests on.
  assert.ok(Object.values(tables.blocks).flat().filter(r => r.for === 'pair').every(r => r.source))
})

test('the eight newer questions: four views are reachable on three answers, and the everyday answer alone is no full match', () => {
  const grade = (id, ...sheets) => shown(sheets).map(r => r[id].grade)
  const rel = { 'PH-01/Common/1': 'none_universal', 'NEW/leaving-religion': 'theirs', 'NEW/bribe-abroad': 'custom', 'NEW/judge-other-societies': 'a' }
  const obj = { 'PH-01/Common/1': 'core', 'NEW/leaving-religion': 'wrong', 'NEW/bribe-abroad': 'wrong', 'NEW/judge-other-societies': 'd', 'SO-12/Common/2': 'a' }
  const mon = { 'PH-02/Common/1': 'one', 'NEW/one-thing-behind': 'a', 'NEW/library-or-crossing': 'one', 'NEW/unfair-but-happier': 'through' }
  const old = { 'PH-06/Common/1': 'restore', 'NEW/sunday-closing': 'bring_back', 'NEW/older-life-cost': 'yes' }
  assert.deepEqual([...grade('OUT.13', rel), ...grade('OUT.12', obj), ...grade('OUT.15', mon), ...grade('OUT.11', old)], ['full', 'full', 'full', 'full'])
  assert.deepEqual(grade('OUT.12', { 'PH-01/Common/1': 'core' }, rel), ['qualified', 'hidden'])
  // A sincere near miss: the same person with one case answered the other way.
  assert.deepEqual([...grade('OUT.13', { ...rel, 'NEW/bribe-abroad': 'wrong' }), ...grade('OUT.12', { ...obj, 'NEW/leaving-religion': 'theirs' }), ...grade('OUT.15', { ...mon, 'NEW/library-or-crossing': 'several' }), ...grade('OUT.11', { ...old, 'NEW/older-life-cost': 'no' })],
    ['qualified', 'qualified', 'qualified', 'qualified'])
})

test('the reviewed "None" answers and empty boxes, each from a holder who changes that one answer', () => {
  const holders = JSON.parse(readFileSync('scripts/cases-3/holders.json', 'utf8'))
  const cases = [['ECON.03', 'NEW/guaranteed-services', ['emergency']], ['ECON.03', 'CU-10/D07b/main-ground', 'none'], ['ECON.04', 'S1.f/Common/1', 'no_functions'], ['ECON.03', 'EC-24/Common/1', ['elected', 'workers_state']],
    ['ECON.07', 'EC-24/Common/1', ['none']], ['AUTH.DEF', 'W2a.a/Common/1', ['neither']], ['AUTH.FED', 'G3.a/Common/1', ['5']], ['ECON.10', 'NEW/owners-common', 'ban'], ['ECON.08', 'EC-01/Common/4', 'ban'],
    ['AUTH.RL', 'EC-06/Common/1', ['2']], ['ECON.01', 'EC-04/D07b/ownership-income', 'd'], ['CULT.02', 'S5b.a/D07g/movement', 'a'], ['AUTH.MIN', 'S1.f/Explore/2', 'a'], ['AUTH.SEC', 'C4a.c/Common/1', 'denied']]
  const pages = shown(cases.flatMap(([id, slot, value]) => [holders[id], { ...holders[id], [slot]: value }]))
  cases.forEach(([id, slot], i) => assert.deepEqual([pages[2 * i][id].grade, ['shared', 'hidden'].includes(pages[2 * i + 1][id].grade)], ['full', true], `${id} ${slot} ${pages[2 * i + 1][id].grade}`))
})

test('every contradictory pair has an answer behind it: one that shows a defining belief of one view and counts against the other', () => {
  const held = id => Object.values(catalog.rules[id]).filter(r => r.kind).flatMap(r => r.support)
  const denied = id => [...Object.values(catalog.rules[id]).flatMap(r => r.kind ? r.oppose : r.role === 'Contradictory' ? r.support : []), ...(T.blocks[id] ?? []).map(b => b.all.map(x => [x.slot, x.codes]))].filter(line => line.length)
  const against = (a, b) => held(a).some(line => denied(b).some(no => no.every(([slot, codes]) => line.some(([s, given]) => s === slot && given.some(c => codes.includes(c))))))
  assert.deepEqual(T.incompatible.filter(([a, b]) => !against(a, b) && !against(b, a)).map(([a, b]) => `${a} ${b}`), [])
})

test('the two school cases are read as a pair: speed only where students are behind does not limit gradualism', () => {
  // The bare row rests on few answers, so the reason is compared and not the grade.
  const held = (calm, behind) => reconcile({ 'PH-03/Common/1': 'small', 'PH-03/Cases/1': calm, 'PH-03/Cases/2': behind }, only('OUT.08'), { ...cases3Tables, deciding: {} })['OUT.08'].conflict?.kind
  assert.deepEqual([held('d', 'd'), held('d', 'a'), held('a', 'a'), held('a', 'd')], ['few', 'few', 'limit', 'confirm'])
})
