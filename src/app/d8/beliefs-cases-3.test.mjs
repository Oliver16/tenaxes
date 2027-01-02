// The personal beliefs as people see them: the scorer's grades after the last matching step, their chromosome and their place in the list.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { matchCases3 } from './matching-cases-3.ts'
import { buildGenome } from './genome-model.ts'
import readings from './readings-cases-3.json' with { type: 'json' }
import stances from '../../lib/d8/cases-3-stances.json' with { type: 'json' }

const beliefs = Object.keys(stances.names).filter(id => id.startsWith('BELIEF.'))
const run = code => JSON.parse(execFileSync('python3', ['-c', 'import json\nfrom d8_runtime import cases3\nfrom d8_runtime.test_cases3_beliefs import PLAIN, DEEP, BELIEVER, NATURAL\n' + code], { maxBuffer: 1e9 }))
const sheets = run(`print(json.dumps([[a, cases3.score(a)] for a in ({**PLAIN, **BELIEVER}, {**DEEP, **NATURAL}, {**PLAIN, **BELIEVER, 'NEW/covid-vaccines': 'harm', 'T6': 'leave_choice_to_worker'})]))`)
const seen = ([answers, rows]) => Object.fromEntries(Object.entries(matchCases3(answers, rows)).filter(([id, r]) => beliefs.includes(id) && ['full', 'qualified', 'scoped'].includes(r.grade)).map(([id, r]) => [id.slice(7), r.grade]))

test('the grades people see', () => {
  assert.deepEqual(seen(sheets[0]), { FAITH: 'full', DOUBTER: 'full', OFFICIAL: 'full', SCIENCE: 'full' })
  // Doubting that the dead appear is at odds with a usual paranormal belief, so that match is qualified.
  assert.deepEqual(seen(sheets[1]), { NATURALISM: 'full', PARANORMAL: 'qualified', RABBITHOLE: 'full', VACCINEDOUBT: 'full', FLATEARTH: 'scoped' })
  assert.deepEqual(seen(sheets[2]), { FAITH: 'full', DOUBTER: 'full', OFFICIAL: 'full', COVIDONLY: 'scoped' })
})

test('they have four traits on a chromosome of their own, and sit among the profiles', () => {
  const beyond = readings.chromosomes.at(-1)
  assert.deepEqual([beyond.name, ...beyond.regions.map(r => r.name)], ['Beyond politics', 'Strange things', 'Faith and spirits', 'Official stories', 'Science and vaccines'])
  assert.equal(beyond.regions.flatMap(r => r.bands).length, 14)
  const { D, C } = buildGenome(...sheets[1], undefined, 'cases-3')
  for (const id of beliefs) assert.ok(['Personal belief', 'Specific finding'].includes(D.kind[id]) && C.names[id] && C.texts[id], id)
  assert.equal(C.beside['BELIEF.FAITH'].name, 'Naturalism')
  const political = D.chr.slice(0, -1).flatMap(c => c.regions.flatMap(r => r.bands)).length
  assert.equal(D.chars.length - political, 14)
})
