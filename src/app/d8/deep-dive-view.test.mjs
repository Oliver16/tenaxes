import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { editions } from '../../lib/d8/editions.ts'
import { questionsForEdition } from '../../lib/d8/survey-questions.ts'
import { changedSince, comparisons, evidence, isReport, nonblank, paragraphs, profileGrade, sameReplies, splitAnswer } from './deep-dive-view.ts'

const read = (name) => JSON.parse(readFileSync(new URL('../../../docs/analytics/' + name, import.meta.url), 'utf8'))
const revised = read('deep-dive-sample.json')
const latest = read('deep-dive-v10-sample.json')
const current = read('deep-dive-v11-sample.json')

test('every fixture is a readable report and every citation and question resolves', () => {
  for (const report of [revised, latest, current]) {
    assert.ok(isReport(report))
    for (const version of report.history) {
      for (const f of version.findings) {
        const ids = [...f.support, ...f.counter]
        assert.equal(Object.values(evidence(version, ids)).flat().length, ids.length)
        assert.ok(paragraphs(f.reading).length)
      }
      for (const q of version.questions) assert.ok(version.findings.some((f) => f.id === q.findingId))
    }
  }
  assert.ok(!isReport({ error: 'disabled' }))
  assert.ok(!isReport({ ...latest, revision: 2 }))
})

test('only the findings tied to changed replies differ, by either route', () => {
  const [one, two] = revised.history
  assert.deepEqual(comparisons(revised.history, 0), {})
  const { previous, first } = comparisons(revised.history, 1)
  assert.equal(previous, one)
  assert.equal(first, one)
  const expected = ['principles-3', 'tensions-6', 'tensions-9']
  assert.deepEqual([...changedSince(two, previous, previous)].sort(), expected)
  assert.deepEqual(changedSince(two, one, undefined).sort(), expected)
})

test('versions from different generations are never compared', () => {
  const fresh = latest.history[0]
  assert.deepEqual(comparisons([...revised.history, fresh], 2), {})
  assert.equal(comparisons([fresh, ...revised.history], 2).first, revised.history[0])
})

test('blank replies are left out, and an unchanged set is recognised', () => {
  assert.deepEqual(nonblank({ q1: '  ', q2: ' yes ' }), { q2: 'yes' })
  assert.ok(sameReplies({ q2: 'yes' }, { q2: 'yes' }))
  assert.ok(!sameReplies({}, { q2: 'yes' }))
})

test('an answer is only separated from its question when the boundary is clear', () => {
  assert.deepEqual(splitAnswer('Who decides? Selected — Voters. Always'), { question: 'Who decides?', answer: 'Voters. Always' })
  assert.deepEqual(splitAnswer('It should be legal. Strongly agree'), { question: 'It should be legal.', answer: 'Strongly agree' })
  assert.deepEqual(splitAnswer('Is it fair? No. The profit would be fair'), { question: 'Is it fair? No. The profit would be fair' })
  const row = 'What should the law say about businesses owned by each of these? All the workers together Ban it'
  assert.deepEqual(splitAnswer(row), { question: row })
  assert.equal(splitAnswer('The law binds only the U.S. Congress').answer, undefined)
})

test('profile grades use the genome page’s names and drop codes', () => {
  const source = { id: 'g', kind: 'profile', topic: 'x', text: 'Civic nationalism (CN) · shared. Some recorded evidence weighs against the fit.' }
  assert.deepEqual(profileGrade(source), { name: 'Civic nationalism', grade: 'Shared beliefs only', against: true })
  assert.equal(profileGrade({ ...source, text: 'Unknown' }), null)
})

test('no answer option in the question bank is ever clipped', () => {
  for (const key of Object.keys(editions)) {
    const edition = key === 'original' ? undefined : key
    for (const q of Object.values(questionsForEdition(edition))) {
      for (const option of Object.values(q.options).filter(Boolean)) {
        const label = option.replaceAll('**', '')
        const text = [q.lead, q.stem, label].filter(Boolean).join(' ').replaceAll('**', '')
        assert.ok([undefined, label].includes(splitAnswer(text).answer), text)
      }
    }
  }
})
