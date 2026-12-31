import {mock,test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {snapshot} from '../../../lib/d8/genome.ts'
let account=null
const friends=[],invites=[]
const db={from(name){
 const list=name==='d8_friends'?friends:invites
 let tests=[],action='read',patch
 return {
  select(){return this},order(){return this},
  eq(k,v){tests.push(r=>r[k]===v);return this},
  in(k,vs){tests.push(r=>vs.includes(r[k]));return this},
  gt(k,v){tests.push(r=>r[k]>v);return this},
  update(p){patch=p;action='write';return this},
  delete(){action='delete';return this},
  insert(row){
   if(list.some(r=>r.user_id===row.user_id&&r.token_hash===row.token_hash))return {error:{code:'23505'}}
   list.push({...row,id:randomUUID()})
   return {}
  },
  then(resolve){
   const data=list.filter(row=>tests.every(t=>t(row)))
   if(action==='delete')for(const row of data)list.splice(list.indexOf(row),1)
   if(action==='write')for(const row of data)Object.assign(row,patch)
   resolve({data})
  }
 }
}}
mock.module(new URL('../../../lib/supabase-admin.ts',import.meta.url),{namedExports:{supabaseAdmin:db}})
mock.module(new URL('../../../lib/d8/storage.ts',import.meta.url),{namedExports:{claimStorage:{userId:async()=>account},fetchResult:async()=>null}})
const {GET,POST,DELETE}=await import('./friends/route.ts')
const base='https://preview.test'
const req=(body,origin=base)=>new Request(base+'/api/d8/friends',{method:'POST',headers:{origin,'content-type':'application/json','x-d8-action':'friends'},body:JSON.stringify(body)})
const list=async()=>await (await GET()).json()
test('saved friends resolve fresh, isolate accounts, drop revoked or expired invites and never persist positions',async()=>{
 process.env.D8_MODE='preview';process.env.D8_SHARING='on'
 const code='e'.repeat(64),other='a'.repeat(64)
 const g=snapshot({'SO-09/Common/1':'permitted'})
 for(const value of [code,other])invites.push({token_hash:createHash('sha256').update(value).digest('hex'),snapshot:{version:'08.9',key:g.version,bands:g.positions},expires_at:'2099-01-01'})
 const guest={resolve:[{id:randomUUID(),code,label:'Alex'}]}
 assert.equal((await (await POST(req(guest))).json()).friends.length,1)
 assert.equal(friends.length,0)
 account='a'
 assert.equal((await POST(req({code,label:'Alex'},'https://unrelated.test'))).status,403)
 assert.equal((await POST(req({code,label:'<script>'}))).status,400)
 assert.equal((await POST(req({code:base+'/d8/g/'+code,label:'Alex'}))).status,200)
 await POST(req({code,label:'Alice'}))
 await POST(req({code:other,label:'Oliver'}))
 assert.equal(friends.length,2)
 assert.deepEqual(Object.keys(friends[0]).sort(),['id','label','token_hash','user_id'])
 assert(!JSON.stringify(friends).includes(code))
 const first=await list()
 assert.equal(first.friends[0].label,'Alice')
 assert.deepEqual(first.friends[0].snapshot,g)
 account='b'
 assert.equal((await list()).friends.length,0)
 await DELETE(req({id:friends[0].id}))
 assert.equal(friends.length,2)
 account='a'
 await DELETE(req({id:friends[1].id}))
 assert.equal(friends.length,1)
 await POST(req({code:other,label:'Oliver'}))
 invites.shift()
 assert.equal((await list()).dropped,1)
 assert.equal((await list()).dropped,0)
 invites[0].expires_at='2000-01-01'
 assert.deepEqual(await list(),{signedIn:true,dropped:1,friends:[]})
 assert.equal(friends.length,0)
})
