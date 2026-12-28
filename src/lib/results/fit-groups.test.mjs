import test from 'node:test'
import assert from 'node:assert/strict'
import {fitGroups} from './fit-groups.ts'
import {POLITICAL_PROFILES} from '../political-families.ts'
import {AXES} from '../instrument.ts'

test('every profile accounts for all 18 axes exactly once',()=>{
  for(const profile of POLITICAL_PROFILES){
    const traits=Object.keys(AXES).map(axis=>{
      const c=profile.components.find(t=>t.axis===axis)
      return {axis,weight:c?.weight??0,target:c?.direction??null,value:.2}
    })
    const groups=fitGroups(traits)
    assert.equal(groups.outside.length,18-profile.components.length)
    assert.equal(new Set(Object.values(groups).flat()).size,18)
  }
})
test('distinguish opposite, weaker, neutral, centered, missing and unmodeled',()=>{
  const groups=fitGroups([[.6,-.3],[.6,.1],[.6,0],[0,.2],[null,null],[null,.6]].map(([target,value],i)=>({target,value,weight:i===5?0:1})))
  assert.deepEqual(Object.values(groups).map(g=>g.length),[2,1,1,1,1])
})
