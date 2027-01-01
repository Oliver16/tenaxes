import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { mock, test } from 'node:test'
import { answerSets, print, read } from './freeze/sets.mjs'

// A rehearsal: a later edition is registered and made current, using the parts of cases-2. Everything saved in an older
// edition must still open, and must be treated as that edition and not as the current one.
const real = await import('./editions.ts').then(m => m.editions ? m : m.default)
const later = { ...real.editions['cases-2'], label: 'Rehearsal', carriedAs: 'rehearsal', updatesFrom: ['original', 'cases-1', 'cases-2'] }
mock.module(new URL('./editions.ts', import.meta.url), { namedExports: { newest: 'cases-8', editions: { ...real.editions, 'cases-8': later } } })

const jar = new Map(), rows = {}
const query = table => new Proxy({}, { get: (_, method) => method === 'maybeSingle'
  ? async () => ({ data: rows[table] ?? null, error: null }) : () => query(table) })
mock.module(new URL('../supabase-admin.ts', import.meta.url), { namedExports: { supabaseAdmin: { from: query } } })
mock.module(new URL('../supabase-server.ts', import.meta.url), { namedExports: {
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) } }) } })
mock.module('next/headers', { namedExports: { cookies: () => ({ get: k => jar.get(k), getAll: () => [], set() {} }) } })

const load = async path => { const m = await import(path); return m.default && Object.keys(m).length === 1 ? m.default : m }
const edition = await load('./edition.ts')
const bank = await load('./bank.ts')
const wording = await load('./survey-questions.ts')
const storage = await load('./storage.ts')
const recovery = await load('../../app/d8/survey-recovery.ts')
const model = await load('../../app/d8/genome-model.ts')
const notes = await load('../../app/d8/application-readings.ts')
const genome = await load('./genome.ts')
const { parseClosed, settle } = await load('./closed.ts')
const readings = await load('../../app/d8/readings.ts')
const catalogs = await load('./catalogs.ts')
const map = await load('../../app/d8/genome-map.ts')
const topics = await load('../../app/d8/profile-context.ts')

const sets = answerSets(), golden = read('views.json')
const named = name => sets.find(s => s.name === name).answers
const saved = [
  ['cases-2', named('replay:Target0'), 7, { P2b: 'same-answer' }],
  ['cases-1', named('earlier/all-random'), undefined, undefined],
  [undefined, named('earlier/sample'), undefined, undefined],
]

test('only registered markers are editions', () => {
  for (const marker of ['original', 'cases-4', 'constructor', '', null, 2, {}]) {
    assert.equal(edition.isEdition(marker), false)
    assert.equal(edition.isModular(marker), false)
    assert.equal(edition.validPresentation(marker, 0, undefined), false)
    assert.equal(edition.validPresentation(marker, undefined, undefined), false)
    if (typeof marker === 'string') {
      assert.throws(() => edition.editionOf(marker), /Unknown survey edition/)
      assert.equal(bank.validateAnswers({}, marker), false)
    }
  }
  assert.deepEqual([undefined, 'cases-1', 'cases-2', 'cases-8'].map(edition.isModular), [false, false, true, true])
})

test('results and drafts saved in an older edition still open once a later one is current', async () => {
  for (const [marker, answers, orderIndex, interactions] of saved) {
    const stored = marker ? { ...answers, __wording: marker, ...(orderIndex === undefined ? {} : { __order: orderIndex, __actions: interactions }) } : answers
    rows.d8_results = { version: '08.9', answers: stored, scores: {}, created_at: 'then' }
    rows.d8_progress = { version: '08.9', answers: stored, revision: 3, updated_at: 'then' }
    const result = await storage.fetchResult('11111111-1111-4111-8111-111111111111')
    const draft = await storage.fetchProgress()
    for (const row of [result, draft]) {
      assert.equal(row.edition, marker)
      assert.equal(row.orderIndex, orderIndex)
      assert.deepEqual(row.answers, answers)
      assert.ok(edition.validPresentation(row.edition, row.orderIndex, row.interactions) && bank.validateAnswers(row.answers, row.edition))
    }
    assert.deepEqual(recovery.parseDraft(draft).answers, answers)
    const path = bank.route(draft.answers, draft.edition, draft.orderIndex)
    assert.deepEqual([path.remaining, !!path.modules], [[], marker === 'cases-2'])
  }
})

