import test from 'node:test'
import assert from 'node:assert/strict'
import {report} from './admin-report.ts'
import {rc3Bank,rc3PrioritySchedule,RC3_TOTAL,RC3_PRIORITY_WORDING,RC3_REVISION} from './v3/rc3-profile.ts'
import {parseSubmission} from './v3/submission.ts'
const seed='97029e38-f2a7-4d95-a0d1-32036cc82718'
const now=new Date()
const row=(n)=>({created_at:now.toISOString(),payload:parseSubmission({
seed,revision:RC3_REVISION,priorityWording:RC3_PRIORITY_WORDING,index:RC3_TOTAL,
ordinary:Object.fromEntries(rc3Bank.items.map(q=>[q.slot,q.slot===1?null:q.slot===2?'skip':q.slot===3?0:n*q.key])),
priority:Object.fromEntries(rc3PrioritySchedule(seed).map(p=>[p.id,p.reversed?-1:1]))})})
test('current survey isolates uncertainty, skips and neutrals, normalizes priority side, and returns only aggregates',()=>{
const d=report([row(1)],now)
assert.equal(d.items.length,314)
assert.equal(d.items.find(q=>q.id===1).unsure,1)
assert.equal(d.items.find(q=>q.id===2).skipped,1)
assert.equal(d.items.find(q=>q.id===3).neutral,1)
assert.equal(d.ordered,1)
assert.equal(d.segments.reduce((s,c)=>s+c.n,0),314)
assert.equal(d.priority.prompts.length,48)
assert.equal(d.priority.paired,24)
assert.equal(d.priority.aligned,24)
assert.ok(d.axes.every(a=>a.alpha===null))
assert.doesNotMatch(JSON.stringify(d),/97029e38|question_order|skipped_ids|browser_hash/)
})
test('complete keyed responses yield consistent statistics and empty cohorts remain empty',()=>{
const d=report(Array.from({length:30},(_,i)=>row(i%2?1:-1)),now)
assert.ok(d.axes.some(a=>a.alpha===1))
assert.ok(d.pairs.some(p=>p.r===1))
assert.equal(report([],now).n,0)
})