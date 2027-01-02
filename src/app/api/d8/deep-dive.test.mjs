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
    const primary = packet.sources?.find((x) => x.kind === 'answer')
    const other = packet.sources?.find((x) => x.kind === 'answer' && x.topic !== primary?.topic)
    let answer
    if (request.text.format.name === 'essay_focus') {
      assert.deepEqual(Object.keys(packet), ['sources'])
      assert.ok(packet.sources.every((s) => s.kind === 'answer'))
      assert.deepEqual(
        request.text.format.schema.properties.anchors.items.enum,
        packet.sources.map((s) => s.id),
      )
      answer = {
        anchors: [primary.id, other.id],
        thesis: 'A principle',
        distinction: 'A distinguishing choice',
        limit: 'A condition',
      }
    } else if (packet.finding) {
      assert.deepEqual(Object.keys(packet).sort(), ['finding', 'question', 'reply', 'sources'])
      assert.equal(packet.finding.id, packet.question.findingId)
      assert.ok(packet.sources.every((s) => packet.question.refs.includes(s.id)))
      answer = {
        title: 'Revised',
        reading:
          packet.finding.section === 'philosophy'
            ? [packet.reply, 'Freedom', 'Human nature', 'Purpose', 'Limit']
            : packet.reply,
        ...(bad ? { id: 'unrelated' } : {}),
      }
    } else {
      assert.deepEqual(packet.focus.anchors, [primary.id, other.id])
      const schema = request.text.format.schema
      assert.deepEqual(
        schema.definitions.answerId.enum,
        packet.sources.filter((s) => s.kind === 'answer').map((s) => s.id),
      )
      assert.ok(
        schema.definitions.relationshipId.enum.includes(
          packet.candidates.profiles[0].citations.find((c) => c.startsWith('grade:')),
        ),
      )
      for (const [section, group] of Object.entries(schema.properties)) {
        for (const field of ['support', 'counter']) {
          assert.equal(
            group.items.properties[field].items.$ref,
            section === 'relationships' ? '#/definitions/relationshipId' : '#/definitions/answerId',
          )
        }
      }
      const make = (i) => ({
        title: 'Finding ' + i,
        reading: i === 1 ? ['Thesis', 'Freedom', 'Human nature', 'Purpose', 'Limit'] : 'Original ' + i,
        support:
          i === 1
            ? [
                ...new Set([
                  primary.id,
                  other.id,
                  ...packet.essayEvidence.map((g) => g.ids[0]),
                  ...packet.moralEvidence.slice(0, 8).map((x) => x.id),
                ]),
              ]
            : [primary.id, other.id],
        counter: [],
        question:
          i === 1 || i === 3
            ? { text: 'Which condition matters for case ' + i + '?', why: 'Test scope' }
            : null,
      })
      const profile = packet.candidates.profiles[0]
      answer = {
        philosophy: [make(1)],
        principles: [make(2), make(3)],
        tensions: [make(4)],
        convention: [make(5)],
        relationships: [{ ...make(6), support: profile.citations }],
      }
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
  assert.equal(state.history[0].questions[0].text, 'Which condition matters for case 1?')
  assert.equal(state.history[0].questions[0].findingId, 'philosophy-1')
  assert.equal((await call('POST', first)).status, 409)
  const second = {
    ...first,
    generation: state.history[0].generation,
    revision: 1,
    replies: { q1: 'Context one', q2: 'Context two' },
  }
  bad = true
  assert.equal((await call('POST', second)).status, 502)
  bad = false
  assert.equal(state.revision, 1)
  assert.equal((await call('POST', second)).status, 200)
  assert.deepEqual(state.history[0].replies, {})
  assert.deepEqual(state.history[1].replies, second.replies)
  assert.equal((await call('POST', { ...second, revision: 2 })).status, 200)
  assert.equal(calls, 6)
  const [original, updated] = state.history
  assert.equal(original.findings[0].title, 'Finding 1')
  assert.equal(original.findings.length, 6)
  assert.equal(original.findings[0].reading, 'Thesis\n\nFreedom\n\nHuman nature\n\nPurpose\n\nLimit')
  assert.equal(updated.findings[0].reading, 'Context one\n\nFreedom\n\nHuman nature\n\nPurpose\n\nLimit')
  for (const report of [original, updated]) {
    assert.equal(report.findings[0].passages, undefined)
  }
  assert.equal(updated.findings[2].reading, 'Context two')
  assert.equal(new Set(original.findings.map((f) => f.id)).size, 6)
  assert.deepEqual(updated.questions, original.questions)
  assert.deepEqual(
    updated.changedIds,
    original.questions.map((q) => q.findingId),
  )
  for (const f of original.findings)
    if (!updated.changedIds.includes(f.id))
      assert.deepEqual(
        updated.findings.find((x) => x.id === f.id),
        f,
      )
  assert.equal(
    (await call('POST', { ...second, revision: 2, replies: { q1: 'Edited', q2: 'Context two' } })).status,
    200,
  )
  assert.equal(calls, 7)
  assert.deepEqual(state.history[2].changedIds, [original.questions[0].findingId])
  assert.deepEqual(state.history[2].findings[2], updated.findings[2])
  assert.equal((await call('POST', { ...first, generation: second.generation, revision: 3 })).status, 200)
  assert.equal(calls, 7)
  assert.deepEqual(state.history[3].findings, original.findings)
  assert.deepEqual(state.history[3].sources, original.sources)
  assert.equal((await call('POST', { ...second, revision: 4, replies: { q1: 'Revised' } })).status, 200)
  assert.equal((await call('GET')).headers.get('cache-control'), 'private, no-store')
  assert.equal((await call('DELETE')).status, 200)
  assert.deepEqual(state.history, [])
  assert.equal((await call('POST', first)).status, 200)
  assert.equal((await call('POST', second)).status, 409)
  state.history[0].rubric = 'legacy'
  const old = state.history[0]
  assert.equal((await call('GET')).status, 200)
  assert.equal((await call('POST', { ...first, generation: old.generation, revision: 1 })).status, 200)
  assert.equal(state.history[0], old)
  assert.notEqual(old.generation, state.history[1].generation)
  assert.equal(
    (await call('POST', { ...second, generation: state.history[1].generation, revision: 2 })).status,
    200,
  )
  assert.equal(JSON.stringify(result), initial)
})

