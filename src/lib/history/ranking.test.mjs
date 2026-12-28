import test from 'node:test'
import assert from 'node:assert/strict'
import {answersBySlot,historyTiers,drivers,opposition,peopleGroups} from './ranking.ts'
import profiles from './provisional.json' with {type:'json'}
import {loadSampleResultAnalysis} from '../results/sample-result.ts'
import {rankCollisionPairs,buildCollisionPairViewModel} from '../results/collision-view.ts'

const a=loadSampleResultAnalysis()
const rank=responses=>historyTiers(responses,'v2.2',profiles,false,true).strict

test('only the 53 provisional profiles are eligible and estimates have supporting records',()=>{
  assert.equal(profiles.length,53)
  assert.equal(new Set(profiles.map(p=>p.name)).size,53)
  for(const p of profiles){
    assert.equal(p.review,'provisional')
    for(const [id,v] of Object.entries(p.answers)){
      assert.ok(p.evidence.some(e=>e.answers[id]===v&&e.source.startsWith('https://')))
    }
  }
  assert.equal(historyTiers(a.responses,'v2.2',profiles).strict.length,0)
  assert.equal(historyTiers(a.responses,'v2.1',profiles,false,true).strict.length,0)
  assert.equal(rank({1:1,2:0}).length,0)
})

test('closest matches and opposing views use distinct metrics and reproduce the scores',()=>{
  const ranked=rank(a.responses)
  assert.equal(ranked.length,53)
  const {closest:near,opposing:far}=peopleGroups(ranked)
  assert.equal(near.length,5)
  assert.equal(far.length,5)

  assert.equal(near[0].similarity,Math.max(...ranked.map(m=>m.similarity)))
  for(const {match,split} of far){
    assert.ok(split.opposed.every(p=>p.user*p.estimate<0))
    assert.equal(split.rate,split.opposed.length/split.total)
    assert.equal(split.issues.reduce((n,d)=>n+d.n,0),split.opposed.length)
    assert.ok(split.total>=12 && split.issues.length>=2)
  }
  assert.equal(far[0].split.score,Math.max(...ranked.map(m=>opposition(m)?.score??0)))
  assert.deepEqual(peopleGroups([]),{closest:[],opposing:[]})
  for(const m of ranked){
    const axes=drivers(m)
    assert.equal(axes.length,m.scoredDimensions)
    assert.ok(Math.abs(axes.reduce((s,d)=>s+d.score,0)/axes.length-m.similarity)<1e-8)
  }
})
test('the first clear conflict has the largest stated priority reversal',()=>{
  const pairs=rankCollisionPairs(a.collisionPairs,a.tensionScores).map(p=>buildCollisionPairViewModel(p,a.tensionScores,a.questions,a.responses))
  const gaps=pairs.filter(p=>p.classification!=='inconclusive').map(p=>Math.max(0,...p.probes.filter(q=>q.contradictedLabel).map(q=>q.contradictedSupport-q.priorWinner)))
  assert.ok(gaps[0]>0)
  assert.equal(gaps[0],Math.max(...gaps))
})

test('neutral answers, differences of intensity and single-issue conflicts never qualify as opposition',()=>{
  const m=rank(a.responses)[0]
  const candidate=fn=>({...m,shared:Array.from({length:24},(_,i)=>({id:i,axis:'C'+(1+Math.floor(i/4)),user:2,estimate:fn(i),gap:2-fn(i)}))})
  for(const fn of [()=>0,()=>1,i=>i<4?-1:1,i=>i%4===0?-2:0])assert.equal(opposition(candidate(fn)),null)
  const actual=candidate(i=>i%3===0?-1:i%3===1?1:0)
  assert.equal(opposition(actual).rate,.5)
  assert.equal(opposition(actual).total,16)
})

test('broad opposition outweighs one densely sampled conflict',()=>{
  const score=counts=>opposition({shared:counts.flatMap(([n,k],i)=>Array.from({length:n},(_,j)=>({
    axis:'C'+(i+1),id:i*100+j,user:1,estimate:j<k?-1:1,gap:j<k?2:0
  })))})
  assert.equal(score([[20,20],[4,1],[4,0],[4,0]]),null)
  const broad=score([[3,3],[3,3],[3,3],[3,3]])
  assert.equal(broad.score,.8)
  assert.ok(score([[6,6],[6,6],[6,6],[6,6]]).score>broad.score)
})

test('live v2.2 database IDs reproduce sample rankings without mixing changed items',()=>{
  const questions=a.questions.map(q=>({...q,id:q.id+600})).reverse()
  const answers=Object.fromEntries(questions.map(q=>[q.id,a.responses[q.id-600]]))
  assert.equal(rank(answers).length,0)
  assert.deepEqual(answersBySlot(questions,answers),a.responses)
  assert.deepEqual(peopleGroups(rank(answersBySlot(questions,answers))),peopleGroups(rank(a.responses)))
  questions[0].text='Changed item'
  assert.equal(answersBySlot(questions,answers)[350],undefined)
})
