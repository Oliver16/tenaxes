// The sample page shows a result in the edition people get now: the original sample until cases-3 is current, then its own.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SWITCH = 'NEXT_PUBLIC_D8_PREVIEW_EDITION'
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')
/** What the page shows, worked out in a fresh process, because the current edition is fixed when the code loads. */
function shown(env) {
  const code = `const load = async p => { const m = await import(p); return m.default && Object.keys(m).filter(k => k !== 'module.exports').length === 1 ? m.default : m }
    ;(async () => {
    const { sample } = await load('./src/app/sample/sample.ts')
    const { newest } = await load('./src/lib/d8/editions.ts')
    const { BANDS } = await load('./src/lib/d8/bands.ts')
    const { catalogFor } = await load('./src/lib/d8/catalogs.ts')
    const { route } = await load('./src/lib/d8/bank.ts')
    const { buildGenome } = await load('./src/app/d8/genome-model.ts')
    const fixture = await sample.load(), catalog = catalogFor(sample.edition), all = { ...catalog.names, ...catalog.stances?.names }
    const { D, C } = buildGenome(fixture.answers, fixture.scores, undefined, sample.edition)
    console.log(JSON.stringify({ newest, edition: sample.edition, fixture, bands: D.chars.length, BANDS, profiles: Object.keys(catalogFor(newest).names).length,
      names: C.names, all, kinds: D.kind, rows: Object.fromEntries(Object.entries(C.people['01']).map(([id, r]) => [id, r.grade])),
      remaining: route(fixture.answers, sample.edition, fixture.orderIndex).remaining }))
    })()`
  const clean = { ...process.env, ...env }
  if (!env[SWITCH]) delete clean[SWITCH]
  delete clean.NODE_TEST_CONTEXT
  return JSON.parse(execFileSync(process.execPath, ['--conditions=react-server', '--import', 'tsx', '-e', code],
    { cwd: fileURLToPath(new URL('../../../', import.meta.url)), env: clean, encoding: 'utf8', maxBuffer: 50_000_000 }))
}

test('until cases-3 is current, the page shows the original sample unchanged', () => {
  assert.equal(createHash('sha256').update(read('./example.json')).digest('hex'), '63136de8f59e94575daa25aa5947ba4589762b741e4487fccc9b1bcdeb79e238')
  const now = shown({})
  if (now.newest === 'cases-3') return // released: the next test covers it
  assert.equal(now.edition, undefined)
  assert.deepEqual(now.fixture, JSON.parse(read('./example.json')))
  assert.deepEqual([now.BANDS, now.profiles], [412, 82])
})

test('once cases-3 is current, the page shows its own complete result, and every label is in its catalog', () => {
  const now = shown({ [SWITCH]: 'cases-3' }), saved = JSON.parse(read('./example-cases-3.json'))
  assert.deepEqual([now.newest, now.edition, saved.edition], ['cases-3', 'cases-3', 'cases-3'])
  assert.deepEqual(now.fixture, saved)
  assert.deepEqual(now.remaining, [])
  assert.equal(now.bands, now.BANDS)
  assert.deepEqual(Object.keys(saved.scores).sort(), Object.keys(now.all).sort())
  assert.deepEqual(Object.keys(now.rows).filter(id => !now.all[id] || now.names[id] !== now.all[id]), [])
  const matched = new Set(Object.keys(now.rows).filter(id => ['full', 'qualified', 'scoped'].includes(now.rows[id])).map(id => now.kinds[id]))
  for (const kind of ['Issue stance', 'Personal belief', 'Specific finding', 'Political tendency']) assert.ok(matched.has(kind), kind)
})

test('the page takes its counts from the edition', () => {
  const source = read('./page.tsx')
  assert.match(source, /\$\{BANDS\} political positions, .* \$\{profiles\} ideologies and traditions/)
  assert.doesNotMatch(source, /\b(412|460|82|83)\b/)
})
