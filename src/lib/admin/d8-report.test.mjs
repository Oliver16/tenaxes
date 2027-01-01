import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { createReport } from './d8-report.ts'

const reconcile = createRequire(import.meta.url)('../../app/d8/reconcile-cases-3.json')

const id = (rows, key) => rows.find(row => row.id === key)
const pair = (rows, left, right) => rows.find(row => row.left === left && row.right === right)

test('uses edition-specific catalogs and keeps empty cohorts complete', () => {
  const original = createReport(undefined).finish()
  const revised = createReport('cases-1').finish()
  const modern = createReport('cases-2').finish()
  assert.deepEqual([original, revised, modern].map(r => r.questions.length), [701, 701, 705])
  for (const report of [original, revised, modern]) {
    assert.equal(report.total, 0)
    assert.equal(report.topics.length, 173)
    assert.equal(report.bands.length, 412)
    assert.equal(report.profiles.length, 82)
    assert.ok(report.measurement.agreement.every(row => row.agreement === null && row.kappa === null))
  }
  assert.ok(id(original.questions, 'EC-01/D07c/today-investor'))
  assert.equal(id(modern.questions, 'EC-01/D07c/today-investor'), undefined)
  assert.equal(id(modern.questions, 'NEW/flood-town').topic, 'EN-01')
  assert.ok(id(modern.questions, 'EC-02/D08b/title').options.some(option => option.id === 'private'))
})

test('counts route opportunities, encounters, named positions, carries, and grade changes', () => {
  const report = createReport('cases-2')
  const answers = {
    'EC-02/Common/1': ['workers', 'public'],
    'EC-02/D08b/title': 'working',
    'EC-01/D08b/majority': 'skip',
    'EC-01/Common/1/Detail': 'unsure',
    'BE-13/Common/1': 'irrelevant',
  }
  const raw = { kind: 'profile', grade: 'shared', split: { support: [], oppose: [] }, review: true, conflicts: ['CULT.06.1'] }
  report.add(answers, { 'CULT.06': raw }, ['EC-02/Common/1', 'EC-01/D08b/majority'], 127)
  const snapshot = report.finish()
  const question = id(snapshot.questions, 'EC-02/Common/1')
  assert.deepEqual([question.exposed, question.answered, question.carried], [1, 1, 1])
  assert.deepEqual(question.options.filter(option => option.count).map(option => option.id), ['workers', 'public'])
  assert.deepEqual(id(snapshot.topics, 'EC-02').respondents, 1)
  assert.equal(id(snapshot.topics, 'EC-02').carried, 1)
  assert.equal(id(snapshot.questions, 'EC-03/Common/1').eligible, 1)
  assert.equal(id(snapshot.questions, 'EC-03/Common/1').exposed, 0)
  assert.equal(id(snapshot.bands, 'EC-01~1').skip, 1)
  assert.equal(id(snapshot.bands, 'EC-01~2').unsure, 1)
  const position = id(snapshot.bands, 'EC-02~3').positions.find(p => p.count)
  assert.equal(position.value, 'working')
  assert.deepEqual(id(snapshot.bands, 'EC-02~2').positions.filter(p => p.count).map(p => p.value), ['workers', 'public'])
  const profile = id(snapshot.profiles, 'CULT.06')
  assert.deepEqual([profile.raw.shared, profile.displayed.hidden, profile.changed, profile.transitions.shared.hidden], [1, 1, 1, 1])
  assert.equal(profile.flags.conflicts, 1)
  assert.equal(Object.hasOwn(profile, 'split'), false)
  assert.equal(raw.grade, 'shared')
  report.add({}, {}, [], 0)
  assert.equal(snapshot.total, 1)
  assert.equal(id(snapshot.profiles, 'CULT.06').raw.missing, 0)
  assert.equal(id(report.finish().profiles, 'CULT.06').raw.missing, 1)
})

