import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const load = async path => { const m = await import(path); return m.default ?? m }
const { bandsIn, subjectsIn } = await load('./bands.ts')
const { editions } = await load('./editions.ts')
const { readingsFor } = await load('../../app/d8/readings.ts')
const { currentTries } = await load('../../app/d8/landing-tries.ts')
const { DATA } = await load('../../app/d8/landing-data.ts')
const marker = key => key === 'original' ? undefined : key

test('public pages print the number of bands each edition really shows', () => {
  assert.deepEqual(bandsIn, Object.fromEntries(Object.keys(editions).map(key => [key, readingsFor(marker(key)).ids.length])))
  assert.deepEqual(subjectsIn, Object.fromEntries(Object.keys(editions).map(key => [key, readingsFor(marker(key)).chromosomes.length])))
  const pages = ['page.tsx', 'layout.tsx', 'privacy/page.tsx', 'social-preview/route.tsx', 'methodology/page.tsx', 'd8/page.tsx', 'd8/Landing.tsx', 'd8/landing-stage-view.tsx']
  for (const page of pages) assert.doesNotMatch(readFileSync(new URL('../../app/' + page, import.meta.url), 'utf8'), /\b(412|446|460)\b|1[89] subjects/, page)
})

test('the questions to try on the landing page keep their answers in order and in place in every edition', () => {
  for (const key of ['cases-2', 'cases-3']) {
    const set = readingsFor(key), first = readingsFor()
    for (const [n, t] of currentTries(key).entries()) {
      const band = set.bands[first.ids[t.i]], was = first.bands[first.ids[t.i]]
      assert.equal(t.o.length, DATA.tries[n].o.length)
      assert.ok(t.q && t.o.every(([label]) => label), key)
      assert.ok(!t.q.includes('**') && t.o.every(([label]) => !label.includes('**')), key)
      assert.deepEqual([band.k, band.map, set.codes(band)], [was.k, was.map, first.codes(was)], first.ids[t.i])
    }
  }
})
