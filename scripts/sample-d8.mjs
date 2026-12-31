// Run with node --import tsx scripts/sample-d8.mjs from the repository root.
import { route, questions, choicesFor, validateAnswers } from '../src/lib/d8/bank.ts'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
let seed=127
const pick = a => a[(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%a.length]
const answers={}
for(let round=0;round<20;round++){
  const {used,remaining}=route(answers)
  if(!remaining.length)break
  for(const slot of remaining){
    const q=questions[slot]
    const options=choicesFor(slot,{...used,...answers}).filter(code=>!['other','unsure','skip'].includes(code))
    const code=options.length?pick(options):null
    answers[slot]=code?(q.multi?[code]:code):'unsure'
  }
}
const {used,remaining,limited}=route(answers)
assert.equal(remaining.length,0)
assert(!limited&&validateAnswers(used))
const scores=JSON.parse(execFileSync('python3',['-B','-m','d8_runtime'],{input:JSON.stringify(used),maxBuffer:10_000_000}))
assert.equal(Object.keys(scores).length,82)
const fixture=JSON.stringify({answers:used,scores})+'\n'
writeFileSync('src/app/sample/example.json',fixture)
console.log(Object.keys(used).length,fixture.length,Object.values(scores).reduce((r,s)=>({...r,[s.grade]:(r[s.grade]||0)+1}),{}))
