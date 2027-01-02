import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { mock, test } from 'node:test'

const load = async path => { const m = await import(path); return m.default && Object.keys(m).filter(k => k !== 'module.exports').length === 1 ? m.default : m }
// The pages are JSX, which the test runner turns into calls of React.createElement.
globalThis.React = { createElement: (type, props) => ({ type, props }) }
const src = new URL('../../../../', import.meta.url)
let status = 401
const admin = { id: randomUUID(), email: 'owner@polyaxis.test' }
mock.module(new URL('lib/admin-auth.ts', src), { namedExports: { requireAdmin: async () => (status === 200 ? { user: admin } : { response: new Response('{}', { status }) }) } })
// The part of the database client that these routes use, over one table.
const rows = []
let touched = 0
mock.module(new URL('lib/supabase-admin.ts', src), { namedExports: { supabaseAdmin: { from(name) {
  touched++
  assert.equal(name, 'd8_rule_drafts')
  let found = rows.slice(), change = null, added = null, one = false
  const open = r => ['draft', 'approved'].includes(r.status)
  const q = {
    select: () => q, order: () => q, limit: () => q, single: () => { one = true; return q }, maybeSingle: () => { one = true; return q },
    eq: (k, v) => { found = found.filter(r => r[k] === v); return q }, is: (k, v) => q.eq(k, v), in: (k, v) => { found = found.filter(r => v.includes(r[k])); return q },
    insert: row => { added = row; return q }, update: v => { change = v; return q },
    then(done) {
      if (added) {
        if (rows.some(r => open(r) && r.kind === added.kind && r.item === added.item && r.profile === added.profile)) return done({ data: null, error: { code: '23505' } })
        const now = new Date().toISOString()
        rows.push({ id: randomUUID(), token: randomUUID(), created_at: now, updated_at: now, decided_by: null, decided_email: null, decided_at: null, ...structuredClone(added) })
        found = [rows.at(-1)]
      }
      if (change) found.forEach(r => Object.assign(r, structuredClone(change), { token: randomUUID() }))
      done({ data: one ? (found[0] ?? null) : found, error: null })
    },
  }
  return q
} } } })
mock.module('next/navigation', { namedExports: { notFound: () => { throw Error('NOT FOUND') } } })
const views = ['QuestionLibrary', 'ProfileList', 'ProfilePage', 'PairPage', 'QuestionPage', 'DraftList']
for (const name of views) mock.module(new URL('components/admin/matching/' + name + '.tsx', src), { namedExports: { [name]: () => null } })

const drafts = await load('./route.ts'), exported = await load('./export/route.ts'), matching = await load('../matching/route.ts')
const map = await load('../../../../lib/admin/matching-map.ts')
// Drafts are for an edition before its release. The test of a released one is below.
;(await load('../../../../lib/d8/editions.ts')).editions['cases-3'].released = false
const site = 'https://polyaxis.test'
const get = query => matching.GET(new Request(site + '/api/admin/matching?' + query))
const post = (body, origin = site) => drafts.POST(new Request(site + '/api/admin/drafts', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) }))
const slot = 'S5a.a/Common/1'
const question = (change = {}, more = {}) => ({ action: 'save', kind: 'question', item: slot, seen: map.questionValue(slot), value: { ...map.questionValue(slot), ...change }, note: 'Plainer', old_answers: 'keep', ...more })

test('every new route refuses anyone who is not an administrator, before it reads anything', async () => {
  for (status of [401, 403, 500]) {
    for (const query of ['view=profiles', 'view=questions', 'view=profile&id=AUTH.CL', 'view=question&slot=' + slot, 'view=pair&a=AUTH.CL&b=AUTH.ABS', 'view=none'])
      assert.equal((await get(query)).status, status, query)
    assert.equal((await drafts.GET()).status, status)
    assert.equal((await post(question({ prompt: 'Changed?' }))).status, status)
    for (const to of ['approved', 'rejected', 'applied', 'draft']) assert.equal((await post({ action: 'status', id: randomUUID(), token: randomUUID(), status: to })).status, status, to)
    assert.equal((await exported.GET()).status, status)
  }
  assert.equal(touched, 0)
})

