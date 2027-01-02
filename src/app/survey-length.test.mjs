import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { route } from '../lib/d8/bank.ts'
import { prepareUpdate } from '../lib/d8/patch.ts'
import { SURVEY_MINUTES, updateTime } from './d8/update-time.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('public pages give the survey length as time, never as a count', () => {
  const pages = ['./page.tsx', './layout.tsx', './methodology/cases-2.tsx', './methodology/cases-3.tsx', './social-preview/route.tsx', './d8/page.tsx',
    './d8/Landing.tsx', './d8/landing-stage-view.tsx', './d8/landing-try.tsx']
  for (const page of pages) {
    assert.doesNotMatch(read(page), /\b\d[\d,]*\s+(?:\w+\s+)?(?:questions?|decisions?|modules?)\b|\bbank of \d/i, page)
  }
  for (const page of ['./methodology/cases-2.tsx', './methodology/cases-3.tsx', './d8/Landing.tsx', './d8/landing-stage-view.tsx', './d8/Survey.tsx']) {
    assert.match(read(page), /about 90 minutes/, page)
  }
})

test('drafts, updates and results never count the questions answered, kept or left', () => {
  for (const page of ['./d8/Survey.tsx', './d8/EditCopy.tsx', './d8/GenomeResults.tsx']) {
    const source = read(page)
    // A value printed straight before, or joined to, a word for questions.
    assert.doesNotMatch(source, /\}(?:<\/b>)?[ ]+(?:questions?|answers?|answered|responses?|decisions?|to go|recorded)\b(?!=)/i, page)
    assert.doesNotMatch(source, /\+\s*' (?:questions?|answers?|answered|responses?|decisions?|to go)\b(?! had two different)/i, page)
    assert.doesNotMatch(source, /(?:Question|questions?|answers) ?\(?'? ?\+|number to go/, page)
  }
})

test('the update estimate is its share of the 90 minute survey', () => {
  const { answers } = JSON.parse(read('./sample/example.json'))
  assert.equal(SURVEY_MINUTES, 90)
  for (const edition of [undefined, 'cases-1']) {
    const text = updateTime(prepareUpdate(answers, edition))
    const minutes = Number(text.match(/^about (\d+) minutes$/)?.[1])
    assert.ok(minutes >= 10 && minutes < SURVEY_MINUTES && minutes % 5 === 0, text)
  }
  assert.equal(updateTime(route({}, 'cases-2', 0)), 'about 90 minutes')
  const done = prepareUpdate(answers)
  assert.equal(updateTime({ ...done, remaining: done.remaining.slice(0, 1) }), 'a few minutes')
  assert.equal(updateTime({ ...done, remaining: [] }), 'a few minutes')
})