test('a follow-up an edit closes is kept in the draft of its own edition, current or not', async () => {
  const gate = 'S1.b/Common/1', followUp = 'S1.b/Clarify/1'
  for (const marker of ['cases-2', 'cases-8']) {
    const before = { [gate]: 'a', [followUp]: 'sa' }
    const shut = settle({ before, next: { ...before, [gate]: 'd' }, closed: {}, edition: marker, orderIndex: 7 })
    assert.deepEqual([shut.answers, shut.closed], [{ [gate]: 'd' }, { [followUp]: { value: 'sa', gates: { [gate]: 'a' } } }])
    assert.deepEqual(parseClosed(shut.closed, marker, shut.answers), shut.closed)
    rows.d8_progress = { version: '08.9', revision: 3, updated_at: 'then',
      answers: { ...shut.answers, __wording: marker, __order: 7, __closed: shut.closed } }
    const draft = recovery.parseDraft(await storage.fetchProgress())
    assert.deepEqual([draft.edition, draft.answers, draft.closed], [marker, shut.answers, shut.closed])
    const back = settle({ before: draft.answers, next: { [gate]: 'a' }, closed: draft.closed, edition: marker, orderIndex: 7 })
    assert.deepEqual([back.answers, back.closed], [before, {}])
  }
  for (const marker of [undefined, 'cases-1', 'cases-9']) assert.deepEqual(parseClosed({ [followUp]: { value: 'sa', gates: {} } }, marker, {}), {})
})

test('an older result looks the same once a later edition is current', () => {
  for (const [marker, answers] of saved) {
    const name = sets.find(s => s.answers === answers).name + '/' + (marker ?? 'original')
    const view = model.buildGenome(answers, {}, marker ? wording.questionsForEdition(marker) : undefined, marker)
    assert.equal(print(view), golden.answers[name][0])
    assert.equal(print(genome.snapshot(answers, marker)), golden.answers[name][2])
    assert.equal(print(notes.applicationReadings(answers, marker)), golden.answers[name][3])
  }
})

test('the parts a result is read through come from its own edition', () => {
  for (const marker of [undefined, 'cases-1', 'cases-2']) {
    const set = readings.readingsFor(marker), bank = Object.keys(wording.questionsForEdition(marker))
    assert.equal(set.ids.length, 412)
    assert.equal(new Set(set.ids).size, 412)
    assert.equal(Object.keys(catalogs.catalogFor(marker).names).length, 82)
    assert.deepEqual(map.genomeMap(marker).flatMap(c => c.regions.flatMap(r => r.bands.map(b => b.id))), set.ids)
    assert.deepEqual(model.readingsForVersion(model.comparisonVersion(marker)), set)
    assert.ok(Object.values(topics.topicsForEdition(marker)).every(t => t.slots.every(s => typeof s === 'string') && t.profiles.length))
    assert.ok(set.ids.every(id => bank.includes(set.bands[id].slot)))
  }
  // Two choices exist only in the later factory question, and only there on its band.
  const title = readings.readingsFor().bands['EC-02~3']
  assert.deepEqual(readings.readingsFor('cases-2').codes(title), [...readings.readingsFor('cases-1').codes(title), 'working', 'private'])
  assert.throws(() => model.readingsForVersion('08.9-visible-1/cases-9'), /Unknown edition/)
  for (const call of [readings.readingsFor, catalogs.catalogFor, map.genomeMap, topics.topicsForEdition, wording.questionsForEdition, notes.applicationReadings.bind(null, {})])
    assert.throws(() => call('cases-9'), /Unknown survey edition/)
})

test('only results with a way forward are offered the update', () => {
  assert.deepEqual([undefined, 'cases-1', 'cases-2', 'cases-8', 'cases-4'].map(e => edition.hasUpdate(e)), [true, true, true, false, false])
  // Releasing in two steps, or taking a release back, leaves saved cases-8 work in place while cases-2 is current.
  assert.deepEqual([undefined, 'cases-1', 'cases-2', 'cases-8'].map(e => edition.hasUpdate(e, 'cases-2')), [true, true, false, false])
})

test('links from a later edition are their own version and never compare with an older one', () => {
  const answers = saved[0][1], link = genome.snapshot(answers, 'cases-8')
  assert.equal(link.version, '08.9-visible-1/cases-8')
  assert.ok(genome.validGenome(link))
  assert.notEqual(link.version, genome.snapshot(answers, 'cases-2').version)
})

test('code asks the registry what an edition can do and never tests for one by name', () => {
  const here = new URL('../../../', import.meta.url)
  for (const folder of ['src/lib/d8/', 'src/app/d8/', 'src/app/api/d8/', 'src/components/', 'src/lib/admin/', 'src/app/api/admin/d8/']) {
    for (const file of readdirSync(new URL(folder, here), { recursive: true }).filter(f => /\.tsx?$/.test(f))) {
      if (file === 'cases-3.ts') continue // That edition's own loader.
      const source = readFileSync(new URL(folder + file.replaceAll('\\', '/'), here), 'utf8')
        // The one real question about being current: a result from that edition has nothing to ask again.
        .replace('if (source === newest) return new Set()', '')
        // And the development switch, which names the edition it opens.
        .replace("NEXT_PUBLIC_D8_PREVIEW_EDITION === 'cases-3'", '')
      assert.doesNotMatch(source, /[=!]==?\s*(['"]cases-\d|newest\b)|(['"]cases-\d+['"]|\bnewest)\s*[=!]==?/, folder + file)
    }
  }
})
