import {test} from 'node:test'
import assert from 'node:assert/strict'
import {waveReading,sharedAndDistinct} from './wave-reading.ts'

test('close matches distinguish shared agreement from a uniquely weighted alignment',()=>{
  const base={axis:'C1',weight:1,value:.5,target:.6}
  const extra={...base,axis:'C3'}
  const {shared,highlights}=sharedAndDistinct([
    {traits:[base,extra]},{traits:[base,{...extra,weight:.5},{...base,axis:'F1',target:-.6}]}
  ])
  assert.equal(shared.axis,'C1')
  assert.equal(highlights[0].trait.axis,'C3')
  assert.equal(highlights[0].distinct,true)
  assert.equal(highlights[1].distinct,false)
})

test('only directional comparisons count, and scaling preserves disagreement',()=>{
  const traits=[
    {axis:'C1',value:.1,target:0},{axis:'C2',value:null,target:.4},
    {axis:'C3',value:.3,target:.6},{axis:'C4',value:-.3,target:.6},
    {axis:'C5',value:.8,target:null}
  ]
  const result=waveReading(traits,2,'Morgan')
  assert.match(result.text,/1 of 2.*50% closer.*local control/)
  assert.equal(result.axis,'C4')
})

test('neutral scores are distinguished from opposing positions',()=>{
  const result=waveReading([{axis:'C3',value:0,target:.6},{axis:'C4',value:.9,target:.4}],.8,'You')
  assert.match(result.text,/Your scores.*1 of 2.*25% farther.*rest fall in the middle/)
  assert.equal(result.axis,undefined)
})
