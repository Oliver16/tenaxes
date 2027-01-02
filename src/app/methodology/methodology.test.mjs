import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const load = async path => { const m = await import(path); return m.default && Object.keys(m).filter(k => k !== 'module.exports').length === 1 ? m.default : m }
const root = new URL('../../../', import.meta.url), read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'))
const { criteria } = await load('../../lib/d8/criteria.ts'), { example } = await load('./example-cases-3.ts')
const all = criteria(), tables = read('d8_runtime/_cases3/tables.json').profiles, across = read('src/app/d8/reconcile-cases-3.json')

test('the worked example is what the scorer works out today, and its sentences still hold', () => {
  execFileSync('python3', ['scripts/cases-3/methodology_example.py', '--check'], { cwd: root })
  const ex = example(), of = role => ex.rows.filter(r => r.role === role).map(r => r.verdict)
  assert.deepEqual([ex.main.name, ex.grade, ex.result.grade, ex.contrast.name, ex.contrast.alone, ex.contrast.result.grade], ['Distributism', 'full', 'qualified', 'Civic republicanism', 'full', 'shared'])
  assert.deepEqual(of('irreducible'), ['yes', 'yes'])
  assert.deepEqual(of('application').sort(), ['no', 'no', 'yes', 'yes'])
  assert.ok(ex.main.rules.length === 2 && ex.main.rules.every(r => r.kind === 'blocks'))
  assert.match(ex.contrast.result.policy, /rule out a match/)
})

test('every profile, stance and finding has one page with all of its rules', () => {
  assert.equal(new Set(all.map(c => c.slug)).size, all.length)
  for (const c of all) {
    assert.match(c.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/)
    assert.equal([...c.irreducible, ...c.usual].flat().length + c.common.length + c.contrary.length, c.beliefs.length, c.id)
    assert.ok(c.beliefs.length || c.finding.length, c.id)
    assert.ok(c.read.length, c.id + ' shows no source')
  }
  for (const [id, t] of Object.entries(tables)) {
    const c = all.find(x => x.id === id)
    assert.equal(c.tradition, !!t.tradition, id)
    for (const kind of ['blocks', 'limits', 'confirm']) assert.equal(c.rules.filter(r => r.kind === kind).length, (across[kind][id] ?? []).length, id)
    assert.equal(c.relations.filter(r => ['generated', 'exception'].includes(r.status)).length, across.incompatible.filter(([a, b]) => a === id || b === id).length, id)
  }
})

test('the cutoffs printed on the page are the ones the scorer uses', () => {
  const scorer = readFileSync(new URL('d8_runtime/_cases3/export89.py', root), 'utf8')
  assert.match(scorer, /SUPPORTED, IN_FAVOR, BEYOND = \.25, \.60, 2\n/)
  assert.deepEqual([read('scripts/cases-3/settings.json')].map(s => [s.defining, s.common_quarter_of, s.common_for_all]), [['irreducible-plus-evidence', 'asked', false]])
  assert.match(readFileSync(new URL('src/app/d8/genome-view.js', root), 'utf8'), /KIN=\[\[85,'Siblings'\],\[75,'First cousins'\],\[65,'Second cousins'\],\[55,'Distant cousins'\],\[0,'Strangers'\]\],KMIN=40/)
  assert.match(readFileSync(new URL('src/app/d8/reconcile.ts', root), 'utf8'), /PAIR_RULE: PairRule = 'both'/)
})
