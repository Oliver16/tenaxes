import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { landingTension, SAMPLE_3 } from '../../../scripts/landing-tension.ts'

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')), run = 'run: npx tsx scripts/landing-tension.ts'
const sample3 = new URL('../../../' + SAMPLE_3, import.meta.url)

test('the landing tension chart still matches the sample profile it links to', () => {
  for (const [file, bands, fixture] of [['./landing-tension.json', 412], ['./landing-tension-cases-3.json', 460, sample3]]) {
    const saved = read(file)
    if (!fixture) assert.deepEqual(saved, JSON.parse(JSON.stringify(landingTension())), run)
    else if (existsSync(fixture)) assert.deepEqual(saved, JSON.parse(JSON.stringify(landingTension(read(fixture)))), run)
    assert.equal(saved.w.length, bands)
    assert.ok(saved.pairs.length > 1 && saved.total >= saved.pairs.length)
    for (const p of saved.pairs) {
      assert.ok(p.q.every(Boolean) && p.a.every(Boolean), String(p.i))
      assert.ok(Math.sign(p.v[0]) === -Math.sign(p.v[1]) && p.v[0] !== 0, `pair ${p.i} must sit on opposite sides`)
    }
  }
})
