import {mock,test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const example=JSON.parse(fs.readFileSync(new URL('../../sample/example-cases-3.json',import.meta.url)))
let row,owner=true
const db={
 from(){return this},upsert(r){row=r;return {}},select(){this.match=true;this.remove=false;return this},delete(){this.remove=true;return this},
 eq(k,v){this.match=row?.[k]===v;if(this.remove&&this.match)row=null;return this},gt(k,v){this.match&&=row[k]>v;return this},
 maybeSingle(){return {data:this.match?{...row,d8_results:{edition:example.edition}}:null}}
}
mock.module(new URL('../../../lib/supabase-admin.ts',import.meta.url),{namedExports:{supabaseAdmin:db}})
mock.module(new URL('../../../lib/d8/storage.ts',import.meta.url),{namedExports:{fetchResult:async()=>owner?example:null}})
const {POST}=await import('./sharing/[sessionId]/route.ts')
const {readInvite,readLabels}=await import('../../../lib/d8/invites.ts')
const {buildStory}=await import('../../d8/story.ts')
Object.assign(process.env,{D8_MODE:'preview',D8_SHARING:'on',D8_INVITE_SECRET:'invite-test-secret-with-32-characters'})
const post=({confirmed=true,...rest},origin='https://polyaxis.org')=>send({confirmed,...rest},origin)
const send=(body,origin)=>POST(new Request('https://polyaxis.org/api/d8/sharing/x',{method:'POST',headers:{origin,'x-d8-consent':'post'},body:JSON.stringify(body)}),{params:{sessionId:'x'}})
const {matches}=buildStory(example), version='visible', ids=matches.slice(0,2).map(m=>m.id)
const read=async path=>{const url=new URL(path,'https://polyaxis.org'),token=url.pathname.split('/').pop();return {token,m:url.searchParams.get('m'),g:await readInvite(token)}}

test('a post link names the chosen matches and stores none of them',async()=>{
 const {path,token}=await (await post({picks:[...ids,'not-mine']})).json()
 const link=await read(path)
 assert.equal(link.token,token)
 assert.deepEqual(readLabels(token,link.g.version,link.m),matches.slice(0,2).map(({name,grade})=>({name,grade})))
 assert.deepEqual(Object.keys(row.snapshot).sort(),['bands','key','version'])
 for(const id of ids)assert(!JSON.stringify(row).includes(id))
})
test('posting again keeps the live link, and the plain link names nothing',async()=>{
 const one=await (await post({picks:ids})).json(), two=await (await post({picks:[]})).json()
 assert.equal(one.token,two.token)
 assert.equal(two.path,'/d8/g/'+two.token)
 assert.deepEqual(readLabels(two.token,version,null),[])
})
test('nobody can add, change or move a label',async()=>{
 const {path,token}=await (await post({picks:ids})).json(), {m,g}=await read(path)
 const other=matches[4].id
 assert.deepEqual(readLabels(token,g.version,m.replace(ids[0],other)),[])
 assert.deepEqual(readLabels(token,g.version,'f-'+other),[])
 assert.deepEqual(readLabels('b'.repeat(64),g.version,m),[])
 assert.deepEqual(readLabels(token,g.version,[m]),[])
 assert.deepEqual(readLabels(token,g.version,m.slice(0,-1)+'é'),[])
})
test('a post link needs its owner, its own site and a list',async()=>{
 assert.equal((await post({picks:ids},'https://example.com')).status,403)
 assert.equal((await post({})).status,400)
 owner=false
 assert.equal((await post({picks:ids})).status,404)
 owner=true
})
test('a link that has ended is never replaced by a new public one without asking',async()=>{
 const {path}=await (await post({picks:ids})).json()
 assert.equal((await post({picks:ids,confirmed:false})).status,200,'a live link needs no second question')
 row=null
 const asked=await post({picks:ids,confirmed:false})
 assert.equal(asked.status,409)
 assert.deepEqual(await asked.json(),{confirm:true})
 assert.equal(row,null)
 const made=await (await post({picks:ids})).json()
 assert.notEqual(made.path,path)
})
test('a link that cannot be shown again is never replaced silently',async()=>{
 const before=row.token_hash='a'.repeat(64)
 assert.equal((await post({picks:ids})).status,409)
 assert.equal(row.token_hash,before)
})
