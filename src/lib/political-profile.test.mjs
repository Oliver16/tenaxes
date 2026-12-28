import {test} from 'node:test'
import assert from 'node:assert/strict'
import {POLITICAL_PROFILES as profiles} from './political-families.ts'
import {TENDENCIES,rankProfiles,tendencies} from './political-profile.ts'
import {AXES} from './instrument.ts'
import {references} from './archetype-sources.ts'
import {loadSampleResultAnalysis} from './results/sample-result.ts'
import {calculateAxisScoresFromLinks,calculateAxisCoverage} from './scorer.ts'
import {scoresById} from './flavor-matcher.ts'

const ids=Object.keys(AXES)
const zero=Object.fromEntries(ids.map(id=>[id,0]))
const {questions}=loadSampleResultAnalysis()
test('preview contains 20 distinct families, 120 profiles and 50 tendencies',()=>{
  assert.equal(profiles.length,120)
  assert.equal(new Set(profiles.map(p=>p.family)).size,20)
  assert.equal(new Set(profiles.map(p=>p.id)).size,120)
  assert.equal(new Set(TENDENCIES.map(t=>t.name)).size,50)
  for(const t of TENDENCIES)assert.ok(t.axes.every(([id,d])=>AXES[id]&&Math.abs(d)===1))
})
for(const p of profiles)test('preview / '+p.name,()=>{
  assert.ok(p.components.length>=10&&p.components.length<=11)
  assert.equal(new Set(p.components.map(c=>c.axis)).size,p.components.length)
  assert.ok(p.sources.length&&p.sources.every(k=>references[k]))
  assert.ok(p.components.every(c=>AXES[c.axis]&&[-1,0,1].includes(c.direction)))
  const q={...zero,...Object.fromEntries(p.components.map(c=>[c.axis,c.direction*(c.weight===1?.8:c.weight===.5?.55:.35)]))}
  const [best,next]=rankProfiles(q)
  assert.equal(best?.flavor_id,p.id)
  assert.equal(best.affinity,1)
  assert.ok(!next||next.affinity<1)
  const responses=Object.fromEntries(questions.map(x=>[x.id,Math.round(q[x.axis_id]*2)*x.key]))
  const raw=scoresById(calculateAxisScoresFromLinks(responses,questions,AXES).axisScores)
  assert.equal(rankProfiles(raw,calculateAxisCoverage(responses,questions))[0]?.flavor_id,p.id)
  for(const c of p.components.filter(c=>c.weight===1)){
    for(const value of [undefined,-c.direction||1]){
      assert.ok(!rankProfiles({...q,[c.axis]:value}).some(m=>m.flavor_id===p.id))
    }
  }
})
test('weak, neutral and sparse profiles do not produce identities',()=>{
  for(const q of [zero,{}, {...zero,C1:1},Object.fromEntries(ids.slice(0,11).map(id=>[id,.8]))]){
    assert.deepEqual(rankProfiles(q),[])
  }
  assert.deepEqual(tendencies(zero),[])
  assert.deepEqual(tendencies({C3:1}),[])
  assert.deepEqual(rankProfiles({...zero,C1:1,C2:1,C3:1},[]),[])
})
test('paired tendencies use the lesser strength and do not repeat evidence',()=>{
  const traits=tendencies({...zero,C7:-.85,F7:.8,C3:.65,C2:-.55})
  assert.equal(traits[0].name,'Security realism')
  assert.equal(traits[0].strength,.8)
  const axes=traits.flatMap(t=>t.axes.map(([id])=>id))
  assert.equal(axes.length,new Set(axes).size)
})