test('a wide-ranging essay still needs direct ethical evidence where available', async () => {
  const { accept, prepare } = await import('../../../lib/d8/deep-dive.ts')
  const packet = prepare(result, undefined, {})
  const essay = {
    title: 'Test',
    reading: ['Claim', 'Limits', 'Application', 'Purpose', 'Boundary'],
    question: null,
    support: [],
    counter: [],
  }
  const raw = { philosophy: [essay], principles: [], tensions: [], convention: [], relationships: [] }
  const other = [
    ...new Map(
      packet.sources
        .filter((s) => s.kind === 'answer' && !packet.moralEvidence.some((m) => m.id === s.id))
        .map((s) => [s.topic, s.id]),
    ).values(),
  ]
  const moral = [...new Map(packet.moralEvidence.map((m) => [m.topic, m.id])).values()]
  const run = () => accept(raw, packet, undefined, {}, 'fixture')
  essay.support = other.slice(0, 5)
  assert.throws(run, /Missing moral evidence/)
  essay.support = moral.slice(0, 2)
  assert.throws(run, /Narrow synthesis/)
  essay.support.push(...other.slice(0, 2))
  const valid = essay.support.slice()
  for (const id of [
    valid[0],
    'answer:missing',
    packet.sources.find((s) => s.kind === 'coverage')?.id ?? 'coverage:missing',
  ]) {
    essay.counter = [id]
    assert.throws(run, /Invalid citations/)
  }
  essay.counter = []
  assert.equal(run().findings[0].reading.split('\n\n').length, 5)
  essay.reading.push('Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth')
  assert.equal(run().findings[0].reading.split('\n\n').length, 10)
  essay.reading.push('Eleventh')
  assert.throws(run)
  essay.reading.splice(4)
  essay.reading[0] = 'One\n\nthought'
  assert.equal(run().findings[0].reading.split('\n\n')[0], 'One thought')
  const last = essay.reading.pop()
  assert.throws(run)
  essay.reading.push(last)
  raw.philosophy.push(essay)
  assert.throws(run)
  raw.philosophy.pop()
  const thin = {
    ...packet,
    moralEvidence: [],
    essayEvidence: [],
    sources: packet.sources.filter((s) => other.slice(0, 2).includes(s.id)),
  }
  essay.support = other.slice(0, 2)
  assert.equal(accept(raw, thin, undefined, {}, 'fixture').findings.length, 1)
})

for (const version of [7, 8, 9, 10]) {
  test(`the live v${version} fictional sample cites every available essay theme`, async () => {
    const { evidence } = await import('../../../lib/d8/deep-dive.ts')
    const { essayEvidence } = evidence(result)
    const path = new URL(`../../../../docs/analytics/deep-dive-v${version}-sample.json`, import.meta.url)
    const fixture = JSON.parse(readFileSync(path))
    assert.equal(fixture.rubric, `deep-dive-${version}`)
    const essay = fixture.history[0].findings.find((f) => f.section === 'philosophy')
    const refs = new Set([...essay.support, ...essay.counter])
    assert.equal(essayEvidence.length, 7)
    for (const { theme, ids } of essayEvidence)
      assert.ok(
        ids.some((id) => refs.has(id)),
        theme,
      )
    if (version >= 9) {
      const words = essay.title.trim().split(/\s+/).length
      assert.ok(words >= 3 && words <= 7)
    }
  })
}

