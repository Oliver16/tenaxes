import test from 'node:test'
import assert from 'node:assert/strict'
import { AXES, FLAVOR_ARCHETYPES as types } from './instrument.ts'
import { references } from './archetype-sources.ts'
import { computeFlavorMatches as rank, MODEL, scoresById } from './flavor-matcher.ts'
import { calculateAxisScoresFromLinks, calculateAxisCoverage } from './scorer.ts'
import { loadSampleResultAnalysis } from './results/sample-result.ts'

const ids = Object.keys(AXES)
const neutral = Object.fromEntries(ids.map(k=>[k,0]))
const questions = loadSampleResultAnalysis().questions
function survey(responses) {
  const {axisScores} = calculateAxisScoresFromLinks(responses,questions,AXES)
  return rank(scoresById(axisScores),calculateAxisCoverage(responses,questions))
}

test('all 38 definitions have distinct signatures, real axis IDs and linked rationales',()=>{
  assert.equal(types.length,38)
  assert.equal(new Set(types.map(t=>t.id)).size,38)
  assert.equal(new Set(types.map(t=>t.components.map(c=>c.axis+":"+c.direction).sort().join())).size,38)
  assert.deepEqual(new Set(types.flatMap(t=>t.components.map(c=>c.axis))),new Set(ids))
  for (const t of types) {
    assert.ok(t.sources.length && t.rationale.length>30)
    for(const key of t.sources) assert.equal(new URL(references[key].url).protocol,'https:')
    assert.equal(new Set(t.components.map(c=>c.axis)).size,t.components.length)
    assert.ok(t.components.filter(c=>c.weight===1 && c.direction).length>=2)
    for(const c of t.components) assert.ok([1,.5,.25].includes(c.weight)&&[-1,0,1].includes(c.direction))
  }
})

for(const type of types) test(type.id+' survives item scoring, rejects every missing or inverted core and ignores unspecified traits',()=>{
  const p={...neutral}
  for (const c of type.components) p[c.axis]=c.direction*(c.weight===1?.9:.65)
  const result=rank(p)[0]
  assert.equal(result.flavor_id,type.id)
  assert.equal(result.model,MODEL)
  assert.equal(result.affinity,1)
  assert.equal(result.dimensions,type.components.length)
  const responses=Object.fromEntries(questions.map(q=>[q.id,Math.round(2*p[q.axis_id])*q.key]))
  assert.equal(survey(responses)[0]?.flavor_id,type.id)
  const get=q=>rank(q).find(t=>t.flavor_id===type.id)
  for(const axis of ids) {
    const c=type.components.find(c=>c.axis===axis)
    const altered={...p,[axis]:p[axis]?-Math.sign(p[axis]):1}
    if(!c) assert.equal(get(altered).affinity,result.affinity)
    else if(c.weight===1){
      assert.equal(get(altered),undefined)
      delete altered[axis]
      assert.equal(get(altered),undefined)
    } else assert.ok((get(altered)?.affinity??0)<result.affinity)
  }
})

test('independent mixed profiles distinguish neighboring traditions',()=>{
  for(const [expected,p] of [
    ['social_democrat',{C1:-.4,C2:-.8,F1:-.65,F6:.6,C6:.55,C5:.2,C3:.3,C8:-.1}],
    ['state_socialist',{C1:-.95,C2:-.7,F1:-.1,C4:-.9,F5:.45,F2:.35}],
    ['libertarian_socialist',{C2:-.8,C1:.32,C3:.75,C4:.7,F6:-.55,F2:.48,F1:.6}],
    ['libertarian_capitalist',{C1:.81,C2:.68,C3:.9,C4:.44,F4:.47,C5:-.34}],
    ['traditional_conservative',{C5:-.83,F1:-.59,C6:-.35,F2:-.32,C1:.63}],
    ['reactionary',{C5:-.88,F1:.78,C6:-.49,F2:.31,C1:.63}],
    ['principled_dove',{C6:.8,C7:.57,F7:-.67,C3:-.2,F3:-.64}],
    ['liberal_internationalist',{C6:.8,C7:.82,F7:.73,C3:.45,F4:.45}],
    ['technocratic_centrist',{F5:.76,F1:-.62,F2:-.3,F6:.43,C2:.16,C1:-.18,C8:-.62}],
    ['moral_pluralist',{C11:.8,C10:-.91,C3:.66,F4:.59,C6:.09}],
  ]) assert.equal(rank({...neutral,...p})[0]?.flavor_id,expected,expected)
})

