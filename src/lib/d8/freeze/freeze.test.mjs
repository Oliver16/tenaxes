import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { after, mock, test } from 'node:test'
import { answerSets, editionsOf, nameOf, print, read, root, viewScores } from './sets.mjs'

// See README.md. Records nothing unless asked to.
const record = process.env.D8_FREEZE_RECORD === '1'
const recorded = {}
const golden = record ? {} : read('views.json')
function pin(section, actual) {
  if (record) { recorded[section] = actual; return }
  assert.deepEqual(Object.keys(actual), Object.keys(golden[section]))
  for (const [key, value] of Object.entries(actual)) assert.deepEqual(value, golden[section][key], section + ' ' + key)
}
after(() => {
  if (!record) return
  const body = Object.entries(recorded).map(([section, rows]) => JSON.stringify(section) + ':{\n' +
    Object.entries(rows).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}')
  writeFileSync(new URL('./views.json', import.meta.url), '{\n' + body.join(',\n') + '\n}\n')
})

// The update endpoint runs as it is. Only its database and its random order are replaced.
let source, saved
mock.module(new URL('../storage.ts', import.meta.url), { namedExports: {
  sameDraftOwner: async () => true,
  fetchResult: async () => source,
  saveProgress: async (...args) => { saved = args; return { revision: 1, edition: args[2] } },
} })
// The server build of React cannot draw. The image only needs a plain tree.
const createElement = (type, props, ...children) => ({ type, props, children })
globalThis.React = { createElement }
mock.module('react', { namedExports: { createElement }, defaultExport: { createElement } })
mock.module('next/og', { namedExports: { ImageResponse: Response } })

const load = async path => { const m = await import(path); return m.default && Object.keys(m).length === 1 ? m.default : m }
// These pins include the move to cases-2, so that edition is current here whatever the site gives people now.
const { editions: registered } = await load('../editions.ts')
mock.module(new URL('../editions.ts', import.meta.url), { namedExports: { editions: registered, newest: 'cases-2' } })
const bank = await load('../bank.ts')
const wording = await load('../survey-questions.ts')
const patch = await load('../patch.ts')
const genome = await load('../genome.ts')
const model = await load('../../../app/d8/genome-model.ts')
const map = await load('../../../app/d8/genome-map.ts')
const path = await load('../../../app/d8/survey-path.ts')
const topics = await load('../../../app/d8/profile-context.ts')
const notes = await load('../../../app/d8/application-readings.ts')
const friends = await load('../../../app/d8/friend-selector.ts')
const card = await load('../card.tsx')
const { shareFormats } = await load('../../sharing/model.ts')
const admin = await load('../../admin/d8-report.ts')
const update = await load('../../../app/api/d8/results/[sessionId]/update/route.ts')

/** The picture's band drawing: the svg with one group for each chromosome. */
const svgs = node => Array.isArray(node) ? node.flatMap(svgs) : !node || typeof node !== 'object' ? [] : node.type === 'svg' ? [node] : svgs(node.children)
const drawing = picture => {
  const [bands, ...rest] = svgs(picture).filter(svg => svg.children.flat().filter(n => n?.type === 'g').length === genome.groups.length)
  assert.ok(bands && !rest.length)
  return bands
}

const sets = answerSets()
const editions = [undefined, 'cases-1', 'cases-2']
const routed = (answers, edition, order) => {
  const r = bank.route(answers, edition, order)
  return { used: r.used, remaining: r.remaining, active: r.active, limited: r.limited, modules: r.modules, draftAnswers: r.draftAnswers }
}

test('released data files and the frozen scorer are unchanged', () => {
  const list = [
    ...['bank.generated', 'scenarios', 'survey-copy', 'wording-only', 'catalog', 'cases-2-order', 'cases-2-copy', 'cases-2-carry'].map(x => 'src/lib/d8/' + x + '.json'),
    ...['survey-cards', 'genome-readings'].map(x => 'src/app/d8/' + x + '.json'),
    ...['additions', 'option-extensions', 'retired'].map(x => 'd8_runtime/cases-2-' + x + '.json'),
    ...readdirSync(new URL('d8_runtime/_frozen/', root)).filter(x => /\.(py|json)$/.test(x)).sort().map(x => 'd8_runtime/_frozen/' + x),
  ]
  const hashes = Object.fromEntries(list.map(x => [x, createHash('sha256').update(readFileSync(new URL(x, root))).digest('hex')]))
  if (record) writeFileSync(new URL('./files.json', import.meta.url), JSON.stringify(hashes, null, 1) + '\n')
  else assert.deepEqual(hashes, read('files.json'))
})

