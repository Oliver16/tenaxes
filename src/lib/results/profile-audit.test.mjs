import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AXES} from '../instrument.ts'
import {POLITICAL_PROFILES} from '../political-families.ts'
import {loadSampleResultAnalysis} from './sample-result.ts'
import {questionTrace,targetTrace,traceTotals} from './profile-audit.ts'
import {targetFor} from '../flavor-matcher.ts'
const a=loadSampleResultAnalysis()
const evidence=questionTrace(a.questions,a.responses)

test('350 scored links reproduce all 18 sample scores, excluding tradeoffs',()=>{
  assert.equal(Object.values(evidence).flat().length,350)
  for(const {axis_id,score} of [...a.coreAxes,...a.facets]){
    const items=evidence[axis_id]
    assert.ok(items.some(i=>i.key===1)&&items.some(i=>i.key===-1))
    assert.ok(items.every(i=>i.role==='primary'))
    assert.ok(Math.abs(traceTotals(items).score-score)<1e-8)
  }
})
test('every active reference point traces to a family or variant and a measured axis',()=>{
  let total=0,overrides=0
  for(const p of POLITICAL_PROFILES)for(const id of Object.keys(AXES)){
    const t=targetTrace(p,id)
    const c=p.components.find(c=>c.axis===id)
    if(!c){assert.equal(t,null);continue}
    total++
    assert.ok(['family','variant'].includes(t.origin)&&t.reason&&evidence[id].length)
    assert.equal(t.target,c.direction*targetFor(c.weight))
    assert.equal(t.weight,c.weight)
    if(t.override){overrides++;assert.equal(t.origin,'variant')}
  }
  assert.equal(total,1306)
  assert.equal(overrides,15)
})
test('only numeric ratings enter audit totals, secondary weight is capped and no answers are invented',()=>{
  const q=a.questions[0]
  const links=[{axis_id:'C1',axis_key:1,role:'primary',weight:1},{axis_id:'C2',axis_key:-1,role:'secondary',weight:2}]
  const qs=[1,2,3,4].map(id=>({...q,id,weight:1,question_axis_links:links}))
  const items=questionTrace(qs,{1:2,2:0,3:null}).C2
  assert.deepEqual(traceTotals(items),{score:-.5,net:-1,weight:1,answered:2})
  assert.equal(items[2].skipped,false)
  assert.equal(items[3].skipped,true)
  assert.equal(traceTotals(questionTrace(qs).C2).score,null)
})