test('every new page refuses anyone who is not an administrator', async () => {
  const pages = [
    ['questions/page.tsx', {}], ['profiles/page.tsx', {}], ['drafts/page.tsx', {}], ['profiles/[id]/page.tsx', { id: 'AUTH.CL' }],
    ['profiles/[id]/[other]/page.tsx', { id: 'AUTH.CL', other: 'AUTH.ABS' }], ['questions/bank/[...slot]/page.tsx', { slot: ['S5a.a', 'Common', '1'] }],
  ]
  for (const [path, params] of pages) {
    const { default: Page } = await load(new URL('app/admin/' + path.replaceAll('[', '%5B').replaceAll(']', '%5D'), src).href).then(m => (typeof m === 'function' ? { default: m } : m))
    for (status of [401, 403]) await assert.rejects(async () => Page({ params }), /NOT FOUND/, path)
    status = 200
    assert.ok(await Page({ params }), path)
  }
  // A page added later has to ask as well.
  for (const folder of ['profiles', 'drafts', 'questions'])
    for (const file of readdirSync(new URL('app/admin/' + folder, src), { recursive: true }).filter(f => f.endsWith('page.tsx')))
      assert.match(readFileSync(new URL('app/admin/' + folder + '/' + file.replaceAll('[', '%5B').replaceAll(']', '%5D'), src), 'utf8'), /if \(\(await requireAdmin\(\)\)\.response\) notFound\(\)/, file)
})

test('the map answers administrators, and nothing is cached on the way', async () => {
  status = 200
  const response = await get('view=profile&id=AUTH.CL')
  assert.equal(response.headers.get('cache-control'), 'private, no-store')
  assert.equal((await response.json()).name, 'Classical liberalism')
  for (const query of ['view=profile&id=constructor', 'view=question&slot=nope', 'view=pair&a=AUTH.CL&b=AUTH.CL']) assert.equal((await get(query)).status, 404, query)
  assert.equal((await get('')).status, 400)
})

test('a draft is stored, and the survey files it was written from do not move', async () => {
  const before = JSON.stringify([map.questionView(slot), map.profileView('AUTH.CL')])
  assert.equal((await post(question({ prompt: 'Who may run?' }), 'https://elsewhere.test')).status, 403)
  for (const [body, says] of [
    [question(), /changes nothing/], [question({ prompt: ' ' }), /empty/], [question({ prompt: 'x' }, { note: '' }), /note/], [question({ prompt: 'x' }, { old_answers: undefined }), /earlier answers/],
    [question({ answers: map.questionValue(slot).answers.slice(0, 1) }), /two answers/], [question({ second: { setup: 'a', prompt: 'b' } }), /parts/],
    [{ ...question({ prompt: 'x' }), item: 'EC-01/Common/1', value: map.questionValue('EC-01/Common/1'), seen: map.questionValue('EC-01/Common/1') }, /cannot be edited here/],
  ]) {
    const response = await post(body)
    assert.ok([400, 422].includes(response.status), response.status + ' ' + says)
    assert.match((await response.json()).error, says)
  }
  assert.equal((await post({ ...question({ prompt: 'x' }), seen: {} })).status, 409)
  const made = await post(question({ prompt: 'Who may run?' }))
  assert.equal(made.status, 201)
  const { draft } = await made.json()
  assert.deepEqual([draft.author, draft.status, draft.note, draft.changes.map(c => [c.field, c.after])], [admin.email, 'draft', 'Plainer', [['Question', ['Who may run?']]]])
  assert.equal((await post(question({ prompt: 'Again' }))).status, 409, 'one open draft for each question')
  assert.deepEqual(rows[0].base, map.questionValue(slot))
  assert.equal(JSON.stringify([map.questionView(slot), map.profileView('AUTH.CL')]), before)
})

test('only an administrator can approve, reject, mark applied or export a draft that exists', async () => {
  const held = structuredClone(rows)
  for (status of [401, 403]) {
    for (const to of ['approved', 'rejected', 'applied']) assert.equal((await post({ action: 'status', id: rows[0].id, token: rows[0].token, status: to })).status, status, to)
    assert.equal((await exported.GET()).status, status)
  }
  status = 200
  assert.deepEqual(rows, held)
})

