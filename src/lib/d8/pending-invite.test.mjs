import {test} from 'node:test'
import assert from 'node:assert/strict'
import {clearPendingInvite,pendingInviteKey,pendingInviteLifetime,readPendingInvite,savePendingInvite} from './pending-invite.ts'

function tabs(){
 const values=new Map()
 const tab=()=>({getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)})
 return [tab(),tab()]
}

test('another tab sees an explicitly saved invite and drops it when it expires',()=>{
 const [first,second]=tabs()
 const token='a'.repeat(64)
 const now=Date.now()
 savePendingInvite(first,token,now)
 assert.deepEqual(readPendingInvite(second,now+1),{token,expiresAt:now+pendingInviteLifetime})
 assert.equal(readPendingInvite(second,now+pendingInviteLifetime),null)
 assert.equal(first.getItem(pendingInviteKey),null)
})

test('acceptance clears only the matching invite and removal reaches other tabs',()=>{
 const [first,second]=tabs()
 const firstToken='a'.repeat(64),secondToken='b'.repeat(64)
 savePendingInvite(first,firstToken)
 savePendingInvite(second,secondToken)
 clearPendingInvite(first,firstToken)
 assert.equal(readPendingInvite(first).token,secondToken)
 clearPendingInvite(second,secondToken)
 assert.equal(readPendingInvite(first),null)
})

test('invalid or overlong browser records are removed',()=>{
 const [storage]=tabs()
 const now=Date.now()
 for(const raw of ['broken',JSON.stringify({token:'c'.repeat(64),expiresAt:now+pendingInviteLifetime+1})]){
  storage.setItem(pendingInviteKey,raw)
  assert.equal(readPendingInvite(storage,now),null)
  assert.equal(storage.getItem(pendingInviteKey),null)
 }
 assert.throws(()=>savePendingInvite(storage,'invalid'))
})