test('abstention for invalid, flat, sparse, weak or one-dimensional evidence',()=>{
  for(const p of [{},neutral,{...neutral,C8:1},{...neutral,C8:NaN,C1:Infinity},
    {...neutral,C8:1.1,C1:1},{...neutral,C8:.2,C1:.2},Object.fromEntries(ids.slice(0,11).map(k=>[k,1]))])
    assert.deepEqual(rank(p),[])
  for(const value of [null,0,1,2,-1,-2]) assert.deepEqual(survey(Object.fromEntries(questions.map(q=>[q.id,value]))),[])
  assert.deepEqual(survey({1:2}),[])
})

test('coverage thresholds, unknown middle, missing support and score bounds',()=>{
  const p={...neutral,C1:.75,C8:.75,F1:.75,C2:.4,C3:.4,F2:.4,C9:-.4}
  const cov=(v,n=8)=>ids.map(axis_id=>({axis_id,coverage:axis_id==='C8'?v:1,answered_primary_items:n,available_primary_items:16}))
  const get=c=>rank(p,c).find(m=>m.flavor_id==='techno_optimist')
  assert.equal(get(cov(.5)).affinity,1)
  assert.equal(get(cov(.499)),undefined)
  assert.equal(get(cov(1,7)),undefined)
  assert.equal(get([]),undefined)
  assert.equal(get(cov(1).filter(c=>c.axis_id!=='F1')).affinity,1)
  const centrist=q=>rank({...neutral,F5:.8,F1:-.8,...q}).some(m=>m.flavor_id==='technocratic_centrist')
  assert.ok(centrist({C1:.25}))
  assert.ok(!centrist({C1:.251})&&!centrist({C1:undefined}))
})

test('ties and close calls are explicit, stable under input permutation',()=>{
  const p={...neutral,C3:.8,C11:.75,F3:.75,F4:.7,C4:.35,F7:-.3,C5:.35,C6:.35}
  const matches=rank(p)
  assert.equal(matches[0].affinity,matches[1].affinity)
  assert.ok(matches[0].close && matches[1].close)
  assert.deepEqual(matches,rank(Object.fromEntries(Object.entries(p).reverse())))
  assert.ok(rank({...p,F3:.54})[0].close)
  assert.ok(!rank({...p,F3:.38})[0].close)
})

test('the same shortfall costs more on defining than supporting or contextual traits',()=>{
  const profile={...neutral,C1:.6,C8:.6,F1:.4,C2:.3,C3:.3,F2:.3,C9:-.3}
  const fit=p=>rank({...profile,...p}).find(m=>m.flavor_id==='techno_optimist').affinity
  assert.equal(fit({}),1)
  assert.ok(fit({C1:.3}) < fit({F1:.1}))
  assert.ok(fit({F1:.1}) < fit({C2:0}))
  assert.equal(fit({C1:1,C2:0}),fit({C2:0}))
  assert.ok(fit({C2:-.9}) < fit({C2:0}))
})
test('the sample exposes scored close matches, including context and counterevidence',()=>{
  const {topFlavors}=loadSampleResultAnalysis()
  assert.ok(topFlavors[0].close && topFlavors[1].close)
  assert.ok(topFlavors.some(t=>t.affinity>=.75 && t.affinity<1))
  assert.ok(topFlavors.every(t=>t.dimensions>=7 && t.affinity<=1))
})
