import {writeFileSync} from 'node:fs'
// node --import tsx scripts/audit-calibrated.mjs
import {people,decisions,mixed} from './archetype-personas.mjs'
import {AXES} from '../src/lib/instrument.ts'
import {POLITICAL_PROFILES} from '../src/lib/political-families.ts'
import {calibrate} from '../src/lib/calibrated-profile.ts'
import {hybridProfile,responseEvidence} from '../src/lib/hybrid-profile.ts'
import {loadSampleResultAnalysis} from '../src/lib/results/sample-result.ts'
import {calculateAxisScoresFromLinks,calculateAxisCoverage} from '../src/lib/scorer.ts'
import {scoresById} from '../src/lib/flavor-matcher.ts'
import assert from 'node:assert/strict'
const {questions}=loadSampleResultAnalysis()
const ids=Object.keys(AXES)
const vector=f=>Object.fromEntries(ids.map((k,i)=>[k,f(k,i)]))
let seed=Number(process.argv[2]??20261229)
const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const levels=Array.from({length:10},(_,i)=>1-i/10)
const records={}
const fixtures={}
function measure(group,level,name,rows,reference){
  const row=records[group+' '+Math.round(level*100)+' '+name]??={n:0,ranked:0,strong:0,same:0,top3:0,close:0}
  const first=rows[0]
  row.n++
  row.ranked+=!!first
  row.strong+=first?.affinity>=.75
  row.same+=!!first&&first.name===reference
  row.top3+=rows.slice(0,3).some(x=>x.name===reference)
  row.close+=!!first?.close
}
function both(q,c,e){
  const old=hybridProfile(q,c,e)
  const next=calibrate(old)
  assert.equal(old.matches[0]?.name,next.matches[0]?.name)
  return [old.matches,next.matches]
}
function test(group,level,q,c,e,reference){
  const result=both(q,c,e)
  result.forEach((rows,i)=>measure(group,level,i?'adjusted':'previous',rows,reference[i]))
  return result
}
function score(responses){
  const {axisScores,questionContributions}=calculateAxisScoresFromLinks(responses,questions,AXES)
  return [scoresById(axisScores),calculateAxisCoverage(responses,questions),responseEvidence(questionContributions)]
}
for(const t of POLITICAL_PROFILES){
  const target=Object.fromEntries(t.components.map(c=>[c.axis,c.direction*(c.weight===1?.8:c.weight===.5?.55:.35)]))
  for(const level of levels)test('templates',level,vector(k=>(target[k]??0)*level),undefined,undefined,[t.name,t.name])
}
for(const [name,,expected,views,votes] of [...people,...mixed]){
  const q=vector((_,i)=>views[i]/4)
  const reference=both(q).map(r=>r[0]?.name)
  const group=expected==='none'?'undecided':expected?'clear':'mixed'
  const counts=levels.map(()=>[0,0,0,0,0,0,0,0,0,0])
  for(const level of levels)test('scale-'+group,level,vector(k=>q[k]*level),undefined,undefined,reference)
  for(let i=0;i<100;i++){
    // Same exceptions, rounding draws, item noise and omissions at all ten levels.
    const draws=questions.map(item=>{
      const idx=decisions.indexOf(item.id)
      const lean=idx>=0?votes[idx]:2*q[item.axis_id]*item.key*(item.question_type==='conceptual'?1:.75)
      return [item.id,lean,random()<.05,random()-.5,random()]
    })
    let full
    for(const [j,level] of levels.entries()){
      const responses={}
      for(const [id,lean,skip,noise,u] of draws){
        responses[id]=skip?null:Math.min(2,Math.max(-2,Math.floor(lean*level+noise+u)))
      }
      const run=test('items-'+group,level,...score(responses),reference)
      if(!j)full=run.map(r=>r[0]?.name)
      run.forEach(([m],index)=>{
        counts[j][index]+=!!m
        counts[j][index+6]+=m?.affinity>=.75
        counts[j][index+8]+=!!m?.close
        counts[j][index+2]+=!!m&&m.name===reference[index]
        counts[j][index+4]+=!!m&&m.name===full[index]
      })
    }
  }
  if(!expected)fixtures[name]=counts.map(([a,b,,,c,d,e,f,g,h])=>({baseline:{ranked:a,retained:c,strong:e,close:g},hybrid:{ranked:b,retained:d,strong:f,close:h}}))
  if(!expected||expected==='none')console.log('RESULT',JSON.stringify({name,reference,counts}))
}
for(let i=0;i<10000;i++){
  const a=Object.fromEntries(questions.map(q=>[q.id,Math.floor(random()*5)-2]))
  test('random',1,...score(a),[])
  if(i<1000){
    const b=Object.fromEntries(questions.map(q=>[q.id,random()<.8?0:random()<.5?1:-1]))
    test('mostly-neutral',1,...score(b),[])
  }
}
for(const [key,row] of Object.entries(records)) console.log(key,...Object.values(row))
assert.equal(records['templates 100 adjusted'].same,120)
assert.ok(records['random 100 adjusted'].strong<10)

if(process.argv.includes('--save') && process.argv[2]==='20261229'){
  writeFileSync(new URL('../src/lib/results/calibrated-trials.json',import.meta.url),JSON.stringify(fixtures,null,2)+'\n')
}
