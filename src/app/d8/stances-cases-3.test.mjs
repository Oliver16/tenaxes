// The issue stances on the results page: a group of their own, opposed pairs together, and nothing they can change about a profile.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { matchCases3, stanceTables, cases3Tables } from './matching-cases-3.ts'
import { buildGenome } from './genome-model.ts'
import stances from '../../lib/d8/cases-3-stances.json' with { type: 'json' }
import sources from '../../lib/d8/cases-3-stance-sources.json' with { type: 'json' }
import source from '../../../scripts/cases-3/stances.json' with { type: 'json' }
import sample from '../sample/example.json' with { type: 'json' }

const load = async path => { const m = await import(path); return m.default && Object.keys(m).length === 1 ? m.default : m }
const { catalogFor } = await load('../../lib/d8/catalogs.ts')
const ids = Object.keys(stances.names), profiles = Object.keys(catalogFor('cases-3').names)
const row = grade => ({ kind: 'profile', grade, policy: '', evidence: [], split: { support: ['x'], oppose: [] } })
const rows = (grade = 'hidden', more = {}) => Object.fromEntries([...profiles, ...ids].map(id => [id, more[id] ?? row(grade)]))

test('the 83 profiles come out the same whatever the stances are', () => {
  for (const grade of ['full', 'qualified', 'shared', 'hidden']) {
    const alone = matchCases3({}, Object.fromEntries(profiles.map(id => [id, row(grade)])))
    for (const other of ['full', 'qualified', 'hidden']) {
      const out = matchCases3({}, { ...Object.fromEntries(profiles.map(id => [id, row(grade)])), ...Object.fromEntries(ids.map(id => [id, row(other)])) })
      assert.deepEqual(Object.keys(out), [...profiles, ...ids])
      for (const id of profiles) assert.deepEqual(out[id], alone[id], id)
    }
  }
  assert.ok(!JSON.stringify(cases3Tables).match(/"(STANCE|FINDING|ST)\./), 'a stance is in a table about the profiles')
})

test('only the stance moves when it contradicts a profile, and a pair with a label never does', () => {
  for (const [a, b] of stances.incompatible) {
    const [stance, other] = ids.includes(a) ? [a, b] : [b, a], out = matchCases3({}, rows('hidden', { [stance]: row('qualified'), [other]: row('full') }))
    assert.equal(out[stance].grade, 'conflict', a + ' ' + b)
    assert.ok(['full', 'qualified'].includes(out[other].grade), a + ' ' + b)
    assert.ok(stances.names[stance] && (stances.names[other] || catalogFor('cases-3').names[other]))
  }
  for (const [id, pair] of Object.entries(stances.pairs)) if (pair.label && stances.kinds[id] === 'Issue stance') {
    const out = matchCases3({}, rows('hidden', { [id]: row('qualified'), [pair.with]: row('qualified') }))
    assert.notEqual(out[id].grade, 'conflict', id)
  }
  assert.equal(stanceTables.findings.length, ids.filter(id => stances.kinds[id] === 'Specific finding').length)
})

test('the texts are the ones in the source, and sources are kept but not sent to the page', () => {
  assert.deepEqual(Object.keys(source), ids)
  for (const id of ids) {
    for (const field of ['name', 'description', 'matches_when']) assert.equal(stances.texts[id][field], source[id][field])
    assert.deepEqual(sources[id], source[id].sources)
    assert.ok(!('sources' in stances.texts[id]))
  }
})

test('a result scored for stances gets their group, and any other result is as it was', () => {
  const { D, C } = buildGenome({}, rows('hidden'), undefined, 'cases-3')
  for (const id of ids) {
    assert.equal(D.kind[id], stances.kinds[id])
    assert.deepEqual(C.texts[id], stances.texts[id])
    assert.ok(Array.isArray(D.prof[id]))
  }
  assert.deepEqual(C.stances, ids)
  assert.deepEqual(C.beside['ST.GUNRIGHTS'], { with: 'ST.GUNCONTROL', name: 'Gun control' })
  assert.ok(C.beside['ST.FISCAL'].label && C.beside['STANCE.ASSIMILATION'].name === 'Multiculturalism')
  for (const { name } of Object.values(C.beside)) assert.doesNotMatch(name, / \([A-Z]{2}\)$/)
  const before = buildGenome({}, Object.fromEntries(profiles.map(id => [id, row('hidden')])), undefined, 'cases-3')
  for (const { D, C } of [before, buildGenome(sample.answers, sample.scores), buildGenome(sample.answers, sample.scores, undefined, 'cases-2')]) {
    assert.ok(!('stances' in C) && !('beside' in C))
    assert.equal(Object.keys(C.names).length, C === before.C ? 83 : 82)
    assert.ok(!Object.values(D.kind).includes('Issue stance'))
  }
  const view = readFileSync(new URL('./genome-view.js', import.meta.url), 'utf8')
  for (const text of ["'Issue stance','Specific finding'", 'class="ppair"', "'Opposite: '", 'Your answers do not meet its conditions.', 'Too few of its conditions are settled to compare.', "'narrow finding'"]) assert.ok(view.includes(text), text)
})

test('a finding nobody answered says “Not enough answers”, and the older racism finding does not change', () => {
  const finding = (...slots) => ({ kind: 'finding', grade: 'hidden', display: 'conditions', policy: '', evidence: [], fields: { X: { evidence: slots.map(slot => ({ slot, met: false })) } } })
  const id = 'FINDING.NUKESKEEP', one = 'W2a.d/Common/1', two = 'W2a.d/Repair/present-posture'
  const shown = (answers, held = finding(one, two)) => matchCases3(answers, rows('hidden', { [id]: held }))[id]
  for (const answers of [{}, { [one]: 'skip' }, { [one]: 'unsure', [two]: 'skip' }]) assert.equal(shown(answers).display, 'insufficient')
  assert.equal(shown({ [one]: 'never', [two]: 'skip' }).display, 'conditions')
  assert.equal(shown({}, { ...finding(one), grade: 'scoped' }).display, 'conditions')
  const racism = finding('C4a.a/Common/1')
  assert.deepEqual(matchCases3({}, rows('hidden', { 'AUTH.RAC': racism }))['AUTH.RAC'], racism)
})

test('the landing page takes its count and its line on single issues from the current catalog', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8'), landing = read('./landing-matches.tsx')
  assert.match(read('../layout.tsx'), /const \{ names, stances \} = catalogFor\(newest\)\nconst compared = \{ profiles: Object\.keys\(names\)\.length, stances: !!stances \}/)
  assert.match(landing, /compared\.profiles/)
  assert.match(landing, /compared\?\.stances && 'Your results also cover positions on single issues/)
  assert.doesNotMatch(landing, /\d+ political traditions/)
  assert.ok(!catalogFor('cases-2').stances && catalogFor('cases-3').stances)
})

test('the web server expects every stance from the cases-3 scorer and none from the others', async () => {
  const { scoreRouted } = await load('../../lib/d8/server.ts'), was = [globalThis.fetch, process.env.D8_SCORER_SECRET, process.env.D8_SCORER_URL]
  process.env.D8_SCORER_SECRET = 'x'.repeat(40); process.env.D8_SCORER_URL = 'http://127.0.0.1:1/score'
  const ask = (scores, edition) => { globalThis.fetch = async () => Response.json({ version: '08.9', scores }); return scoreRouted({}, edition) }
  const old = Object.fromEntries(profiles.map(id => [id, row('hidden')])), released = Object.fromEntries(Object.keys(catalogFor('cases-2').names).map(id => [id, row('hidden')]))
  try {
    assert.equal(Object.keys(await ask(rows(), 'cases-3')).length, 83 + ids.length)
    await assert.rejects(ask(old, 'cases-3')); await assert.rejects(ask(rows(), 'cases-2')); await assert.rejects(ask(rows(), undefined))
    assert.equal(Object.keys(await ask(released, 'cases-2')).length, 82)
  } finally {
    globalThis.fetch = was[0]
    for (const [i, key] of [[1, 'D8_SCORER_SECRET'], [2, 'D8_SCORER_URL']]) if (was[i] === undefined) delete process.env[key]; else process.env[key] = was[i]
  }
})
