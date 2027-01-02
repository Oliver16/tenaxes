import { beforeEach, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import * as registry from './editions.ts'

const { newest } = registry.newest ? registry : registry.default
const state = {}
const answers = { 'test/1': ['first','second'], 'test/2': 'unsure', 'test/3': 'skip' }
const scores = { 'AUTH.TEST': { grade: 'qualified' } }
const account = 'd82b0900-c380-475c-b308-f5710fa90882'
const other = 'c508a312-af9f-47f2-b264-076a52d5ed61'
const jar = new Map()
beforeEach(() => {
  jar.clear()
  Object.assign(state, { user: null, revision: 0, authFailure: false, queries: 0, d8_results: [], d8_progress: [] })
})

// Exercise the real PostgREST client with an isolated HTTP double.
async function request(url, options) {
  state.queries++
  const { pathname, searchParams } = new URL(url)
  const rows = state[pathname.split('/').pop()]
  const body = options.body ? JSON.parse(options.body) : {}
  const match = (row, key, expression) => 'eq.' + row[key] === expression
  const record = rows.find(row => [...searchParams].every(([key, expression]) => {
    if (key === 'select'||key==='order') return true
    if (expression.startsWith('in.(')) return expression.slice(4,-1).split(',').includes(row[key])
    if (key === 'answers->>__order') return expression === 'eq.' + row.answers.__order
    if (key === 'answers->>__wording') return expression === 'is.null'
      ? !row.answers.__wording : expression === 'eq.' + row.answers.__wording
    if (key !== 'or') return match(row, key, expression)
    return expression.slice(1,-1).split(',').some(filter => {
      const [column, ...terms] = filter.split('.')
      return match(row, column, terms.join('.'))
    })
  }))
  switch (options.method) {
    case 'POST':
      if (body.session_id) {
        rows.push(body)
        return new Response(null, {status:201})
      }
      if (rows.some(row => row.version === body.version &&
        (body.user_id ? row.user_id === body.user_id : row.guest_hash === body.guest_hash))) {
        return Response.json({code:'23505'},{status:409})
      }
      body.revision = ++state.revision
      rows.push(body)
      return Response.json([body])
    case 'GET':
      return Response.json(record ? [record] : [])
    case 'PATCH':
    case 'DELETE':
      if (!record) return Response.json([])
      if (options.method === 'PATCH' && body.user_id && !record.session_id &&
          rows.some(r=>r.user_id===body.user_id && r.version===record.version))return Response.json({code:'23505'},{status:409})
      if (options.method === 'PATCH') Object.assign(record, body, { revision: ++state.revision })
      else rows.splice(rows.indexOf(record), 1)
      return Response.json([record])
    default:
      throw new Error('Unexpected request')
  }
}
const db = createClient('https://fixture.invalid', 'test-key', {
  auth: {persistSession:false, autoRefreshToken:false}, global: {fetch:request}
})
mock.module(new URL('../supabase-admin.ts',import.meta.url),{namedExports:{supabaseAdmin:db}})
mock.module(new URL('../supabase-server.ts',import.meta.url),{namedExports:{
  createClient: async () => ({auth:{getUser:async()=>({
    data:{user: state.user ? {id:state.user} : null},
    error:state.authFailure ? {name:'AuthRetryableFetchError'} : state.user ? null : {name:'AuthSessionMissingError'}
  })}})
}})
mock.module('next/headers',{namedExports:{cookies:()=>({
  get: key => jar.get(key),
  getAll: () => [...jar.entries()].map(([name,c])=>({name,...c})),
  set: (key,value,opts) => jar.set(key,{value,...opts})
})}})
const storage = await import('./storage.ts')
const { saveResult, fetchResult, saveProgress, fetchProgress, clearProgress, hasPotentialDraft, claimStorage } =
  [storage,storage.default,storage['module.exports']].find(module=>module?.saveResult)

test('survey entry checks for guest proof or a whole or chunked account session', async () => {
  assert.equal(await hasPotentialDraft(), false)
  jar.set('sb-test-auth-token-code-verifier', { value: 'pkce' })
  assert.equal(await hasPotentialDraft(), false)
  for (const name of [claimStorage.draftCookie, 'sb-test-auth-token', 'sb-test-auth-token.1']) {
    jar.set(name, { value: 'credential' })
    assert.equal(await hasPotentialDraft(), true, name)
    jar.delete(name)
    assert.equal(await hasPotentialDraft(), false, name)
  }
  assert.equal(state.queries, 0)
})

test('the progress endpoint uses current cookies even after an empty survey page was rendered', async () => {
  const routeMod = await import('../../app/api/d8/progress/route.ts')
  const { GET } = routeMod.default ?? routeMod
  const currentMode = process.env.D8_MODE
  process.env.D8_MODE = 'live'
  try {
    state.authFailure = true
    const fresh = await GET(new Request('https://polyaxis.org/api/d8/progress',{headers:{'x-d8-owner':'guest'}}))
    assert.equal(fresh.status, 200)
    assert.equal(fresh.headers.get('cache-control'), 'private, no-store')
    const body = await fresh.json()
    assert.ok(Number.isInteger(body.orderIndex) && body.orderIndex >= 0 && body.orderIndex < 128)
    assert.deepEqual(body, { version: '08.9', answers: {}, revision: 0, edition: newest, orderIndex:body.orderIndex })
    assert.equal(state.queries, 0)

    state.authFailure = false
    const draft = await saveProgress(answers, 0)
    const returning = await GET(new Request('https://polyaxis.org/api/d8/progress',{headers:{'x-d8-owner':'guest'}}))
    assert.equal(returning.status, 200)
    assert.equal(returning.headers.get('cache-control'), 'private, no-store')
    assert.deepEqual(await returning.json(), { version: draft.version, answers, revision: draft.revision })
  } finally {
    if (currentMode === undefined) delete process.env.D8_MODE
    else process.env.D8_MODE = currentMode
  }
})

test('guest reads cannot mint access, and UUID or another cookie alone cannot open private answers',async()=>{
  assert.equal(await fetchResult(account),null)
  assert.equal(await fetchProgress(),null)
  assert.equal(jar.size,0)
  assert.equal(state.queries,0)
  const first = await saveResult(answers,scores)
  const second = await saveResult(answers,scores)
  const [key,proof] = [...jar.entries()].find(([name])=>name.endsWith(first))
  assert.equal(proof.httpOnly,true)
  assert.equal(proof.sameSite,'lax')
  assert(!JSON.stringify(state.d8_results).includes(proof.value))
  assert.deepEqual((await fetchResult(first)).scores,scores)
  jar.delete(key)
  assert.equal(await fetchResult(first),null)
  jar.set(key,[...jar.values()][0])
  assert.equal(await fetchResult(first),null)
  state.user=account
  assert.equal(await fetchResult(first),null)
  assert.deepEqual((await fetchResult(second)).answers,answers)
})

test('account results are private and version pinned, auth failures do not fall back to guest writes',async()=>{
  state.user=account
  const id=await saveResult(answers,scores)
  assert.equal(jar.size,0)
  assert.equal((await fetchResult(id)).version,'08.9')
  state.user=other
  assert.equal(await fetchResult(id),null)
  state.user=null
  assert.equal(await fetchResult(id),null)
  state.user=account
  state.d8_results[0].version='future'
  assert.equal(await fetchResult(id),null)
  state.authFailure=true
  await assert.rejects(saveResult(answers,scores))
  await assert.rejects(saveProgress(answers,0))
  assert.equal(state.d8_results.length,1)
  assert.equal(jar.size,0)
})

test('draft ownership, stale updates, clear and recreate, and account isolation',async()=>{
  const first=await saveProgress(answers,0)
  assert.equal(await saveProgress({},0),null)
  assert.deepEqual((await fetchProgress()).answers,answers)
  const current=await saveProgress({},first.revision)
  assert.equal(await saveProgress(answers,first.revision),null)
  assert.equal(await clearProgress(first.revision),false)
  state.user=account
  assert.equal(await fetchProgress(),null)
  const signed=await saveProgress(answers,0)
  assert.equal(await clearProgress(current.revision),false)
  state.user=other
  assert.equal(await saveProgress({},signed.revision),null)
  state.user=null
  assert.equal(await clearProgress(current.revision),true)
  assert.equal(await fetchProgress(),null)
  const newer=await saveProgress(answers,0)
  assert.notEqual(newer.revision,current.revision)
  assert.equal(await saveProgress({},current.revision),null)
  jar.clear()
  assert.equal(await clearProgress(newer.revision),false)
  assert.equal(await fetchProgress(),null)
})

test('migration isolates D8 from historical scores and grants no direct client access',()=>{
  const sql=readFileSync(new URL('../../../supabase/migrations/20261231000100_d8_private_storage.sql',import.meta.url),'utf8')
  for(const table of ['d8_results','d8_progress']) {
    assert(sql.includes('alter table public.'+table+' enable row level security'))
  }
  assert.match(sql,/revoke all on public.d8_results, public.d8_progress from public, anon, authenticated, service_role/)
  assert.doesNotMatch(sql,/grant .* to (public|anon|authenticated)|survey_results|survey_responses/i)
  assert.match(sql,/new.revision := nextval/)
})
const mod=await import('./account.ts')
const history=mod.default??mod
test('explicit transfer needs both a verified user and the right browser, then retires guest access',async()=>{
 const id=await saveResult(answers,scores)
 const draft=await saveProgress(answers,0)
 assert.equal((await history.listRecords()).records[0].id,id)
 assert.equal(await history.attachGuestResult(id),false)
 state.user=account
 const before=new Map(jar)
 jar.clear()
 assert.equal(await history.attachGuestResult(id),false)
 assert.equal(await history.attachGuestDraft(draft.revision),false)
 before.forEach((v,k)=>jar.set(k,v))
 assert.equal(await history.attachGuestResult(id,'different-account'),false)
 assert.equal(await history.attachGuestDraft(draft.revision,'different-account'),false)
 assert.equal(await history.attachGuestResult(id,account),true)
 assert.equal(await history.attachGuestDraft(draft.revision),true)
 assert.equal((await history.listRecords()).records[0].guest,false)
 assert.deepEqual((await fetchProgress()).answers,answers)
 state.user=null
 before.forEach((v,k)=>jar.set(k,v))
 assert.equal(await fetchResult(id),null)
 assert.equal(await fetchProgress(),null)
 state.user=other
 assert.equal(await storage.deleteResult(id),false)
 state.user=account
 assert.equal(await storage.deleteResult(id),true)
 assert.equal(await fetchResult(id),null)
})
test('draft transfer never overwrites an account draft or loses a stale revision',async()=>{
 const guest=await saveProgress(answers,0)
 state.user=account
 assert.equal(await history.attachGuestDraft(guest.revision+1),false)
 const original=await saveProgress({},0)
 assert.equal(await history.attachGuestDraft(guest.revision),false)
 assert.equal((await fetchProgress()).revision,original.revision)
 state.user=null
 assert.equal((await fetchProgress()).revision,guest.revision)
})

test('history discards exactly the requested draft at its current revision', async () => {
  const guest = await saveProgress(answers, 0)
  state.user = account
  const accountDraft = await saveProgress({}, 0)
  const accountResult = await saveResult(answers, scores)
  const savedCookies = new Map(jar)

  assert.equal(await history.discardDraft('account', guest.revision), false)
  assert.equal(await history.discardDraft('guest', accountDraft.revision), false)
  assert.equal(await history.discardDraft('guest', guest.revision + 1), false)

  state.user = other
  assert.equal(await history.discardDraft('account', accountDraft.revision), false)
  state.user = account
  jar.clear()
  assert.equal(await history.discardDraft('guest', guest.revision), false)
  savedCookies.forEach((value, key) => jar.set(key, value))

  assert.equal(await history.discardDraft('guest', guest.revision), true)
  assert.equal((await history.listRecords()).guestDraft, null)
  assert.equal((await fetchProgress()).revision, accountDraft.revision)

  const updated = await saveProgress(answers, accountDraft.revision)
  assert.equal(await history.discardDraft('account', accountDraft.revision), false)
  assert.equal(await history.discardDraft('account', updated.revision), true)
  assert.equal(await fetchProgress(), null)
  assert.equal((await history.listRecords()).records[0].id, accountResult)
})

test('history discard endpoint validates intent, scope and revision before deleting', async () => {
  const routeMod = await import('../../app/api/d8/account/route.ts')
  const { DELETE } = routeMod.default ?? routeMod
  const currentMode = process.env.D8_MODE
  process.env.D8_MODE = 'live'
  try {
    const draft = await saveProgress(answers, 0)
    const url = 'https://fixture.invalid/api/d8/account'
    const remove = (body, origin = new URL(url).origin) => DELETE(new Request(url, {
      method: 'DELETE',
      headers: { 'content-type': 'application/json', 'x-d8-action': 'delete', origin },
      body: JSON.stringify(body),
    }))
    assert.equal((await remove({ type: 'draft', scope: 'guest', revision: draft.revision }, 'https://other.invalid')).status, 403)
    assert.equal((await remove({ type: 'draft', revision: draft.revision })).status, 400)
    assert.equal((await remove({ type: 'draft', scope: 'guest', revision: 0 })).status, 400)
    assert.equal((await remove({ type: 'draft', scope: 'account', revision: draft.revision })).status, 409)
    assert.equal((await fetchProgress()).revision, draft.revision)
    assert.equal((await remove({ type: 'draft', scope: 'guest', revision: draft.revision })).status, 200)
    assert.equal(await fetchProgress(), null)
  } finally {
    if (currentMode === undefined) delete process.env.D8_MODE
    else process.env.D8_MODE = currentMode
  }
})

test('queued survey requests stay with the original owner after sign in or sign out', async () => {
  const {sameDraftOwner} = [storage,storage.default,storage['module.exports']].find(module=>module?.sameDraftOwner)
  const check = owner => sameDraftOwner(new Request('https://polyaxis.org/api/d8/progress',{headers:{'x-d8-owner':owner}}))
  assert.equal(await check('guest'),true)
  assert.equal(await check(account),false)
  state.user=account
  jar.set('sb-fixture-auth-token.0',{value:'fixture'})
  assert.equal(await check('guest'),false)
  assert.equal(await check(other),false)
  assert.equal(await check(account),true)
})

test('wording edition stays private, persists on restore and cannot be silently switched',async()=>{
  const first=await saveProgress(answers,0,'cases-1')
  assert.equal(first.edition,'cases-1')
  assert.deepEqual((await fetchProgress()).answers,answers)
  assert.equal(await saveProgress(answers,first.revision),null)
  const changed=await saveProgress(answers,first.revision,'cases-1')
  assert.ok(changed.revision>first.revision)
  const id=await saveResult(answers,scores,0,'cases-1')
  const result=await fetchResult(id)
  assert.equal(result.edition,'cases-1')
  assert.deepEqual(result.answers,answers)
  assert.deepEqual(result.scores,scores)
  assert.ok(await clearProgress(changed.revision))
  const legacy=await saveProgress(answers,0)
  assert.equal(await saveProgress(answers,legacy.revision,'cases-1'),null)
})
test('module drafts pin the edition and order through saves and account transfer', async () => {
  const meta = {orderIndex: 0, interactions:{'test/1':'same-answer'}}
  const first = await saveProgress(answers,0,'cases-2',meta)
  assert.deepEqual(first.answers,answers)
  assert.equal(await saveProgress(answers,first.revision,'cases-2',{orderIndex:1}),null)
  assert.equal(await saveProgress(answers,first.revision,'cases-1'),null)
  const next = await saveProgress(answers,first.revision,'cases-2',meta)
  state.user=account
  assert.equal(await history.attachGuestDraft(next.revision,account),true)
  const restored=await fetchProgress()
  assert.deepEqual(restored.interactions,meta.interactions)
  assert.equal(restored.orderIndex,0)
  const copy=await fetchResult(await saveResult(answers,scores,0,'cases-2',meta))
  assert.deepEqual(copy.answers,answers)
  assert.deepEqual(copy.interactions,meta.interactions)
  assert.equal(copy.orderIndex,0)
  await assert.rejects(saveProgress(answers,0,'cases-2',{orderIndex:128}))
})

test('closed follow-ups stay with a draft through account transfer and never enter a result', async () => {
  const closed = { 'test/9': { value: 'a', gates: { 'test/2': 'yes' } } }
  const first = await saveProgress(answers,0,'cases-2',{orderIndex:0,closed})
  assert.deepEqual(first.answers,answers)
  assert.deepEqual(first.closed,closed)
  state.user = account
  assert.equal(await history.attachGuestDraft(first.revision,account),true)
  assert.deepEqual((await fetchProgress()).closed,closed)
  const id = await saveResult(answers,scores,0,'cases-2',{orderIndex:0,closed})
  assert.doesNotMatch(JSON.stringify(state.d8_results),/__closed|test\/9/)
  assert.equal((await fetchResult(id)).closed,undefined)
  assert.equal((await saveProgress(answers,(await fetchProgress()).revision,'cases-2',{orderIndex:0,closed:{}})).closed,undefined)
})
