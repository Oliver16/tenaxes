import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('public pages give the survey length as time, never as a count', () => {
  const pages = ['./page.tsx', './layout.tsx', './methodology/page.tsx', './social-preview/route.tsx', './d8/page.tsx',
    './d8/Landing.tsx', './d8/landing-stage-view.tsx', './d8/landing-try.tsx']
  for (const page of pages) {
    assert.doesNotMatch(read(page), /\b\d[\d,]*\s+(?:\w+\s+)?(?:questions?|decisions?)\b|\bbank of \d/i, page)
  }
  for (const page of ['./methodology/page.tsx', './d8/Landing.tsx', './d8/landing-stage-view.tsx', './d8/Survey.tsx']) {
    assert.match(read(page), /about 90 minutes/, page)
  }
})
