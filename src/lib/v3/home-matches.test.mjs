import test from 'node:test'
import assert from 'node:assert/strict'
import {homeProfiles} from './home-profiles.ts'
import {homeMatches,heroEgg} from './home-matches.ts'
import {evaluatePatterns,interpretRc3} from './rc3-profile.ts'
import {rc3CandidatePatterns} from './rc3-catalog.ts'
import fixtures from './rc3-wave-examples.json' with {type:'json'}

const {examples,axes}=homeProfiles()
const index=n=>axes.findIndex(a=>a.id==='commitment-'+String(n).padStart(2,'0'))
test('every example selects a report-optimal set and unrelated edits preserve it',()=>{
  for(const [i,{topics,values,shared}] of examples.entries()){
    assert.equal(topics.length,16)
    assert.ok(topics.every(t=>axes[t.slider]))
    const report=evaluatePatterns(interpretRc3(fixtures[i].answers),rc3CandidatePatterns,true)
    assert.ok(report.alternatives.some(ids=>ids.length===shared.length&&shared.every(m=>ids.includes(m.id))))
    for(const k of axes.keys())if(!topics.some(t=>t.slider===k)){
      assert.deepEqual(homeMatches(topics,{recent:[k],values:values.map((v,j)=>j===k?100:v)}),shared)
    }
  }
})
function simulate(...pairs){
  const values=axes.map(()=>0),recent=[...axes.keys()]
  for(const [n,v] of pairs){
    const k=index(n)
    values[k]=v
    recent.splice(recent.indexOf(k),1)
    recent.unshift(k)
  }
  return homeMatches(examples[0].topics,{values,recent}).map(m=>m.label)
}
test('all nine comparisons respond to their defining directions',()=>{
  for(const [a,b,label] of [[-10,-24,'Traditionalist'],[9,30,'Federalist'],[9,-33,'Localist'],[4,4,'Labor Advocate'],[21,20,'Conservationist'],[-22,23,'Value Pluralist'],[-31,32,'Delegation Advocate'],[29,30,'Constitutionalist'],[1,7,'Market Liberal']]){
    const first=[Math.abs(a),Math.sign(a)*100]
    assert.deepEqual(simulate(first,[Math.abs(b),Math.sign(b)*14]),[])
    assert.deepEqual(simulate(first,[Math.abs(b),Math.sign(b)*15]),[label])
  }
})
test('a fourth match can displace a weaker match, with relevant edits breaking ties',()=>{
  const picks=[[1,80],[7,80],[21,60],[20,60],[10,-70],[24,-70],[31,-50],[32,95]]
  assert.deepEqual(simulate(...picks),['Market Liberal','Traditionalist','Conservationist'])
  assert.deepEqual(simulate(...picks,[31,-90]),['Delegation Advocate','Market Liberal','Traditionalist'])
  assert.deepEqual(simulate([1,100],[7,100],[20,100],[21,100],[11,100]),['Conservationist','Market Liberal'])
})
test('center and both extremes keep their surprises',()=>{
  for(const v of [0,-100,100]){
    const values=axes.map(()=>v)
    assert.equal(heroEgg(values),v?'Smooth Brain':'Nothing Burger')
    values[0]=1
    assert.equal(heroEgg(values),null)
  }
})