test('computes matched-case agreement and categorical association with fresh paired sample limits', () => {
  const report = createReport('cases-2')
  for (let i = 0; i < 29; i++) {
    const positive = i % 2 === 0
    report.add({
      P1a: positive ? 'sa' : 'sd', P1b: positive ? 'sa' : 'sd',
      'EC-03/Common/1': positive ? 'opposed' : 'permitted',
      'EC-03/Common/2': positive ? 'required' : 'preferred',
    }, {}, [], i)
  }
  report.add({ P1a: 'sa', P1b: 'sd' }, {}, ['P1b'], 127)
  let snapshot = report.finish()
  assert.deepEqual(pair(snapshot.measurement.agreement, 'P1a', 'P1b'), {
    left: 'P1a', right: 'P1b', n: 29, agreement: null, kappa: null,
  })
  assert.equal(pair(snapshot.conflicts, 'P1a', 'P1b').count, 1)
  assert.equal(pair(snapshot.conflicts, 'P1a', 'P1b').flags['sa / sd'], 1)
  assert.equal(id(snapshot.measurement.discrimination, 'P1b').n, 29)

  report.add({ P1a: 'sd', P1b: 'sd', 'EC-03/Common/1': 'permitted', 'EC-03/Common/2': 'preferred' }, {}, [], 30)
  snapshot = report.finish()
  assert.deepEqual(pair(snapshot.measurement.agreement, 'P1a', 'P1b'), {
    left: 'P1a', right: 'P1b', n: 30, agreement: 1, kappa: 1,
  })
  assert.equal(id(snapshot.measurement.discrimination, 'EC-03/Common/1').spread, 0.6)
  const redundancy = pair(snapshot.measurement.redundancy, 'EC-03/Common/1', 'EC-03/Common/2')
  assert.equal(redundancy.n, 30)
  assert.ok(Math.abs(redundancy.association - 1) < 1e-10)
})

test('withholds kappa and association when responses have no variation', () => {
  const report = createReport(undefined)
  for (let i = 0; i < 30; i++) report.add({ P1a: 'n', P1b: 'n' }, {}, [])
  const snapshot = report.finish()
  assert.deepEqual(pair(snapshot.measurement.agreement, 'P1a', 'P1b'), {
    left: 'P1a', right: 'P1b', n: 30, agreement: 1, kappa: null,
  })
  assert.equal(id(snapshot.measurement.discrimination, 'P1a').spread, 0)
  assert.equal(pair(snapshot.measurement.redundancy, 'P1a', 'P1b').association, null)
})

test('two contradictory matches are counted as in conflict, only in an edition that looks for them', () => {
  const [a, b] = reconcile.incompatible.find(([x, y]) => [x, y].every(id => !reconcile.confirm[id] && !reconcile.deciding[id] && !['CULT.06', 'AUTH.PAT', 'ECON.03'].includes(id)))
  const full = { kind: 'profile', grade: 'full', evidence: [] }
  const row = (edition, id) => {
    const report = createReport(edition)
    report.add({}, { [a]: full, [b]: full }, [], 0)
    return report.finish().profiles.find(p => p.id === id)
  }
  for (const id of [a, b]) {
    const found = row('cases-3', id)
    assert.deepEqual([found.raw.full, found.displayed.conflict, found.transitions.full.conflict], [1, 1, 1], id)
    assert.ok(!('conflict' in found.raw) && !('conflict' in row('cases-2', id).displayed))
  }
})

test('issue stances and findings are counted apart from the profiles, and only where a result was scored for them', () => {
  for (const edition of [undefined, 'cases-1', 'cases-2']) {
    const old = createReport(edition).finish()
    assert.deepEqual([old.stances, old.findings], [[], []])
  }
  const report = createReport('cases-3'), before = report.finish()
  const names = before.stances.concat(before.findings).map(row => row.id)
  assert.ok(before.stances.length && before.findings.length && new Set(names).size === names.length)
  assert.ok(!before.profiles.some(p => before.stances.some(s => s.id === p.id)))
  for (const key of ['AUTH.RAC', 'AUTH.EA', 'FINDING.NUKESFEWER']) assert.ok(id(before.findings, key), key)
  const stance = { kind: 'profile', grade: 'full', evidence: [] }, finding = (grade, observed) => ({ kind: 'finding', grade, observed })
  report.add({}, {}, [], 0) // Saved before there were any.
  report.add({}, { 'STANCE.PACIFISM': stance, 'FINDING.NUKESFEWER': finding('scoped', 1) }, [], 0)
  report.add({}, { 'STANCE.PACIFISM': { ...stance, grade: 'hidden' }, 'FINDING.NUKESFEWER': finding('hidden', 0) }, [], 0)
  const after = report.finish(), pacifism = id(after.stances, 'STANCE.PACIFISM')
  assert.deepEqual([pacifism.scored, pacifism.raw.full, pacifism.raw.hidden, pacifism.raw.missing], [2, 1, 1, 0])
  assert.deepEqual(id(after.findings, 'FINDING.NUKESFEWER'), { id: 'FINDING.NUKESFEWER', name: 'Nuclear disarmament', scored: 2, shown: 1, unanswered: 1 })
  assert.equal(after.profiles.length, before.profiles.length)
})
