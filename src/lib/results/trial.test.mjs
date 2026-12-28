import {test} from 'node:test'
import assert from 'node:assert/strict'
import {trialScores} from './trial.ts'

test('trial markers distinguish pending, provisional, balanced and revised pairs',()=>{
  assert.deepEqual(trialScores([]),[null,null,null])
  assert.deepEqual(trialScores([1,null]),[.5,null,null])
  assert.deepEqual(trialScores([1,0,2,-2,-2,-1]),[.25,0,-.75])
  assert.deepEqual(trialScores([-2,0,2,-2,-2,-1]),[-.5,0,-.75])
})
test('trial averages all 25 rating pairs on the result scale',()=>{
  for(let first=-2;first<=2;first++) for(let second=-2;second<=2;second++){
    assert.deepEqual(trialScores([first,second]),[(first+second)/4,null,null])
  }
})
