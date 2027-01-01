import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { presentProfiles } from './profile-presentation.ts'
import { cases3Tables as T } from './matching-cases-3.ts'

// An answer against a profile never improves it. Nor does neutral, "something else", "not sure", a skip or taking an answer
// for it away, and all of those count the same. Real surveys go through the real scorer and then the real matching step.
// FLIP="surveys changes seed" runs a larger search.
const ORDER = ['hidden', 'shared', 'scoped', 'conflict', 'qualified', 'full']
// A profile that is never more than a finding. Handing one a better grade in another test would prove nothing.
const NEVER_MORE_THAN_A_FINDING = ['AUTH.RAC', 'AUTH.EA', 'OUT.09', 'SOC.03']

test('no answer against a profile, and no open question, improves it', async () => {
  const size = (process.env.FLIP ?? '14 6 11').split(' ')
  const python = spawn('python3', ['scripts/cases-3/flip.py', ...size], { stdio: ['ignore', 'pipe', 'inherit'] })
  const rows = [], worse = [], best = {}
  let compared = 0
  for await (const line of createInterface({ input: python.stdout })) {
    const x = JSON.parse(line)
    if (x.scores) {
      const shown = presentProfiles(x.answers, x.scores, 'cases-3')
      rows[x.id] = Object.fromEntries(Object.entries(shown).map(([id, r]) => [id, r.grade]))
      for (const [id, grade] of Object.entries(rows[x.id])) if (ORDER.indexOf(grade) > ORDER.indexOf(best[id] ?? 'hidden')) best[id] = grade
      for (const [a, b] of T.incompatible) assert.ok(!(['full', 'qualified'].includes(rows[x.id][a]) && ['full', 'qualified'].includes(rows[x.id][b]) && [rows[x.id][a], rows[x.id][b]].includes('full')), a + b)
      continue
    }
    const [before, after] = x.pair.map(i => ORDER.indexOf(rows[i][x.profile]))
    assert.ok(before >= 0 && after >= 0, x.profile)
    compared++
    if (x.kind === 'open -> open' ? after !== before : after > before) worse.push(`${x.kind}: ${x.profile} ${ORDER[before]} to ${ORDER[after]} on ${x.slot} ${JSON.stringify(x.from)} to ${JSON.stringify(x.to)}`)
  }
  for (const id of NEVER_MORE_THAN_A_FINDING) assert.ok(ORDER.indexOf(best[id] ?? 'hidden') <= ORDER.indexOf('scoped'), id)
  if (process.env.FLIP) console.log(compared, 'compared', worse.length, 'improved\n' + worse.join('\n'))
  assert.ok(compared > 500, String(compared))
  assert.deepEqual(worse, [])
})
