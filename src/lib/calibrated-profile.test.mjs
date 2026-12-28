import {test} from 'node:test'
import assert from 'node:assert/strict'
import {anchors,calibrate,calibratedScore,comparisonAt} from './calibrated-profile.ts'
import {AXES} from './instrument.ts'
import {hybridProfile} from './hybrid-profile.ts'
import {examples} from './results/mixed-examples.ts'
import counts from './results/calibrated-trials.json' with {type:'json'}

test('null calibration preserves order and anchors',()=>{
  assert.deepEqual([0,...anchors,1].map(calibratedScore),[0,.5,.75,1])
  for(let i=1;i<=10000;i++)assert.ok(calibratedScore(i/10000)>calibratedScore((i-1)/10000))
})
test('unmatched inputs and exact ties remain unresolved',()=>{
  const empty=comparisonAt({},undefined,undefined,100)
  assert.equal(empty.trials,0)
  assert.equal(empty.adjusted.matches.length,0)
  const row={affinity:.82,close:false}
  const tied=calibrate({...hybridProfile({}),matches:[row,row]}).matches
  assert.ok(tied.every(m=>m.close))
})
for(const e of examples)test(e.name+' keeps the same rankings and accounts for every sensitivity trial',()=>{
  const q=Object.fromEntries(Object.keys(AXES).map((k,i)=>[k,e.views[i]/4]))
  for(let i=0;i<10;i++){
    const percent=100-i*10
    const r=comparisonAt(q,undefined,undefined,percent)
    const previous=hybridProfile(Object.fromEntries(Object.entries(q).map(([k,v])=>[k,v*(percent/100)])))
    const list=r.adjusted.matches
    assert.deepEqual(list.map(m=>m.flavor_id),previous.matches.map(m=>m.flavor_id))
    assert.equal(r.trials,r.retained+r.rivals.reduce((sum,[,n])=>sum+n,0))
    assert.ok(r.trials>=30)
    assert.ok(list.every(m=>!m.close||list[0].affinity-m.affinity<=.05+1e-12))
    const {baseline,hybrid}=counts[e.name][i]
    assert.equal(baseline.ranked,hybrid.ranked)
    assert.equal(baseline.retained,hybrid.retained)
    assert.ok(hybrid.strong<=baseline.strong)
    assert.ok(hybrid.close<=baseline.close)
  }
})
