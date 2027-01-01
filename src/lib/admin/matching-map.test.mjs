import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'

const load = async path => { const m = await import(path); return m.default && Object.keys(m).filter(k => k !== 'module.exports').length === 1 ? m.default : m }
const map = await load('./matching-map.ts'), { parseLine, formatLine } = await load('./rule-lines.ts')
const root = new URL('../../../', import.meta.url)
// Worked out from profiles.json, beliefs.json and the bank by the build's own Python, without the code under test.
const facts = JSON.parse(execFileSync('python3', ['scripts/cases-3/admin_facts.py'], { cwd: root, encoding: 'utf8', maxBuffer: 2 ** 28 }))
const { profiles } = map.profileList(), { questions } = map.questionList()

test('the admin pages show what the sources say, and the built files are not stale', () => {
  assert.ok(facts.built, 'run scripts/cases-3/build_scorer.py')
  // Counted from the sources, so a new profile or stance needs no change here.
  assert.deepEqual(profiles.map(p => p.id).sort(), Object.keys(facts.profiles).sort())
  assert.deepEqual(profiles.filter(p => map.readOnly(p.id)).map(p => p.id).sort(), facts.stances)
  for (const p of profiles) {
    const view = map.profileView(p.id)
    assert.deepEqual({ defining: p.defining, irreducible: p.irreducible, questions: p.questions, beliefs: view.beliefs.length, never_open: view.beliefs.filter(b => b.neverOpen).map(b => b.id),
      finding: [...new Set(view.finding.flat().flatMap(t => t.choices.map(c => t.slot + ' ' + c.code)))].sort() }, facts.profiles[p.id], p.id)
    if (p.group === 'finding') assert.ok(p.triggers > 0 && p.questions > 0, p.id + ' reads as empty')
    if (view.finding.length) assert.equal(p.triggers, facts.profiles[p.id].finding.length, p.id)
    if (view.beside) assert.ok(view.relations.some(r => r.id === view.beside.id && r.status !== 'none'), p.id)
  }
  assert.equal(questions.length, Object.keys(facts.questions).length)
  for (const q of questions) {
    const seen = map.questionView(q.slot).effects.flatMap(a => a.groups.flatMap(g => g.profiles.map(p => [p.id, g.effect, a.code].join(' '))))
    assert.deepEqual([...new Set(seen)].sort(), facts.reads[q.slot], q.slot)
    assert.equal(!!q.unscored, !q.profiles.length, q.slot)
  }
})

test('drafts start from the values that apply_drafts.py compares them with', () => {
  for (const [slot, value] of Object.entries(facts.questions)) assert.deepEqual(map.questionValue(slot), value, slot)
  for (const [key, value] of Object.entries(facts.beliefs)) assert.deepEqual(map.beliefValue(...key.split(' ')), value, key)
})

test('questions that no profile reads say why', () => {
  assert.deepEqual(questions.filter(q => q.unscored).map(q => q.slot).sort(), facts.unscored)
  assert.ok(questions.every(q => q.unscored === null || q.unscored.length > 20))
})

test('every line survives being read and written', () => {
  for (const [key, b] of Object.entries(facts.beliefs)) for (const line of [...b.support, ...b.oppose]) {
    const terms = parseLine(line, map.asked)
    assert.deepEqual(parseLine(formatLine(terms, map.asked), map.asked).map(t => [t.slot, [...t.codes].sort(), t.not]), terms.map(t => [t.slot, [...new Set(t.codes)].sort(), t.not]), key + ' ' + line)
  }
  assert.throws(() => parseLine('EC-04/Common/1 = nothing', map.asked), /no answer/)
  assert.throws(() => parseLine('S5a.a/Common/1 = open!', map.asked), /not a checklist/)
  assert.throws(() => parseLine('S5a.a/Common/1 != open', map.asked), /at least one/)
})

test('two boxes of one checklist stay two needs, and alternatives stay one', () => {
  const services = map.profileView('ECON.03').beliefs.find(b => b.id === 'ECON.03.611')
  assert.deepEqual(services.support.map(line => line.map(t => t.choices.map(c => c.code))), [[['routine'], ['school']]])
  assert.ok(services.oppose.some(line => line[0].choices[0].how === 'empty'), 'an empty box is shown as one')
  const routine = map.questionView('NEW/guaranteed-services').effects.find(a => a.code === 'routine').groups
  assert.ok(routine.some(g => g.together && g.effect === 'support' && g.profiles.some(p => p.id === 'ECON.03')))
  const trade = map.profileView('AUTH.CL').beliefs.find(b => b.id === 'ECON.02.571')
  assert.deepEqual(trade.support[0][0].choices.map(c => [c.code, c.how]), [['open', undefined], ['strategic', 'alone']])
})

test('each pair says where it comes from, and its conflicts match the build', () => {
  const found = []
  for (const [i, a] of profiles.entries()) for (const b of profiles.slice(i + 1)) {
    const [x, y] = [a.id, b.id].sort(), pair = map.pairView(x, y)
    if (pair.forA.length || pair.forB.length) found.push(x + '|' + y)
    assert.equal(pair.conflict > 0, pair.forA.length + pair.forB.length > 0, x + ' ' + y)
  }
  assert.deepEqual(found.sort(), facts.against)
  assert.deepEqual([['AUTH.ABS', 'AUTH.CD'], ['AUTH.FAS', 'AUTH.MIN'], ['AUTH.ABS', 'AUTH.FED'], ['AUTH.DD', 'AUTH.RD'], ['AUTH.AUTH', 'AUTH.CD']].map(p => map.pairView(...p).status),
    ['generated', 'exception', 'candidate', 'mix', 'impossible'])
  assert.deepEqual([['STANCE.NONINTERVENTION', 'STANCE.INTERVENTION'], ['STANCE.LAWORDER', 'STANCE.JUSTICEREFORM'], ['FINDING.NUKESFEWER', 'FINDING.NUKESKEEP']].map(p => map.pairView(...p).status), ['stance', 'label', 'opposite'])
  assert.deepEqual(profiles.filter(p => p.group !== 'finding' && p.checks !== 'pass').map(p => p.id), [])
  assert.deepEqual(profiles.filter(p => !map.readOnly(p.id) && p.checks !== 'pass').map(p => [p.id, p.checks]), [['AUTH.EA', 'excepted'], ['AUTH.RAC', 'none']])
})
