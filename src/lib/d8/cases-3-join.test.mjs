import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { answerSets, editionsOf } from './freeze/sets.mjs'

// cases-3 is registered but not released. This file opens it with the development switch; the first test checks that
// nothing else does.
const SWITCH = 'NEXT_PUBLIC_D8_PREVIEW_EDITION'
process.env[SWITCH] = 'cases-3'
process.env.D8_MODE = 'live'
const load = async path => { const m = await import(path); return m.default && Object.keys(m).filter(k => k !== 'module.exports').length === 1 ? m.default : m }
const { newest, isOpen, hasUpdate, carryFrom, originOf } = await load('./edition.ts')
const { route, validateAnswers, cases3Bank, cases2Bank, questions, ticked } = await load('./bank.ts')
const { prepareUpdate } = await load('./patch.ts')
const { parseWrite } = await load('./server.ts')
const { surveyScreens } = await load('../../app/d8/survey-path.ts')
const { surveyChoices } = await load('../../app/d8/genome-map.ts')
const { buildGenome } = await load('../../app/d8/genome-model.ts')
const { withPlainLabels } = await load('./labels.ts')
const root = new URL('../../../', import.meta.url)
const json = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'))
const full = json('scripts/cases-3/record/carry-full.json')
const sets = answerSets()

const run = (env, code) => execFileSync(process.execPath, ['--conditions=react-server', '--import', 'tsx', '--input-type=module', '-e', code],
  { cwd: root, encoding: 'utf8', env: { ...process.env, [SWITCH]: '', NODE_ENV: 'development', ...env } }).trim()

test('only a development server with the switch set opens cases-3', () => {
  const code = `const load = async p => { const m = await import(p); return m.default ?? m }
    process.env.D8_MODE = 'live'
    const e = await load('./src/lib/d8/edition.ts'), s = await load('./src/lib/d8/server.ts')
    const write = await s.parseWrite(new Request('https://x.test/p', { method: 'PUT', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ version: '08.9', edition: 'cases-3', orderIndex: 3, revision: 0, answers: {} }) }), false)
    console.log(JSON.stringify([e.newest, e.isOpen('cases-3'), e.hasUpdate('cases-2'), write.status ?? 'accepted']))`
  const closed = ['cases-2', false, false, 409]
  assert.deepEqual(JSON.parse(run({}, code)), closed)
  assert.deepEqual(JSON.parse(run({ NODE_ENV: 'production', [SWITCH]: 'cases-3' }, code)), closed)
  assert.deepEqual(JSON.parse(run({ [SWITCH]: 'cases-3' }, code)), ['cases-3', true, true, 'accepted'])
  for (const edition of [undefined, 'cases-1', 'cases-2', 'cases-3']) assert.ok(isOpen(edition))
  assert.ok(!isOpen('cases-4') && newest === 'cases-3' && hasUpdate('cases-2') && !hasUpdate('cases-3'))
})

test('the app and the bank scripts agree on every question, gap and screen', () => {
  const surveys = JSON.parse(execFileSync('python3', ['scripts/cases-3/agree.py', '240'], { cwd: root, encoding: 'utf8', maxBuffer: 2 ** 28 }))
  assert.equal(surveys.length, 240)
  for (const [n, survey] of surveys.entries()) {
    const path = route(survey.answers, 'cases-3', survey.order)
    assert.deepEqual(path.active, survey.active, 'survey ' + n)
    assert.deepEqual(path.remaining, survey.remaining, 'survey ' + n)
    assert.deepEqual(surveyScreens(path, survey.order).map(s => [s.kind, [...s.slots].sort()]), survey.screens, 'survey ' + n)
  }
})

test('answers are listed in the approved order', () => {
  for (const [slot, q] of Object.entries(cases3Bank)) assert.deepEqual(surveyChoices(slot, q.ids.slice(), 'cases-3'), q.ids)
})

test('an update keeps an answer only as its table says, from every older edition', () => {
  const sources = [['original', undefined], ['cases-1', 'cases-1'], ['cases-2', 'cases-2']]
  const seen = {}
  for (const [name, edition] of sources) for (const { name: set, answers, on } of sets) {
    if (!editionsOf(on).includes(edition)) continue
    const source = route(answers, edition, edition === 'cases-2' ? 0 : undefined)
    if (source.remaining.length) continue
    const plan = prepareUpdate(answers, edition, 20, 0)
    const kept = plan.draftAnswers
    assert.ok(validateAnswers(kept, 'cases-3'), set)
    const expected = {}
    for (const [slot, answer] of Object.entries(source.used)) {
      const { result, codes, to = slot, single } = full[name][slot]
      const now = [answer].flat().map(code => codes[code])
      if (result === 'retired' || result === 'ask') { assert.ok(now.every(c => c === null)); continue }
      if (now.includes(null)) continue
      const value = Array.isArray(answer) && !single ? now : now.length === 1 ? now[0] : undefined
      if (value !== undefined && validateAnswers({ [to]: value }, 'cases-3')) expected[to] = value
    }
    // Nothing extra is kept, nothing is altered, and what is missing can only be a follow-up that can no longer open.
    for (const [slot, value] of Object.entries(kept)) assert.deepEqual(value, expected[slot], `${name} ${set} ${slot}`)
    for (const slot of Object.keys(expected)) if (!(slot in kept)) assert.ok(!plan.active.includes(slot), `${name} ${set} ${slot}`)
    for (const slot of plan.active) if (!(slot in expected)) assert.ok(plan.remaining.includes(slot), `${name} ${set} ${slot} is not asked`)
    seen[name] = (seen[name] ?? 0) + 1
  }
  for (const [name] of sources) assert.ok(seen[name] >= 3, name)
})

