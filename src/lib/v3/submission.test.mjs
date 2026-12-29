import test from 'node:test'
import assert from 'node:assert/strict'
import {parseSubmission} from './submission.ts'
import {RC3_REVISION,RC3_PRIORITY_WORDING,RC3_TOTAL,rc3Order,rc3PrioritySchedule} from './rc3-profile.ts'
const seed='97029e38-f2a7-4d95-a0d1-32036cc82718'
const data={seed,revision:RC3_REVISION,priorityWording:RC3_PRIORITY_WORDING,index:RC3_TOTAL,
  ordinary:Object.fromEntries(rc3Order(seed).map((q,i)=>[q.slot,[null,0,'skip',1,-1,2,-2][i%7]])),
  priority:Object.fromEntries(rc3PrioritySchedule(seed).map((p,i)=>[p.id,[null,0,'skip',1,-1,2,-2,'onlyA','onlyB','reject'][i%10]]))}
test('complete answer sets preserve all response categories and discard client scores',()=>{
 assert.deepEqual(parseSubmission({...data,score:42,user_id:seed}),data)
})
test('reject missing, unscheduled, stale, malformed and misplaced answers',()=>{
 const missing=structuredClone(data);delete missing.ordinary[1]
 for(const p of [missing,{...data,index:0},{...data,seed:'bad'},{...data,priorityWording:'legacy'},{...data,revision:'old'},{...data,ordinary:{...data.ordinary,1:'reject'}},{...data,priority:{...data.priority,test:1}},{...data,priority:[]}])assert.equal(parseSubmission(p),null)
})
