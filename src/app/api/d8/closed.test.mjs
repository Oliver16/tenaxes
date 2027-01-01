import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { mock } from 'node:test'

process.env.D8_MODE = 'live'
process.env.D8_SCORER_URL = 'http://127.0.0.1:9/'
process.env.D8_SCORER_SECRET = 'x'.repeat(32)
const calls = { progress: [], result: [], scorer: [] }
let draft = null
const at = path => new URL(path, import.meta.url)
mock.module(at('../../../lib/d8/storage.ts'), { namedExports: {
  sameDraftOwner: async () => true, hasPotentialDraft: async () => true, fetchProgress: async () => draft,
  saveProgress: async (...args) => { calls.progress.push(args); return { revision: 2 } },
  saveResult: async (...args) => { calls.result.push(args); return 'session' }, clearProgress: async () => true,
} })
const names = Object.keys(JSON.parse(readFileSync(at('../../../lib/d8/catalog.json'), 'utf8')).names)
mock.method(globalThis, 'fetch', async (_url, init) => {
  calls.scorer.push(init.body)
  return Response.json({ version: '08.9', scores: Object.fromEntries(names.map(n => [n, { grade: 'hidden' }])) })
})
const { PUT } = await import('./progress/route.ts')
const { POST } = await import('./submit/route.ts')
const { route, cases2Bank, choicesFor } = await import('../../../lib/d8/bank.ts')
const { settle } = await import('../../../lib/d8/closed.ts')

let answers = {}
for (;;) {
  const r = route(answers, 'cases-2', 0)
  if (!r.remaining.length) break
  const slot = r.remaining[0], code = choicesFor(slot, r.used, 'cases-2')[0]
  answers = { ...r.used, [slot]: cases2Bank[slot].multi ? [code] : code }
}
const gate = Object.keys(answers).find(slot => Object.keys(answers).some(k => !(k in route({ ...answers, [slot]: 'unsure' }, 'cases-2', 0).draftAnswers)))
const edited = settle({ before: answers, next: { ...answers, [gate]: 'unsure' }, closed: {}, edition: 'cases-2', orderIndex: 0 })
const shut = Object.keys(edited.closed)
const request = body => new Request('https://x.test/', { method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ version: '08.9', edition: 'cases-2', orderIndex: 0, revision: 1, answers: edited.answers, closed: edited.closed, ...body }) })

test('closed follow-ups are saved beside the draft, never among its answers', async () => {
  assert.ok(shut.length)
  assert.equal((await PUT(request())).status, 200)
  const [live, , , presentation] = calls.progress.at(-1)
  assert.ok(shut.every(slot => !(slot in live)))
  assert.deepEqual(presentation.closed, edited.closed)
  // An older page that sends them as live answers, or not at all, changes nothing.
  draft = { edition: 'cases-2', orderIndex: 0, revision: 1, answers: edited.answers, closed: edited.closed }
  await PUT(request({ closed: undefined, answers: { ...answers, [gate]: 'unsure' } }))
  assert.ok(shut.every(slot => !(slot in calls.progress.at(-1)[0])))
  assert.deepEqual(calls.progress.at(-1)[3].closed, edited.closed)
})

test('a submission sends no closed answer to the scorer or the result', async () => {
  for (const sent of [edited.answers, { ...answers, [gate]: 'unsure' }]) {
    assert.equal((await POST(request({ answers: sent }))).status, 201)
    const body = JSON.parse(calls.scorer.at(-1))
    assert.deepEqual(Object.keys(body).sort(), ['answers', 'edition', 'orderIndex', 'version'])
    assert.deepEqual(body.answers, edited.routed.used)
    const [live, , , , presentation] = calls.result.at(-1)
    assert.ok(shut.every(slot => !(slot in live) && !(slot in body.answers)))
    assert.equal(presentation.closed, undefined)
  }
})
