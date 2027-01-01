import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { cases2Bank, route } from '../../lib/d8/bank.ts'
import { nextOpenScreen, previousVisit, resumeTrail, surveyScreens } from './survey-path.ts'
import { parseDraft, readBackups, writeBackup } from './survey-recovery.ts'

const { pairs, grids } = JSON.parse(readFileSync(new URL('./survey-cards.json', import.meta.url), 'utf8'))
const filled = {
  ...Object.fromEntries(Object.entries(cases2Bank).map(([slot, q]) =>
    [slot, q.multi ? [q.ids[0]] : q.options.a ? 'a' : q.ids[0]],
  )),
  'EC-19/Common/2': 'other',
}

test('all checked orders place each routed slot on one screen and counterbalance every pair', () => {
  const orientations = new Map()
  const visitedGrids = new Set()
  for (let order = 0; order < 128; order += 1) {
    for (const answers of [{}, filled]) {
      const routed = route(answers, 'cases-2', order)
      const screens = surveyScreens(routed, order)
      const displayed = screens.flatMap(screen => screen.slots)
      assert.equal(displayed.length, routed.active.length)
      assert.deepEqual(new Set(displayed), new Set(routed.active))
      assert.equal(screens[0].module.part, 1)
      assert.equal(screens.at(-1).module.part, 7)
      assert.equal(nextOpenScreen(routed, screens, null) === null, routed.remaining.length === 0)
      for (const screen of screens) {
        if (screen.kind === 'grid') visitedGrids.add(screen.grid.id)
        if (screen.kind !== 'pair' || answers !== filled) continue
        const cases = screen.slots.slice(-2)
        assert.deepEqual(new Set(cases), new Set(screen.pair.slots))
        if (screen.rule) assert.equal(screen.slots[0], screen.rule)
        const key = screen.pair.id
        orientations.set(key, (orientations.get(key) ?? 0) + Number(cases[0] === screen.pair.slots[0]))
      }
    }
  }
  assert.deepEqual(new Set(orientations.keys()), new Set(pairs.map(pair => pair.id)))
  for (const [pair, count] of orientations) assert.equal(count, 64, pair)
  assert.deepEqual(visitedGrids, new Set(grids.map(grid => grid.id)))
})

test('legacy presentation remains one screen per active question in packet order', () => {
  for (const edition of [undefined, 'cases-1']) {
    const routed = route({}, edition)
    const screens = surveyScreens(routed)
    assert.deepEqual(screens.map(screen => screen.key), routed.active)
    assert.ok(screens.every(screen => screen.kind === 'single'))
  }
})

test('unsent first-write recovery retains the assigned order and its card selections', () => {
  const localStorage = {}
  for (const [method, value] of Object.entries({
    setItem(key, raw) { localStorage[key] = raw },
    getItem(key) { return localStorage[key] ?? null },
    removeItem(key) { delete localStorage[key] },
  })) Object.defineProperty(localStorage, method, { value })
  globalThis.window = { localStorage }
  try {
    const draft = parseDraft({ edition: 'cases-2', orderIndex: 7, revision: 0, answers: {} })
    const slot = 'EC-01/Common/1'
    assert.ok(writeBackup('polyaxis-d8-unsent:guest:test', draft, { [slot]: 'a' }, { [slot]: 'same-for-all' }))
    const recovered = readBackups('guest', { ...draft, orderIndex: 34 })
    assert.equal(recovered.draft.orderIndex, 7)
    assert.deepEqual(recovered.found[0].mine, [{ slot, to: 'a' }])
    assert.deepEqual(recovered.found[0].interactions, { [slot]: 'same-for-all' })
    assert.deepEqual(readBackups('another-owner', draft).found, [])
    assert.throws(() => parseDraft({ ...draft, orderIndex: undefined }), /metadata/)
  } finally {
    delete globalThis.window
  }
})

test('Back retraces visited cards across gaps and skips closed branches and the current card', () => {
  const screens = [
    {key:'first', slots:['a']}, {key:'inherited', slots:['b']},
    {key:'pair', slots:['c','d']}, {key:'next', slots:['e']},
  ]
  const r = { used:{a:'a', b:'b', c:'c', d:'d'}, remaining:['e'] }
  const history = resumeTrail(r,screens,['b','c'])
  assert.deepEqual(history,['first','pair'])
  assert.deepEqual(previousVisit([...history,'closed','next'],screens,'next'),{slot:'c',index:1})
  assert.deepEqual(previousVisit(history.slice(0,1),screens,'pair'),{slot:'a',index:0})
  assert.equal(previousVisit([],screens,'first'),null)
  assert.deepEqual(previousVisit(['pair','first'],screens),{slot:'a',index:1})
  assert.deepEqual(resumeTrail(r,screens,Object.keys(r.used)),[])
})

test('a newly created update never sends Back to a carried question', async () => {
  const {prepareUpdate} = await import('../../lib/d8/patch.ts')
  const {answers} = JSON.parse(readFileSync(new URL('../sample/example.json', import.meta.url),'utf8'))
  for (const edition of [undefined,'cases-1']) {
    for (const order of [0,1,63,127]) {
      const initial=prepareUpdate(answers,edition,order)
      const draft=parseDraft({revision:1,edition:'cases-2',orderIndex:order,answers:initial.draftAnswers,carried:{slots:Object.keys(initial.draftAnswers)}})
      assert.deepEqual(resumeTrail(initial,surveyScreens(initial,order),draft.carried.slots),[])
    }
  }
})