test('each edition keeps its wording, choices, topics and place on the genome', () => {
  const rows = {}
  for (const edition of editions) {
    const questions = wording.questionsForEdition(edition), slots = Object.keys(questions)
    const open = Object.fromEntries(slots.map(s => [s, 'a']))
    rows[nameOf(edition)] = {
      questions: print(questions),
      choices: print(slots.map(s => [s, map.surveyChoices(s, bank.choicesFor(s, open, edition)), bank.choicesFor(s, {}, edition)])),
      ladders: print(slots.map(s => [s, [...map.ladder(s, bank.choicesFor(s, open, edition)) ?? []], map.whereIs(s) ?? null])),
      topics: print(topics.topicsForEdition(edition)),
    }
  }
  pin('editions', rows)
  pin('layout', { map: print(map.GENOME_MAP), groups: print(genome.groups), ids: print(genome.ids) })
})

test('all 128 orders give the same path and the same screens', () => {
  const answers = [
    ['blank', {}], ...['replay:Target0', 'plan:template/L', 'conflict:AUTH.DD+AUTH.RD', 'sparse:3'].map(n => [n, sets.find(s => s.name === n).answers]),
  ]
  const rows = {}
  for (const [name, a] of answers) for (let order = 0; order < 128; order += 1) {
    const r = bank.route(a, 'cases-2', order), screens = path.surveyScreens(r, order)
    rows[name + '/' + order] = [print(routed(a, 'cases-2', order)), print(screens), print([path.nextOpenScreen(r, screens, null), path.resumeTrail(r, screens, [])])]
  }
  for (const { name, on, answers: a } of sets) {
    if (on !== 'earlier') continue
    rows[name] = [undefined, 'cases-1'].map(e => { const r = bank.route(a, e); return print([r, path.surveyScreens(r)]) })
  }
  pin('screens', rows)
})

test('answers alone give the same genome, notes and shared link in each edition', () => {
  const rows = {}
  for (const { name, on, answers } of sets) for (const edition of editionsOf(on)) {
    const shared = genome.snapshot(answers, edition)
    assert.ok(genome.validGenome(shared), name)
    const g = model.buildGenome(answers, {}, edition ? wording.questionsForEdition(edition) : undefined, edition)
    const plain = model.buildGenome(answers, {}, undefined, edition)
    rows[name + '/' + nameOf(edition)] = [print(g), print([plain.D.people, plain.D.rv]), print(shared), print(notes.applicationReadings(answers, edition)),
      g.D.rv['01'].length]
  }
  pin('answers', rows)
})

test('a complete result opens to the same view, section by section', () => {
  const scores = viewScores(), rows = {}
  for (const { name, on, answers } of sets) {
    if (!scores[name]) continue
    for (const edition of editionsOf(on)) {
      // Scores were recorded under cases-2 when the set can run there. Earlier editions use the same rules.
      const { D, C } = model.buildGenome(answers, scores[name], edition ? wording.questionsForEdition(edition) : undefined, edition)
      rows[name + '/' + nameOf(edition)] = Object.fromEntries([...Object.entries(D), ...Object.entries(C).map(([k, v]) => ['C.' + k, v])].map(([k, v]) => [k, print(v)]))
    }
  }
  assert.equal(Object.keys(scores).length, 14)
  pin('views', rows)
})

test('the admin report counts each edition the same way', () => {
  const scores = viewScores(), rows = {}
  // The report has two more lists since the pins were made. They stay empty for these editions.
  const pinned = ({ stances, findings, ...report }) => { assert.deepEqual([stances, findings], [[], []]); return report }
  for (const edition of editions) {
    const report = admin.createReport(edition), empty = print(pinned(report.finish()))
    // Thirty or more rows are needed before the report shows agreement and spread.
    for (const { name, on, answers } of sets) if (on !== 'all' && editionsOf(on).includes(edition))
      report.add(answers, scores[name] ?? {}, [], edition === 'cases-2' ? 7 : undefined)
    const full = pinned(report.finish())
    assert.ok(full.total >= 100)
    rows[nameOf(edition)] = { empty, ...Object.fromEntries(Object.entries(full).map(([k, v]) => [k, typeof v === 'number' ? v : print(v)])) }
  }
  pin('reports', rows)
})

