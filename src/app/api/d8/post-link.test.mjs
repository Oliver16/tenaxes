import {mock,test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash,createHmac} from 'node:crypto'
import {showCode} from '../../../lib/d8/link-model.ts'
import {memoryDb} from './memory-db.mjs'
const example=JSON.parse(fs.readFileSync(new URL('../../sample/example-cases-3.json',import.meta.url)))
const session='11111111-2222-4333-8444-555555555555'
const stored={version:'08.9',answers:{...example.answers,__wording:example.edition,__order:example.orderIndex},scores:example.scores,created_at:'2027-01-01T00:00:00Z',guest_hash:'private'}
const tables={d8_share_links:[],d8_genome_invites:[]}, links=tables.d8_share_links
let owner=true
const {answers,edition}=example
mock.module(new URL('../../../lib/supabase-admin.ts',import.meta.url),{namedExports:{supabaseAdmin:memoryDb(tables,{[session]:stored})}})
mock.module(new URL('../../../lib/d8/storage.ts',import.meta.url),{namedExports:{fetchResult:async id=>owner&&id===session?example:null,openStored:()=>({answers,edition}),claimStorage:{userId:async()=>null}}})
const {POST}=await import('./sharing/[sessionId]/route.ts')
const api=await import('./links/[sessionId]/route.ts')
const pub=await import('./public/[token]/route.ts')
const friends=await import('./friends/route.ts')
const {readInvite,readLabels,previewLabels}=await import('../../../lib/d8/invites.ts')
const {buildStory}=await import('../../d8/story.ts')
Object.assign(process.env,{D8_MODE:'preview',D8_SHARING:'on',D8_INVITE_SECRET:'invite-test-secret-with-32-characters'})
const site='https://polyaxis.org', c={params:{sessionId:session}}
const post=({confirmed=true,kind='results',...rest},origin=site)=>POST(new Request(site+'/x',{method:'POST',headers:{origin,'x-d8-consent':'post'},body:JSON.stringify({confirmed,kind,...rest})}),c)
const call=(method,body,origin=site)=>api[method](new Request(site+'/x',{method,headers:{origin,'x-d8-action':'links'},body:JSON.stringify(body)}),c)
const list=async()=>(await (await api.GET(null,c)).json()).links
const open=token=>pub.GET(null,{params:{token}})
const {matches}=buildStory(example), ids=matches.slice(0,2).map(m=>m.id)
const read=async path=>{const url=new URL(path,site),token=url.pathname.split('/').pop();return {token,m:url.searchParams.get('m'),g:await readInvite(token)}}

