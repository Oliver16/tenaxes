import {mock,test} from 'node:test'
import assert from 'node:assert/strict'
let row,owner=true
const db={
 from(t){assert.equal(t,'d8_genome_invites');return this},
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
test('consent, owner isolation, rotation, expiry and revocation',async()=>{
 process.env.D8_MODE='preview'
 process.env.D8_SHARING='off'
 const create=()=>POST(req('create'),ctx)
 assert.equal((await create()).status,404)
 process.env.D8_SHARING='on'
 assert.equal((await POST(req('create','https://example.com'),ctx)).status,403)
 assert.equal((await POST(req(''),ctx)).status,403)
 owner=false
 assert.equal((await create()).status,404)
 owner=true
 const first=(await (await create()).json()).token
 assert.notEqual(row.token_hash,first)
 assert.deepEqual(Object.keys(await (await GET(req(''),ctx)).json()),['expiresAt'])
 const result=await invite(first)
 assert.equal(result.status,200)
 assert.match(result.headers.get('cache-control'),/no-store/)
 assert.deepEqual(Object.keys(await result.json()),['version','positions'])
 const second=(await (await create()).json()).token
 assert.equal((await invite(first)).status,404)
 owner=false
 assert.equal((await DELETE(req('revoke'),ctx)).status,404)
 assert.equal((await invite(second)).status,200)
 row.expires_at='2000-01-01'
 assert.equal((await invite(second)).status,404)
 owner=true
 const third=(await (await create()).json()).token
 assert.equal((await DELETE(req('revoke'),ctx)).status,200)
 assert.equal((await invite(third)).status,404)
})

