import {mock,test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {memoryDb} from './memory-db.mjs'
let row,owner=true
const db={
 from(t){if(t==='d8_share_links')return memoryDb({}).from(t);assert.equal(t,'d8_genome_invites');return this},
 upsert(r){row=r;return {}},
 select(){this.match=true;this.remove=false;return this},
 delete(){this.remove=true;return this},
 eq(k,v){this.match=row?.[k]===v;if(this.remove&&this.match)row=null;return this},
 gt(k,v){this.match&&=row[k]>v;return this},
 maybeSingle(){return {data:this.match?row:null}}
}
mock.module(new URL('../../../lib/supabase-admin.ts',import.meta.url),{namedExports:{supabaseAdmin:db}})
mock.module(new URL('../../../lib/d8/storage.ts',import.meta.url),{namedExports:{fetchResult:async()=>owner?{answers:{},scores:{secret:true}}:null}})
const {POST,DELETE,GET}=await import('./sharing/[sessionId]/route.ts')
const {GET:read}=await import('./invites/[token]/route.ts')
const ctx={params:{sessionId:'test'}}
const invite=t=>read(null,{params:{token:t}})
const req=(action,origin='https://polyaxis.org')=>new Request('https://polyaxis.org/api/d8/sharing/test',{headers:{origin,'x-d8-consent':action}})
test('consent, owner isolation, recovery, rotation, expiry and revocation',async t=>{
 process.env.D8_MODE='preview'
 process.env.D8_SHARING='off'
 process.env.D8_INVITE_SECRET='invite-test-secret-with-32-characters'
 let now=Date.parse('2099-01-01T00:00:00Z')
 t.mock.method(Date,'now',()=>now)
 const create=()=>POST(req('create'),ctx)
 const recover=()=>POST(req('recover'),ctx)
 const status=async()=>await (await GET(req(''),ctx)).json()
 assert.equal((await create()).status,404)
 process.env.D8_SHARING='on'
 assert.equal((await POST(req('create','https://example.com'),ctx)).status,403)
 assert.equal((await POST(req(''),ctx)).status,403)
 owner=false
 assert.equal((await create()).status,404)
 owner=true
 const original=await (await create()).json()
 const first=original.token
 assert.equal(row.token_hash,createHash('sha256').update(first).digest('hex'))
 assert(!JSON.stringify(row).includes(first))
 assert.deepEqual(await status(),{expiresAt:original.expiresAt,recoverable:true})
 assert.equal((await POST(req('recover','https://example.com'),ctx)).status,403)
 owner=false
 assert.equal((await recover()).status,404)
 owner=true
 const recovered=await recover()
 assert.match(recovered.headers.get('cache-control'),/private, no-store/)
 assert.deepEqual(await recovered.json(),original)
 row.expires_at=row.expires_at.replace('T',' ').replace('Z','+00:00')
 assert.equal((await (await recover()).json()).token,first)
 const result=await invite(first)
 assert.equal(result.status,200)
 assert.match(result.headers.get('cache-control'),/no-store/)
 assert.deepEqual(Object.keys(await result.json()),['version','positions'])
 const second=(await (await create()).json()).token
 assert.notEqual(first,second)
 assert.equal((await invite(first)).status,404)
 owner=false
 assert.equal((await DELETE(req('revoke'),ctx)).status,404)
 assert.equal((await invite(second)).status,200)
 row.expires_at='2000-01-01'
 assert.equal((await invite(second)).status,404)
 owner=true
 assert.equal((await recover()).status,404)
 now+=2
 const third=(await (await create()).json()).token
 assert(![first,second].includes(third))
 assert.equal((await DELETE(req('revoke'),ctx)).status,200)
 assert.equal((await recover()).status,404)
 assert.equal((await invite(third)).status,404)
 const legacy='a'.repeat(64)
 now+=1
 await create()
 row.token_hash=createHash('sha256').update(legacy).digest('hex')
 assert.deepEqual(await status(),{expiresAt:row.expires_at,recoverable:false})
 assert.equal((await recover()).status,404)
 assert.equal((await invite(legacy)).status,200)
 assert.equal((await create()).status,200)
 assert.equal((await invite(legacy)).status,404)
})

