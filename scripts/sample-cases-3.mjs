// Scores the sample person's cases-3 answers again. Run it after a scoring rule changes, from the repository root:
//   NEXT_PUBLIC_D8_PREVIEW_EDITION=cases-3 node --import tsx scripts/sample-cases-3.mjs [ANSWERS.json]
// The answers were written by hand, on top of what the survey update carries over from the original sample. Without a
// file, the ones already in the fixture are used.
import { route, validateAnswers } from '../src/lib/d8/bank.ts'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const FILE = 'src/app/sample/example-cases-3.json', edition = 'cases-3'
const { answers, orderIndex } = JSON.parse(readFileSync(process.argv[2] ?? FILE, 'utf8'))
assert(validateAnswers(answers, edition))
const { used, remaining, limited } = route(answers, edition, orderIndex)
assert(!limited)
assert.deepEqual(remaining, [])
assert.deepEqual(Object.keys(used).sort(), Object.keys(answers).sort())
const scores = JSON.parse(execFileSync('python3', ['-B', '-c',
  'import json,sys;from d8_runtime import score;json.dump(score(json.load(sys.stdin),edition="cases-3"),sys.stdout,ensure_ascii=False,separators=(",",":"),allow_nan=False)',
], { input: JSON.stringify(used), maxBuffer: 50_000_000, encoding: 'utf8' }))
writeFileSync(FILE, JSON.stringify({ edition, orderIndex, answers: used, scores }) + '\n')
console.log(Object.keys(used).length, 'answers,', Object.keys(scores).length, 'rows')
