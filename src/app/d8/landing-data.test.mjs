// The landing page's examples belong to the edition people get now.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const load = async path => { const m = await import(path); return m.default ?? m }
const { currentLanding } = await load('./landing-edition.ts')
const { genomeOf } = await load('./landing-data.ts')
const { stageOf } = await load('./landing-stage.ts')
const { readingsFor } = await load('./readings.ts')
const { catalogFor } = await load('../../lib/d8/catalogs.ts')
const { bandsIn, subjectsIn } = await load('../../lib/d8/bands.ts')
const { newest } = await load('../../lib/d8/editions.ts')
const { route } = await load('../../lib/d8/bank.ts')
const source = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const clean = name => name.replace(/ \([A-Z]{2}\)$/, '')

test('with cases-2 current the page keeps the data it has always had', () => {
  const pins = { './landing-data.json': '05046cc2fb975d2ce22540564161e1562cedd6a2995c5d85b3dd5a6607f3f60f', './landing-tension.json': '4ac75ab3dac771fc140e7a6aba58c1e8804cf0b8086c8998395391e24b585b2a' }
  for (const [file, pin] of Object.entries(pins)) assert.equal(createHash('sha256').update(source(file)).digest('hex'), pin, file)
  const { data, tensions } = currentLanding('cases-2'), file = JSON.parse(source('./landing-data.json'))
  for (const key of Object.keys(data)) assert.deepEqual(data[key], file[key], key)
  assert.deepEqual(tensions, JSON.parse(source('./landing-tension.json')))
  // four chromosomes on a phone, all of them from the shared label
  assert.deepEqual(stageOf(genomeOf(data)).FEW, [...new Set(data.shared.traits.map(t => genomeOf(data).CHR[t[0]]))].sort((a, b) => a - b))
  assert.deepEqual(currentLanding(), currentLanding(newest))
})

test('each edition’s examples have its bands, its chromosomes and the names in its catalog', () => {
  for (const key of ['cases-2', 'cases-3']) {
    const { data, tensions, tries } = currentLanding(key), set = readingsFor(key), { N, CHR, SIZE } = genomeOf(data)
    assert.equal(N, bandsIn[key]); assert.equal(CHR.length, N); assert.equal(data.diff.length, N); assert.equal(tensions.w.length, N)
    assert.equal(data.chr.length, subjectsIn[key]); assert.equal(SIZE.length, subjectsIn[key])
    assert.deepEqual(data.chr, set.chromosomes.map(c => ({ n: c.name, r: c.regions.map(r => [r.name, r.bands.length]) })))
    assert.deepEqual(data.b.map(b => b[0]), set.ids.map(id => set.bands[id].t))
    for (const p of data.people) { assert.equal(p.v.length, N); assert.equal(p.s.length, N); assert.ok(p.r.length === N && p.r.every(r => r && !r.includes('**'))) }
    assert.deepEqual(data.names.map(n => n[0]).sort(), Object.values(catalogFor(key).names).map(clean).sort())
    assert.equal(data.names.find(n => n[0] === data.shared.name)[1], 3)
    assert.deepEqual([data.diff.filter(d => d >= 0).length, data.diff.filter(d => d > 0).length], [data.count.common, data.count.different])
    assert.equal(stageOf(genomeOf(data)).FEW.length, 4)
    assert.ok(tries.length === 5 && tries.every(t => t.i >= 0 && t.i < N))
  }
})

test('the cases-3 examples are two complete surveys, and their positions are in the data', () => {
  const { people, orderIndex } = JSON.parse(source('../../../scripts/landing/people-cases-3.json')), { data } = currentLanding('cases-3'), set = readingsFor('cases-3')
  assert.equal(people.length, 2)
  people.forEach((answers, p) => {
    assert.deepEqual(route(answers, 'cases-3', orderIndex).remaining, [])
    set.ids.forEach((id, i) => {
      const b = set.bands[id], a = answers[b.slot]
      if (b.k === 'o' && typeof a === 'string' && typeof b.map[a] === 'number') assert.equal(data.people[p].v[i], b.map[a], id)
    })
  })
})

test('the landing sections read sizes from the data, and only the server holds the data files', () => {
  const parts = ['Landing.tsx', 'landing-context.tsx', 'landing-data.ts', 'landing-matches.tsx', 'landing-stage-view.tsx', 'landing-stage.ts', 'landing-tension.tsx', 'landing-try.tsx']
  for (const file of parts) {
    const text = source('./' + file)
    assert.doesNotMatch(text, /\b(412|460|82|83)\b|\b1[89] (?:chromosomes|subjects|pairs)/, file)
    assert.doesNotMatch(text, /from '\.\/landing-(?:edition|data\.json|data-cases-3|tension\.json|tension-cases-3)/, file)
  }
})
