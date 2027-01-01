import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
const sessionId = randomUUID()
const result = JSON.parse(readFileSync(new URL('../../sample/example.json', import.meta.url)))
const initial = JSON.stringify(result)
let state = { history: [], revision: 0 },
  calls = 0,
  bad = false,
  busy = false
const db = {
  from(table) {
    assert.equal(table, 'd8_deep_dives')
    let update,
      match = true
    return {
      select() {
        return this
      },
      eq(k, v) {
        if (k !== 'session_id' && state[k] !== v) match = false
        return this
      },
      update(p) {
        update = p
        return this
      },
      maybeSingle() {
        if (!match) return { data: null }
        if (update) Object.assign(state, update)
        return { data: state }
      },
      then(resolve) {
        resolve(this.maybeSingle())
      },
    }
  },
  rpc(fn, args) {
    assert.equal(fn, 'd8_reserve_dive')
    if (busy) return { data: 'busy' }
    state.lease = args.p_lease
    return { data: 'ok' }
  },
}
mock.module(new URL('../../../lib/supabase-admin.ts', import.meta.url), {
  namedExports: { supabaseAdmin: db },
})
mock.module(new URL('../../../lib/d8/storage.ts', import.meta.url), {
  namedExports: { fetchResult: async (id) => (id === sessionId ? result : null) },
})
const api = await import('./results/[sessionId]/deep-dive/route.ts')
const origin = 'https://example.invalid'
function call(method, body, id = sessionId, from = origin) {
  return api[method](
    new Request(origin + '/api', {
      method,
      headers: { origin: from, 'content-type': 'application/json', 'x-d8-action': 'deep-dive' },
      body: JSON.stringify(body),
    }),
    { params: { sessionId: id } },
  )
}
test('owner-only generation, multiple clarifications, retries, failure isolation and deletion', async (t) => {
  process.env.D8_MODE = 'preview'
  process.env.OPENAI_API_KEY = 'fixture'
  process.env.D8_DEEP_DIVE_MODEL = 'fixture'
  process.env.D8_DEEP_DIVE = 'on'
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++
    const request = JSON.parse(options.body)
    assert.equal(request.store, false)
    assert.ok(!request.input.includes(sessionId))
    const packet = JSON.parse(request.input)
    const primary = packet.sources.find((x) => x.kind === 'answer')
    const other = packet.sources.find((x) => x.kind === 'answer' && x.topic !== primary.topic)
    const support = [
      primary.id,
      other.id,
      ...packet.sources.filter((x) => x.kind === 'reply').map((x) => x.id),
    ]
    const answer = {
      findings: [
        {
          kind: 'pattern',
          title: 'Test reading',
          reading: 'Test summary',
          support: bad ? ['fake'] : support,
          counter: [],
        },
      ],
      questions: packet.refinement
        ? []
        : [primary, other].map((x, i) => ({
            text: 'Which condition matters for case ' + i + '?',
            why: 'Test the scope',
            refs: [x.id],
          })),
    }
    return Response.json({
      object: 'response',
      status: 'completed',
      output: [
        {
          type: 'message',
          role: 'assistant',
          content: [{ type: 'output_text', text: JSON.stringify(answer), annotations: [] }],
        },
      ],
    })
  })
  const first = { consent: true, revision: 0, replies: {} }
  assert.equal((await call('GET', undefined, randomUUID())).status, 404)
  assert.equal((await call('POST', first, sessionId, 'https://other.invalid')).status, 403)
  assert.equal((await call('POST', { ...first, consent: false })).status, 400)
  assert.equal((await call('POST', { ...first, answers: {} })).status, 400)
  busy = true
  assert.equal((await call('POST', first)).status, 409)
  busy = false
  assert.equal(calls, 0)
  let r = await call('POST', first)
  assert.equal(r.status, 200, await r.text())
  assert.equal(state.history[0].questions.length, 2)
  assert.equal((await call('POST', first)).status, 409)
  const second = { ...first, revision: 1, replies: { q1: 'Context one', q2: 'Context two' } }
  bad = true
  assert.equal((await call('POST', second)).status, 502)
  bad = false
  assert.equal(state.revision, 1)
  assert.equal((await call('POST', second)).status, 200)
  assert.deepEqual(state.history[0].replies, {})
  assert.deepEqual(state.history[1].replies, second.replies)
  assert.equal((await call('POST', { ...second, revision: 2 })).status, 200)
  assert.equal(calls, 3)
  assert.equal((await call('POST', { ...second, revision: 2, replies: { q1: 'Revised' } })).status, 200)
  assert.equal((await call('GET')).headers.get('cache-control'), 'private, no-store')
  assert.equal((await call('DELETE')).status, 200)
  assert.deepEqual(state.history, [])
  assert.equal(JSON.stringify(result), initial)
})
