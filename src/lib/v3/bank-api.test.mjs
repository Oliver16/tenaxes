import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { launch } from './bank.ts'
let admin = false
const records = [
  { edition: 1, name: 'Original', token: randomUUID(), content: {}, published_at: '2026-12-28' },
]
mock.module(new URL('../admin-auth.ts', import.meta.url), {
  namedExports: {
    requireAdmin: async () =>
      admin ? { user: { id: randomUUID() } } : { response: new Response('', { status: 403 }) },
  },
})
mock.module(new URL('../supabase-admin.ts', import.meta.url), {
  namedExports: {
    supabaseAdmin: {
      from(name) {
        assert.equal(name, 'survey_editions')
        let found = records.slice(),
          updates = null,
          single = false
        return {
          select() {
            return this
          },
          order() {
            found.sort((a, b) => b.edition - a.edition)
            return this
          },
          limit(n) {
            found = found.slice(0, n)
            return this
          },
          maybeSingle() {
            single = true
            return this
          },
          eq(key, value) {
            found = found.filter((r) => r[key] === value)
            return this
          },
          is(key, value) {
            return this.eq(key, value)
          },
          not(key, op, value) {
            found = found.filter((r) => r[key] !== value)
            return this
          },
          async insert(row) {
            records.push({ ...row, published_at: null, token: randomUUID() })
            return { error: null }
          },
          update(v) {
            updates = v
            return this
          },
          then(done) {
            if (updates) found.forEach((r) => Object.assign(r, updates, { token: randomUUID() }))
            done({ data: single ? (found[0] ?? null) : found, error: null })
          },
        }
      },
    },
  },
})
const route = await import('../../app/api/admin/live-bank/route.ts')
const survey = await import('../../app/api/survey/bank/route.ts')
const read = (v = '') => survey.GET(new Request('https://polyaxis.org/api/survey/bank' + v))
const post = (body, origin = 'https://polyaxis.org') =>
  route.POST(
    new Request('https://polyaxis.org/api/admin/live-bank', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
test('draft isolation, admin and origin checks, stale tokens, publish, rollback and immutable history', async () => {
  assert.equal((await route.GET()).status, 403)
  assert.equal((await post({})).status, 403)
  admin = true
  const clone = { action: 'create', source: 1, base: 1 }
  assert.equal((await post(clone, 'https://example.com')).status, 403)
  assert.equal((await read()).status, 200)
  const { draft } = await (await post(clone)).json()
  assert.equal(draft.edition, 2)
  assert.equal((await post(clone)).status, 409)
  assert.equal((await read('?edition=2')).status, 404)
  assert.equal((await post({ action: 'publish', token: draft.token })).status, 422)
  draft.content.items[0].question = 'Revised prompt.'
  const change = { action: 'save', name: 'Updated', token: draft.token, content: draft.content }
  const saved = await (await post(change)).json()
  assert.equal((await post(change)).status, 409)
  assert.equal((await post({ action: 'publish', token: draft.token })).status, 409)
  assert.equal((await (await read()).json()).edition, 1)
  const published = await (await post({ action: 'publish', token: saved.draft.token })).json()
  assert.equal(published.live.edition, 2)
  assert.equal(published.draft, null)
  assert.equal((await (await read()).json()).items[0].question, 'Revised prompt.')
  assert.equal((await (await read('?edition=1')).json()).items[0].question, launch.items[0].question)
  const rollback = await (await post({ ...clone, base: 2 })).json()
  assert.equal(rollback.draft.edition, 3)
  assert.equal(rollback.draft.content.items[0].question, launch.items[0].question)
})