test('a changed label never changes what was said', () => {
  // Every answer that carries to a different code is one of these. Each is stated by its card.
  const recoded = new Set()
  for (const [name, table] of Object.entries(full)) for (const [slot, { codes, to }] of Object.entries(table))
    for (const [old, now] of Object.entries(codes)) if (now && (now !== old || to) && !['skip', 'unsure'].includes(old)) recoded.add(`${slot}=${old} > ${to ?? slot}=${now}`)
  assert.deepEqual([...recoded].sort(), ['2 > NEW/tax-base=flat', '3 > NEW/tax-base=fall', '4 > NEW/tax-base=other', '5 > NEW/tax-base=none'].map(s => 'EC-16/Common/1=' + s))
})

test('the renamed question, the checklist that became a choice, and boxes that clear each other', () => {
  const base = sets.find(s => s.on === 'cases-2' && !route(s.answers, 'cases-2', 0).remaining.length).answers
  const after = change => prepareUpdate({ ...base, ...change }, 'cases-2', 20, 0)
  const tax = after({ 'EC-16/Common/1': '2' })
  assert.equal(tax.used['NEW/tax-base'], 'flat')
  assert.deepEqual(tax.movedFrom, { 'NEW/tax-base': 'EC-16/Common/1' })
  const carried = carryFrom({ edition: 'cases-2', carried: { from: 'original', slots: ['EC-16/Common/1'] } }, tax.draftAnswers, tax.movedFrom)
  assert.equal(originOf(carried, 'NEW/tax-base'), 'original')
  assert.ok(after({ 'EC-16/Common/1': '1' }).remaining.includes('NEW/tax-base'))
  assert.equal(after({ 'S2.a/Common/1': ['protect'] }).used['S2.a/Common/1'], 'protect')
  for (const ticks of [['content'], ['content', 'threat']]) assert.ok(after({ 'S2.a/Common/1': ticks }).remaining.includes('S2.a/Common/1'))
  assert.ok(after({ 'EC-06/Common/1': ['1', '2'], 'EC-06/Common/1/Rent': 'skip' }).remaining.includes('EC-06/Common/1'))
  assert.ok(after({ 'EC-11/D08b/health': 'stateless' }).remaining.includes('EC-11/D08b/health'))

  const land = cases3Bank['EC-06/Common/1']
  assert.deepEqual(ticked(land, ['1', '3'], '2'), ['3', '2'])
  assert.deepEqual(ticked(land, ['2', '3'], '6'), ['6'])
  assert.deepEqual(ticked(land, ['6'], '1'), ['1'])
  assert.deepEqual(ticked(land, ['1'], '1'), [])
  assert.ok(!validateAnswers({ 'EC-06/Common/1': ['1', '2'] }, 'cases-3') && validateAnswers({ 'EC-06/Common/1': ['1', '2'] }, 'cases-2'))
  for (const q of Object.values({ ...questions, ...cases2Bank })) assert.equal(q.apart, undefined)
})

test('a closed or retired answer never reaches the scorer', async () => {
  const [{ answers, order }] = JSON.parse(execFileSync('python3', ['scripts/cases-3/agree.py', '1'], { cwd: root, encoding: 'utf8' }))
  const open = { ...answers, 'S1.c/D08/state': 'yes' }
  let path = route(open, 'cases-3', order)
  while (path.remaining.length) { for (const slot of path.remaining) open[slot] = 'skip'; path = route(open, 'cases-3', order) }
  open['NEW/until-then'] = 'seize'
  const send = (body, complete = true) => parseWrite(new Request('https://x.test/s', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ version: '08.9', edition: 'cases-3', orderIndex: order, revision: 0, answers: body }) }), complete)
  const accepted = await send(open)
  assert.ok(!('NEW/until-then' in accepted.answers))
  assert.deepEqual(Object.keys(accepted.answers).sort(), [...path.active].sort())
  for (const gone of [{ 'EC-16/Common/1': '2' }, { 'S2.c/Common/1': ['safety'] }, { 'EC-11/D08b/health': 'stateless' }])
    assert.equal((await send({ ...open, ...gone })).status, 400)
  const { 'S1.c/D08/state': _, ...unfinished } = open
  assert.equal((await send(unfinished)).status, 422)
})

test('bold option names are drawn on the card and read plainly everywhere else', () => {
  const slot = 'NEW/coal-and-gas'
  assert.match(cases3Bank[slot].options.gas, /^\*\*.+\*\*/)
  for (const q of Object.values(withPlainLabels(cases3Bank))) for (const label of Object.values(q.options)) assert.ok(!label.includes('**'), q.slot)
  assert.equal(withPlainLabels(questions), questions)
  const { C } = buildGenome({ [slot]: 'gas' }, {}, cases3Bank, 'cases-3')
  assert.equal(C.questions[slot].options.gas, 'Replace it with a natural gas plant. The cheapest choice, with the lowest rates. About half the carbon. A few dozen jobs.')
})
