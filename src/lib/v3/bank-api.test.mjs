import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { launch } from './bank.ts'
// The bank editor is gone. Published versions stay readable for the surveys and reports that use them, and a draft left in the
// table stays hidden.
const revised = structuredClone(launch)
revised.items[0].question = 'Revised prompt.'
const records = [
  { edition: 3, name: 'Left unfinished', token: randomUUID(), content: launch, published_at: null },
  { edition: 2, name: 'Updated', token: randomUUID(), content: revised, published_at: '2026-12-30' },
  { edition: 1, name: 'Original', token: randomUUID(), content: {}, published_at: '2026-12-28' },
]
mock.module(new URL('../supabase-admin.ts', import.meta.url), {
  namedExports: {
    supabaseAdmin: {
      from(name) {
        assert.equal(name, 'survey_editions')
        let found = records.slice()
        const q = {
          select: () => q, order: () => q,
          limit: n => { found = found.slice(0, n); return q },
          not: (key, op, value) => { found = found.filter(r => r[key] !== value); return q },
          eq: (key, value) => { found = found.filter(r => r[key] === value); return q },
          maybeSingle: async () => ({ data: found[0] ?? null, error: null }),
        }
        return q
      },
    },
  },
})
const survey = await import('../../app/api/survey/bank/route.ts')
const read = (v = '') => survey.GET(new Request('https://polyaxis.org/api/survey/bank' + v))

test('published versions of the earlier survey are still served, and an unpublished one never is', async () => {
  const newest = await (await read()).json()
  assert.deepEqual([newest.edition, newest.items[0].question], [2, 'Revised prompt.'])
  assert.equal((await (await read('?edition=1')).json()).items[0].question, launch.items[0].question)
  assert.equal((await read('?edition=3')).status, 404)
})
