import test from 'node:test'
import assert from 'node:assert/strict'
import {homeProfiles} from './home-profiles.ts'
import {interpretRc3,rc3Bank} from './rc3-profile.ts'
import fixtures from './rc3-wave-examples.json' with {type:'json'}

test('homepage matches the report signature and evidence ranking for every fictional respondent',()=>{
  const {axes,examples}=homeProfiles()
  assert.equal(examples.length,24)
  assert.equal(axes.length,37)
  assert.equal(new Set(axes.map(a=>a.id)).size,37)
  for(const [i,{answers}] of fixtures.entries()){
    assert.ok(rc3Bank.items.every(q=>[-2,-1,0,1,2,null,'skip'].includes(answers[q.slot])))
    const {commitments}=interpretRc3(answers)
    const expected=commitments.filter(c=>c.status==='backed').sort((a,b)=>Math.abs(b.score)-Math.abs(a.score)).slice(0,3)
    assert.deepEqual(examples[i].top.map(k=>axes[k].id),expected.map(e=>e.id))
    for(const [k,a] of axes.entries()){
      const e=commitments.find(c=>c.id===a.id)
      assert.equal(examples[i].values[k],e.score===null?null:e.score*100)
      assert.equal(examples[i].backed[k],e.status==='backed')
    }
  }
})
