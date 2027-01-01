import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { landingTension } from '../../../scripts/landing-tension.ts'

test('the landing tension chart still matches the sample profile it links to', () => {
  const saved = JSON.parse(readFileSync(new URL('./landing-tension.json', import.meta.url), 'utf8'))
  assert.deepEqual(saved, JSON.parse(JSON.stringify(landingTension())), 'run: npx tsx scripts/landing-tension.ts')
  assert.equal(saved.w.length, 412)
  for (const p of saved.pairs) {
    assert.ok(p.q.every(Boolean) && p.a.every(Boolean), String(p.i))
    assert.ok(Math.sign(p.v[0]) === -Math.sign(p.v[1]) && p.v[0] !== 0, `pair ${p.i} must sit on opposite sides`)
  }
})
