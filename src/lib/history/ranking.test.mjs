import test from 'node:test'
import assert from 'node:assert/strict'
import {historyTiers,drivers,extremes} from './ranking.ts'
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

test('closest and farthest groups never overlap and displayed dimension means reproduce the score',()=>{
  const ranked=rank(a.responses)
  assert.equal(ranked.length,53)
  const [near,far]=extremes(ranked)
  assert.equal(near.length,5)
  assert.equal(far.length,5)
  assert.equal(new Set([...near,...far].map(p=>p.name)).size,10)
  assert.equal(near[0].similarity,Math.max(...ranked.map(m=>m.similarity)))
  assert.equal(far[0].similarity,Math.min(...ranked.map(m=>m.similarity)))
  assert.deepEqual(extremes([]),[])
  assert.deepEqual(extremes([near[0],near[0]]),[])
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