test('links, cards and side-by-side comparisons are the same for each pair of editions', () => {
  const pick = { original: 'earlier/sample', 'cases-1': 'earlier/all-random', 'cases-2': 'replay:Target0' }
  const list = editions.map((edition, i) => {
    const answers = sets.find(s => s.name === pick[nameOf(edition)]).answers
    return { id: String(i), label: nameOf(edition), edition, snapshot: genome.snapshot(answers, edition) }
  })
  const bare = { id: '3', label: 'bare', snapshot: { ...list[0].snapshot, version: model.COMPARISON_VERSION } }
  const rows = {}
  for (const f of [...list, bare]) {
    const stored = { version: '08.9', key: f.snapshot.version, bands: f.snapshot.positions }
    const legacy = { ...stored, key: model.COMPARISON_VERSION }
    const sources = [undefined, null, { edition: null }, { edition: 'cases-1' }, { edition: 'cases-2' }, { edition: 'cases-9' }, { edition: 'original' }, {}]
    const friend = model.personFromPositions(f.snapshot, 'Friend')
    rows[f.label] = {
      version: f.snapshot.version, snapshot: print(f.snapshot), friend: print(friend),
      opens: print(sources.map(s => [genome.unpack(stored, s), genome.unpack(legacy, s)])),
      versions: sources.map(s => [genome.unpack(stored, s)?.version ?? null, genome.unpack(legacy, s)?.version ?? null]),
      // The drawing only. The name, logo and text around it may change.
      cards: print(Object.keys(shareFormats).map(format => drawing(card.GenomeCard({ g: f.snapshot, format })))),
    }
  }
  pin('shares', rows)
  pin('comparisons', Object.fromEntries(editions.map(e => {
    const c = friends.friendChoices([...list, bare], e)
    return [nameOf(e), { available: c.available.map(f => f.label), unavailable: c.unavailable, values: [...c.values] }]
  })))
})

test('taking the update from each earlier edition carries the same answers', async () => {
  const mode = process.env.D8_MODE
  process.env.D8_MODE = 'live'
  const orders = [0, 1, 63, 64, 127]
  let order = 0
  const draw = mock.method(globalThis.crypto, 'getRandomValues', a => { a[0] = order; return a })
  const post = async action => {
    saved = undefined
    const response = await update.POST(new Request('https://polyaxis.test/u', { method: 'POST',
      headers: { origin: 'https://polyaxis.test', 'x-d8-action': action, 'x-d8-owner': 'guest' } }), { params: { sessionId: 'x' } })
    return [response.status, await response.json(), saved]
  }
  try {
    const rows = {}
    for (const e of editions) rows['ask again/' + nameOf(e)] = print([...patch.slotsToAskAgain(e)])
    for (const [i, { name, on, answers }] of sets.filter(s => s.on === 'earlier').entries()) {
      assert.equal(on, 'earlier')
      for (const edition of [undefined, 'cases-1']) {
        const plans = orders.map(o => patch.prepareUpdate(answers, edition, o))
        order = orders[i % orders.length]
        source = { version: '08.9', answers, edition, scores: {}, sessionId: 'x', createdAt: '' }
        const [status, body, args] = await post('update')
        assert.equal(status, 201, name)
        rows[name + '/' + nameOf(edition)] = [Object.keys(plans[0].used).length, plans[0].remaining.length,
          print(plans.map(p => ({ used: p.used, remaining: p.remaining, active: p.active, modules: p.modules, draftAnswers: p.draftAnswers }))), print([body, args])]
      }
    }
    const current = sets.find(s => s.name === 'replay:Target0').answers
    source = { version: '08.9', answers: current, edition: 'cases-2', orderIndex: 7, interactions: { P2b: 'same-answer' }, scores: {}, sessionId: 'x', createdAt: '' }
    rows['cases-2 has no update'] = (await post('update')).slice(0, 2)
    rows['cases-2 copy'] = print(await post('copy'))
    pin('updates', rows)
  } finally {
    draw.mock.restore()
    if (mode === undefined) delete process.env.D8_MODE
    else process.env.D8_MODE = mode
  }
})