test('a new link has no end date, opens a read-only copy, and can be changed and revoked',async()=>{
 const made=await (await call('POST',{kind:'results',name:'  Oliver '})).json(), {link}=made
 assert.deepEqual([link.expiresAt,link.name,link.posts],[null,'Oliver',false])
 assert.equal(link.path,'/d8/r/'+link.token)
 assert(!JSON.stringify(links).includes(link.token),'the secret is never stored')
 const shown=await open(link.token)
 assert.match(shown.headers.get('cache-control'),/no-store/)
 const body=await shown.json()
 assert.deepEqual(Object.keys(body).sort(),['answers','edition','scores'])
 assert(!JSON.stringify(body).includes(session)&&!JSON.stringify(body).includes('__'))
 const {expiresAt}=await (await call('PATCH',{id:link.id,days:7})).json()
 assert(Math.abs(Date.parse(expiresAt)-Date.now()-7*864e5)<5000)
 assert.equal((await list())[0].token,link.token,'changing the end date keeps the link')
 links[0].expires_at='2020-01-01T00:00:00Z'
 assert.equal((await open(link.token)).status,404)
 assert.equal((await call('PATCH',{id:link.id,days:null})).status,404,'an ended link does not come back')
 links[0].expires_at=null
 assert.equal((await open(link.token)).status,200)
 assert.equal((await call('DELETE',{id:link.id})).status,200)
 assert.equal((await open(link.token)).status,404)
 assert.equal((await call('DELETE',{id:link.id})).status,404)
})
test('a comparison code opens positions for a friend, and no page',async()=>{
 const {link}=await (await call('POST',{kind:'compare'})).json()
 assert.match(link.code,/^[0-9A-HJKMNP-TV-Z]{12}$/)
 assert.equal(link.path,'')
 assert(!JSON.stringify(links).includes(link.code),'the code is never stored')
 assert.notEqual(links[0].token_hash,createHash('sha256').update(link.code).digest('hex'),'nor a hash that can be guessed at')
 assert.equal((await open(link.code)).status,404)
 assert.equal(await readInvite(link.code),null)
 assert.equal((await (await call('POST',{kind:'compare'})).json()).link.code,link.code,'one code for each result')
 assert.equal((await list())[0].code,link.code)
})
test('two tabs asking at once share one code, and codes change together',async()=>{
 links.length=0
 const ask=async()=>(await (await call('POST',{kind:'compare'})).json()).link
 const both=await Promise.all([ask(),ask()])
 assert.equal(both[0].code,both[1].code)
 assert.equal(links.length,1)
 // Should two ever be left, neither outlives the other.
 const [first]=links.splice(0), second=await ask()
 links.push(first)
 assert.notEqual(second.code,both[0].code)
 await call('PATCH',{id:second.id,days:7})
 assert(links.every(x=>x.expires_at))
 assert.equal((await call('DELETE',{id:second.id})).status,200)
 assert.equal(links.length,0)
 await ask()
})
test('a comparison link made before codes stays a link',async()=>{
 const id='99999999-2222-4333-8444-555555555555', token=createHmac('sha256',process.env.D8_INVITE_SECRET).update(JSON.stringify(['polyaxis-d8-link-v1',id])).digest('hex')
 links.push({id,session_id:session,token_hash:createHash('sha256').update(token).digest('hex'),kind:'compare',name:null,for_posts:false,expires_at:null,created_at:'2027-01-02T02:45:00Z'})
 const old=(await list()).find(x=>x.id===id)
 assert.deepEqual([old.code,old.path],[null,'/d8/g/'+token])
 assert.deepEqual(Object.keys(await readInvite(token)),['version','positions'])
 links.pop()
})
test('links and a code live side by side, and either can be saved as a friend',async()=>{
 const {link}=await (await call('POST',{kind:'results',days:30})).json()
 const all=await list()
 assert.equal(all.length,2)
 assert((await previewLabels(link.token,(await readInvite(link.token)).version,null)).length)
 const save=code=>friends.POST(new Request(site+'/x',{method:'POST',headers:{origin:site,'content-type':'application/json','x-d8-action':'friends'},body:JSON.stringify(code)}))
 assert.equal((await save({guest:true,code:site+link.path,label:'Me'})).status,409,'not your own')
 owner=false
 for(const {path,code} of all)assert.equal((await save({guest:true,code:code?'My code is '+showCode(code).toLowerCase()+'.':site+path,label:'Oliver'})).status,200)
 const {friends:found,dropped}=await (await save({resolve:[...all.map(({token,id})=>({id,label:'Oliver',code:token})),{id:session,label:'Gone',code:'f'.repeat(64)}]})).json()
 assert.deepEqual([found.length,dropped.length],[2,1])
 assert.deepEqual(Object.keys(found[0].snapshot),['version','positions'])
 owner=true
})
test('only the owner, on this site, can see or change links, with usable values',async()=>{
 assert.equal((await call('POST',{kind:'results'},'https://example.com')).status,403)
 for(const body of [{kind:'all'},{kind:'results',days:3},{kind:'results',days:'never'},{kind:'results',name:'<b>'},{kind:'results',name:'x'.repeat(49)}])
  assert.equal((await call('POST',body)).status,400,JSON.stringify(body))
 owner=false
 assert.equal((await api.GET(null,c)).status,404)
 assert.equal((await call('POST',{kind:'results'})).status,404)
 assert.equal((await call('DELETE',{id:links[0].id})).status,404)
 assert.equal((await call('PATCH',{id:links[0].id,days:null})).status,404)
 owner=true
 links.length=0
 for(let i=0;i<20;i++)assert.equal((await call('POST',{kind:'results'})).status,200)
 assert.equal((await call('POST',{kind:'results'})).status,409)
 links.length=0
})
test('a post link names the chosen matches, stores none of them and is reused',async()=>{
 const {path,link}=await (await post({picks:[...ids,'not-mine']})).json(), {token,m,g}=await read(path)
 assert.equal(path.split('?')[0],'/d8/r/'+link.token)
 assert.deepEqual(readLabels(token,g.version,m),matches.slice(0,2).map(({name,grade})=>({name,grade})))
 for(const id of ids)assert(!JSON.stringify(links).includes(id))
 const again=await (await post({picks:[],confirmed:false})).json()
 const bare=await read(again.path)
 assert.equal(bare.token,token)
 assert.deepEqual(await previewLabels(token,g.version,bare.m),[],'taking every match off is a choice')
 assert((await previewLabels(token,g.version,null)).length,'a plain results link names a few')
 assert.equal(links.length,1)
})
test('nobody can add, change or move a label',async()=>{
 const {path}=await (await post({picks:ids})).json(), {token,m,g}=await read(path), other=matches[4].id
 for(const [t,x] of [[token,m.replace(ids[0],other)],[token,'f-'+other],['b'.repeat(64),m],[token,[m]],[token,m.slice(0,-1)+'é'],[token,null]])
  assert.equal(readLabels(t,g.version,x),null)
})
test('a new public link behind a post is always asked for first',async()=>{
 links.length=0
 const asked=await post({picks:ids,confirmed:false})
 assert.equal(asked.status,409)
 assert.deepEqual(await asked.json(),{confirm:true})
 assert.equal(links.length,0)
 assert.equal((await post({picks:ids,kind:'everything'})).status,400)
 assert.equal((await post({picks:ids},'https://example.com')).status,403)
 assert.equal((await post({})).status,400)
 assert.equal((await post({picks:ids,kind:'compare'})).status,400,'never more than an older page asked for')
 owner=false
 assert.equal((await post({picks:ids})).status,404)
 owner=true
})