test('focus must come from the packet and survive writing; one invalid topic pair can be repaired once', async (t) => {
  const { prepare, generate, accept } = await import('../../../lib/d8/deep-dive.ts')
  const packet = prepare(result, undefined, {})
  const answers = packet.sources.filter((s) => s.kind === 'answer')
  const a = answers.find((x) => answers.some((y) => x.id !== y.id && x.topic === y.topic))
  const b = answers.find((x) => x.topic === a.topic && x.id !== a.id)
  const c = answers.find((x) => x.topic !== a.topic)
  const invalid = 'answer:unavailable'
  const seen = []
  let mode = 'bad-plan'
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const req = JSON.parse(options.body)
    const name = req.text.format.name
    seen.push(name)
    const simple = {
      title: 'One',
      reading: 'Finding text',
      support: [a.id, b.id],
      counter: [],
      question: null,
    }
    let data
    if (name === 'essay_focus')
      data = {
        anchors: [a.id, mode === 'bad-plan' ? invalid : c.id],
        thesis: 'Aim',
        distinction: 'Distinct',
        limit: 'Limit',
      }
    else if (name === 'deep_dive')
      data = {
        philosophy: [
          {
            ...simple,
            reading: ['One', 'Two', 'Three', 'Four'],
            support: answers.map((s) => s.id).filter((id) => mode !== 'missing' || id !== c.id),
          },
        ],
        principles: [simple],
        tensions: [],
        convention: [],
        relationships: [],
      }
    else {
      assert.equal(name, 'cross_topic_finding')
      assert.equal(JSON.parse(req.input).section, 'principles')
      data = { ...simple, support: [a.id, mode === 'failed-repair' ? b.id : c.id] }
    }
    return Response.json({
      object: 'response',
      status: 'completed',
      output: [
        {
          type: 'message',
          role: 'assistant',
          content: [{ type: 'output_text', text: JSON.stringify(data), annotations: [] }],
        },
      ],
    })
  })
  const run = async () => accept(await generate(packet, 'fixture'), packet, undefined, {}, 'fixture')
  await assert.rejects(run)
  assert.deepEqual(seen.splice(0), ['essay_focus'])
  mode = 'missing'
  await assert.rejects(run, /Missing essay anchor/)
  assert.deepEqual(seen.splice(0), ['essay_focus', 'deep_dive'])
  mode = 'failed-repair'
  await assert.rejects(run, /Missing independent topics/)
  assert.deepEqual(seen.splice(0), ['essay_focus', 'deep_dive', 'cross_topic_finding'])
  mode = 'success'
  const report = await run()
  assert.equal(report.findings[0].reading, 'One\n\nTwo\n\nThree\n\nFour')
  assert.deepEqual(report.findings[1].support, [a.id, c.id])
  assert.equal(report.focus, undefined)
})

test('v11 example exposes only resolvable evidence and stable question targets', () => {
  const fixture = JSON.parse(
    readFileSync(new URL('../../../../docs/analytics/deep-dive-v11-sample.json', import.meta.url)),
  )
  const report = fixture.history[0]
  assert.equal(report.rubric, 'deep-dive-11')
  assert.equal(report.focus, undefined)
  const sources = new Map(report.sources.map((s) => [s.id, s]))
  for (const f of report.findings) {
    const refs = [...f.support, ...f.counter]
    assert.equal(new Set(refs).size, refs.length)
    assert.ok(refs.every((id) => sources.has(id)))
    if (['principles', 'convention'].includes(f.section))
      assert.ok(new Set(f.support.map((id) => sources.get(id).topic)).size >= 2)
  }
  for (const q of report.questions) {
    const finding = report.findings.find((f) => f.id === q.findingId)
    assert.deepEqual(q.refs, [...finding.support, ...finding.counter])
  }
})

test('Cases-3 uses its own visible bands for private evidence', async () => {
  const { prepare } = await import('../../../lib/d8/deep-dive.ts')
  const { readingsFor } = await import('../../d8/readings.ts')
  const sample = JSON.parse(readFileSync(new URL('../../sample/example-cases-3.json', import.meta.url)))
  const packet = prepare({ ...sample, edition: 'cases-3' }, undefined, {})
  assert.equal(packet.edition, 'cases-3')
  const current = readingsFor('cases-3')
  const oldSlots = new Set(Object.values(readingsFor().bands).map(b => b.slot))
  const added = new Set(current.ids.map(id => current.bands[id].slot).filter(slot => !oldSlots.has(slot)))
  assert.ok(packet.sources.some(s => s.kind === 'answer' && added.has(s.id.slice(7))))
  for (const source of packet.sources.filter(s => s.id.startsWith('answer:NEW/'))) {
    const [id] = current.slots[source.id.slice(7)]
    assert.equal(source.topic, current.bands[id].g)
  }
})
