import test from 'node:test'
import assert from 'node:assert/strict'
import {rescore} from './refinement.ts'
import {validateGenerateRequest} from './request.ts'

const result = {
  axes:[{id:'A',name:'Axis'}],
  responses:{1:2,2:null},
  questions:[{id:1,weight:1,axis_id:'A',key:1},{id:2,weight:3,axis_id:'A',key:-1}]
}
test('a revised unsure item enters the denominator with its weight and polarity',()=>{
  const refinement=rescore(result,[{id:2,value:2}])
  assert.deepEqual(refinement.axes,[{id:'A',name:'Axis',before:1,after:-0.5}])
  assert.equal(result.responses[2],null)
  assert.equal(rescore(result,[{id:2,value:0}]).axes[0].after,0.25)
  assert.equal(rescore(result,[{id:1,value:-2}]).axes[0].after,-1)
  assert.deepEqual(rescore(result,[]).axes,[])
})
test('out-of-range, fabricated and fractional ratings are rejected',()=>{
  assert.throws(()=>rescore(result,[{id:3,value:2}]))
  for(const value of [-3,1.5,3,null,'1']){
    assert.throws(()=>validateGenerateRequest({action:'refine',parent_analysis_id:'11111111-1111-4111-8111-111111111111',clarification_answers:[],ratings:[{id:1,value}]}))
  }
})