test('only approved drafts are exported, and an edit takes the approval back', async () => {
  const body = async response => [response.status, await response.json()]
  const move = (d, to) => post({ action: 'status', id: d.id, token: d.token, status: to }).then(body)
  const list = async () => (await (await drafts.GET()).json()).drafts
  let [first] = await list()
  assert.equal((await move(first, 'applied'))[0], 422)
  assert.deepEqual((await (await exported.GET()).json()).drafts, [])
  const [code, { draft }] = await move(first, 'approved')
  assert.deepEqual([code, draft.status, draft.decidedBy], [200, 'approved', admin.email])
  assert.equal((await move(first, 'rejected'))[0], 409, 'a stale window')
  const file = await (await exported.GET()).json()
  assert.equal(file.format, 'polyaxis-drafts/1')
  assert.deepEqual(file.drafts.map(d => [d.item, d.status, d.edition]), [[slot, 'approved', 'cases-3']])
  const [refused, why] = await move(draft, 'applied')
  assert.equal(refused, 422)
  assert.match(why.error, /does not have the change yet/)
  const [, edited] = await body(await post(question({ prompt: 'Who can run?' }, { token: draft.token })))
  assert.deepEqual([edited.draft.status, edited.draft.decidedBy], ['draft', null])
  rows[0].value = structuredClone(map.questionValue(slot))
  rows[0].status = 'approved'
  assert.equal((await move((await list())[0], 'applied'))[0], 200, 'once the files hold the text')
  assert.equal((await move((await list())[0], 'draft'))[0], 422)
})

test('belief drafts are checked against the survey, and name everyone they change', async () => {
  const value = map.beliefValue('AUTH.ABS', 'ABS.1'), base = { action: 'save', kind: 'belief', profile: 'AUTH.ABS', item: 'ABS.1', seen: value, note: 'Why' }
  const say = async change => { const r = await post({ ...base, value: { ...value, ...change } }); return [r.status, (await r.json()).error ?? ''] }
  for (const [change, says] of [[{ support: ['S5b.b/Common/1 = emperor'] }, /no answer emperor/], [{ support: [] }, /line/], [{ oppose: ['NOPE = a'] }, /does not ask/], [{ role: 'boss' }, /./], [{ shared: 'open-trade' }, /another shared/], [{ shared: null }, /separate copy/], [{ support: ['NEW/guaranteed-services = ~food'] }, /empty box/]]) {
    const [code, error] = await say(change)
    assert.ok([400, 422].includes(code), JSON.stringify(change))
    assert.match(error, says)
  }
  const { draft } = await (await post({ ...base, value: { ...value, claim: 'A monarch should lead.' } })).json()
  assert.ok(value.shared && draft.alsoChanges.length, 'a shared belief')
  const stance = map.profileView('STANCE.PACIFISM'), b = stance.beliefs[0]
  assert.deepEqual([stance.editable, stance.readOnly], [false, true])
  const refused = await post({ ...base, profile: stance.id, item: b.id, seen: b.value, value: { ...b.value, claim: 'Something else.' } })
  assert.equal(refused.status, 422)
  assert.match((await refused.json()).error, /read-only/)
  // Every belief and question can be opened and saved unchanged without looking like an edit.
  const { checkDraft } = await load('../../../../lib/admin/drafts.ts')
  for (const p of map.profileList().profiles.filter(p => !map.readOnly(p.id))) for (const b of map.profileView(p.id).beliefs)
    assert.throws(() => checkDraft({ kind: 'belief', profile: p.id, item: b.id, value: b.value }), /changes nothing/, b.id)
})

test('a released edition takes no drafts', async () => {
  const { editions } = await load('../../../../lib/d8/editions.ts')
  const was = editions['cases-3'].released
  editions['cases-3'].released = true
  try {
    const response = await post(question({ prompt: 'Who may run?' }))
    assert.equal(response.status, 422)
    assert.match((await response.json()).error, /frozen/)
  } finally { editions['cases-3'].released = was }
})

test('the drafts table is closed to everyone but the server', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20270102000100_d8_rule_drafts.sql', src), 'utf8')
  assert.match(sql, /alter table public\.d8_rule_drafts enable row level security/)
  assert.match(sql, /revoke all on public\.d8_rule_drafts from public, anon, authenticated, service_role/)
  assert.deepEqual(sql.match(/^grant .*$/gm), ['grant select, insert, update on public.d8_rule_drafts to service_role;'])
  assert.doesNotMatch(sql, /create policy|security definer/i)
})
