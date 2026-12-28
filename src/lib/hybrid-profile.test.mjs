import test from 'node:test'
import assert from 'node:assert/strict'
import {AXES} from './instrument.ts'
import {hybridProfile as hybrid,responseEvidence,hybridWeights} from './hybrid-profile.ts'
import {POLITICAL_PROFILES as profiles} from './political-families.ts'
import {examples} from './results/mixed-examples.ts'
import {loadSampleResultAnalysis} from './results/sample-result.ts'
import {calculateAxisScoresFromLinks,calculateAxisCoverage} from './scorer.ts'
import {scoresById} from './flavor-matcher.ts'
import {rankProfiles} from './political-profile.ts'
const ids=Object.keys(AXES)
const scores=f=>Object.fromEntries(ids.map((id,i)=>[id,f(id,i)]))
const zero=scores(()=>0)
const {questions}=loadSampleResultAnalysis()
function survey(responses){
  const result=calculateAxisScoresFromLinks(responses,questions,AXES)
  return hybrid(scoresById(result.axisScores),calculateAxisCoverage(responses,questions),responseEvidence(result.questionContributions))
}
function check(rows){
  for(const [index,m] of rows.entries()){
    assert.ok(m.affinity>=.6&&m.affinity<=1)
    assert.ok(!index||rows[index-1].affinity>=m.affinity)
    for(const v of Object.values(m.parts))assert.ok(v>=0&&v<=1+1e-10)
    assert.equal(m.close,!!rows[1]&&rows[0].affinity-rows[1].affinity<=.05+1e-12&&rows[0].affinity-m.affinity<=.05+1e-12)
  }
}
for(const t of profiles)test('hybrid / '+t.name,()=>{
  const x={...zero,...Object.fromEntries(t.components.map(c=>[c.axis,c.direction*(c.weight===1?.8:c.weight===.5?.55:.35)]))}
  for(let step=1;step<=10;step++){
    const {matches}=hybrid(scores(id=>x[id]*step/10))
    check(matches)
    assert.equal(matches[0]?.flavor_id,t.id)
  }
  for(const c of t.components.filter(c=>c.weight===1)){
    for(const value of [undefined,NaN,-c.direction||1]){
      assert.ok(!hybrid({...x,[c.axis]:value}).matches.some(m=>m.flavor_id===t.id))
    }
  }
})
for(const p of examples)test('scaled mixed profile / '+p.name,()=>{
  const x=scores((_,i)=>p.views[i]/4)
  const leader=hybrid(x).matches[0]
  assert.ok(leader)
  for(let n=1;n<=10;n++){
    const y=scores(k=>x[k]*n/10)
    const matches=hybrid(y).matches
    check(matches)
    assert.equal(matches[0].name,leader.name)
    assert.ok(Math.abs(matches[0].affinity-leader.affinity)<=.05)
    assert.deepEqual(matches,hybrid(Object.fromEntries(Object.entries(y).reverse())).matches)
  }
  assert.equal(rankProfiles(scores(k=>x[k]*.1)).length,0)
})
test('insufficient evidence and flat inputs never produce labels',()=>{
  assert.equal(hybrid(zero).reason,'flat')
  assert.equal(hybrid(scores(()=>.001)).reason,'flat')
  assert.equal(hybrid(scores(()=>.7),[]).reason,'coverage')
  assert.deepEqual(hybrid({...zero,C1:1}).matches,[])
  for(const x of [null,0,-1,-2,1,2])assert.deepEqual(survey(Object.fromEntries(questions.map(q=>[q.id,x]))).matches,[])
})
test('coherent ratings without extreme options preserve direction',()=>{
  const answers=x=>Object.fromEntries(questions.map(q=>[q.id,Math.sign(examples[2].views[ids.indexOf(q.axis_id)])*x*q.key]))
  const full=survey(answers(2)),mild=survey(answers(1))
  assert.ok(full.matches.length&&mild.matches.length)
  assert.equal(full.matches[0].flavor_id,mild.matches[0].flavor_id)
  assert.equal(full.signal,mild.signal)
  assert.ok(Math.abs(full.amplitude-2*mild.amplitude)<1e-9)
})
test('opposed answers cancel, numeric intensity alone cannot establish signal',()=>{
  const rows=Array.from({length:20},(_,i)=>({response_value:i%2?2:-2,contributions:ids.map(axis_id=>({axis_id,normalized_contribution:i%2?2:-2}))}))
  assert.equal(hybrid(scores(()=>.5),undefined,responseEvidence(rows)).reason,'noise')
  assert.equal(Object.values(hybridWeights).reduce((a,b)=>a+b),1)
})
