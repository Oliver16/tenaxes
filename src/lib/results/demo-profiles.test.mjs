import {test} from 'node:test'
import assert from 'node:assert/strict'
import {demoProfiles} from './demo-profiles.ts'
import {AXES,FLAVOR_ARCHETYPES} from '../instrument.ts'
import {computeFlavorMatches} from '../flavor-matcher.ts'

test('every demo profile produces its own unique winning archetype',()=>{
  const axes=Object.keys(AXES).map(axis_id=>({axis_id}))
  const examples=demoProfiles(axes)
  assert.equal(examples.length,FLAVOR_ARCHETYPES.length)
  examples.forEach((scores,i)=>{
    assert.ok(scores.every(v=>Number.isInteger(v)&&Math.abs(v)<=100))
    const [winner,second]=computeFlavorMatches(Object.fromEntries(axes.map(({axis_id},j)=>[axis_id,scores[j]/100])))
    assert.equal(winner.flavor_id,FLAVOR_ARCHETYPES[i].id)
    assert.ok(winner.affinity>second.affinity,winner.name)
  })
})
