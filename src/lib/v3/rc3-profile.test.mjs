import test from 'node:test'
import assert from 'node:assert/strict'
import {rc3Bank,interpretRc3,evaluatePatterns,rc3Order,rc3PrioritySchedule,rc3PriorityReport} from './rc3-profile.ts'
import {rc3CandidatePatterns} from './rc3-catalog.ts'
const answers=(fn)=>Object.fromEntries(rc3Bank.items.map(q=>[q.slot,fn(q)]))
const scope=(p,id)=>p.scopes.find(s=>s.id===id)
test('frozen bank and mapping: every slot and scope unique, no overlapping roots',()=>{
 assert.equal(rc3Bank.items.length,314);assert.equal(new Set(rc3Bank.items.map(q=>q.slot)).size,314)
 assert.equal(rc3Bank.scopes.length,91);assert.equal(rc3Bank.roots.length,37)
 const members=rc3Bank.roots.flatMap(r=>r.scopes)
 assert.equal(new Set(members).size,members.length)
 assert(rc3Bank.items.every(q=>rc3Bank.scopes.some(s=>s.id===q.claimId)))
 assert.equal(rc3Bank.items.filter(q=>q.key===1).length,157)
 assert.equal(rc3Bank.scenarios.length,48)
})
test('weak corroboration preserves descriptive lean; corroborated direction stays separate',()=>{
 const p=interpretRc3(answers(q=>q.claimId==='ethics.objectivity'?(q.key===1?1:0):null))
 const e=scope(p,'ethics.objectivity')
 assert.equal(e.descriptiveDirection,1);assert.equal(e.supportedDirection,0);assert.equal(e.status,'weak')
 assert(e.score>0)
})
test('neutral, unsure, skipped, missing and contradictory evidence remain distinct',()=>{
 const p=interpretRc3(answers(q=>q.claimId==='ethics.objectivity'?0:null))
 assert.equal(scope(p,'ethics.objectivity').score,0);assert.equal(scope(p,'econ.ownership').score,null)
 assert.equal(interpretRc3({}).quality.observed,0)
 assert.equal(interpretRc3({[rc3Bank.items[0].slot]:'skip'}).quality.skipped,1)
 const mixed=scope(interpretRc3(answers(q=>q.claimId==='ethics.objectivity'?1:null)),'ethics.objectivity')
 assert.equal(mixed.status,'mixed');assert.equal(mixed.supportedDirection,0)
})
test('all-agree and all-disagree qualify no candidate and coherent controls qualify each candidate',()=>{
 for(const v of [2,-2])assert.equal(evaluatePatterns(interpretRc3(answers(()=>v)),rc3CandidatePatterns,true).selected.length,0)
 for(const pat of rc3CandidatePatterns){
  const d=new Map(pat.terms.map(t=>[t.id,t.direction]))
  const p=interpretRc3(answers(q=>d.has(q.claimId)?2*q.key*d.get(q.claimId):null))
  assert(evaluatePatterns(p,[pat],true).evaluations[0].qualified,pat.name)
  assert.equal(evaluatePatterns(p,[pat]).evaluations.length,0)
  const t=pat.terms[0]
  const opposed=interpretRc3(answers(q=>q.claimId===t.id?-2*q.key*t.direction:d.has(q.claimId)?2*q.key*d.get(q.claimId):null))
  assert.equal(evaluatePatterns(opposed,[pat],true).selected.length,0)
 }
})
test('overlapping candidate definitions do not add duplicate coverage',()=>{
 const p=rc3CandidatePatterns[0],d=new Map(p.terms.map(t=>[t.id,t.direction]))
 const profile=interpretRc3(answers(q=>d.has(q.claimId)?2*q.key*d.get(q.claimId):null))
 const r=evaluatePatterns(profile,[p,{...p,id:'duplicate'}],true)
 assert.equal(r.selected.length,1);assert.equal(r.alternatives.length,2)
})
test('362 total prompts, deterministic and balanced source-family selection, agenda/direct paired',()=>{
 const a=rc3Order('test'),b=rc3Order('test'),p=rc3PrioritySchedule('test')
 assert.deepEqual(a,b);assert.equal(a.length+p.length,362)
 assert.equal(new Set(p.map(x=>x.id)).size,48)
 assert.equal(p.filter(x=>x.kind==='agenda').length,24)
 const sources=p.filter(x=>x.kind==='direct').map(x=>x.source)
 assert.deepEqual([...sources].sort(),p.filter(x=>x.kind==='agenda').map(x=>x.source).sort())
 for(let i=1;i<=12;i++)assert.equal(sources.filter(s=>rc3Bank.scenarios.find(x=>x.id===s).sourceFamily===i).length,2)
 const profile=interpretRc3(answers(q=>q.key))
 const before=JSON.stringify(profile)
 const result=rc3PriorityReport('test',Object.fromEntries(p.map(x=>[x.id,1])),profile)
 assert.equal(result.length,48);assert.equal(JSON.stringify(profile),before)
})
test('one opposing context is an exception; two independent opposed contexts block a broad claim',()=>{
 const one=interpretRc3(answers(q=>q.claimId==='nature.habitat'?2*q.key:q.claimId==='nature.climate'?-2*q.key:null)).commitments.find(r=>r.id==='commitment-20')
 assert.equal(one.supportedDirection,1);assert(one.exceptions.includes('nature.climate'))
 const two=interpretRc3(answers(q=>q.claimId==='world.common_policy'?2*q.key:q.claimId==='world.exit'?-q.key:null)).commitments.find(r=>r.id==='commitment-17')
 assert.equal(two.supportedDirection,0);assert(two.contraryScopes.includes('world.exit'))
})
test('a related candidate can describe a weak directional term without qualifying it',()=>{
 const pat=rc3CandidatePatterns.find(x=>x.id==='objective_value_pluralism')
 const m=new Map(pat.terms.map(t=>[t.id,t.direction]))
 const p=interpretRc3(answers(q=>m.has(q.claimId)?(q.claimId==='ethics.objectivity'&&q.key===-1?0:2*q.key*m.get(q.claimId)):null))
 const e=evaluatePatterns(p,[pat],true).evaluations[0]
 assert.equal(e.possible,true);assert.equal(e.qualified,false)
})
test('runtime bank exactly preserves frozen canonical wording and tags',async()=>{
 const {readFileSync}=await import('node:fs'),{createHash}=await import('node:crypto')
 const src=JSON.parse(readFileSync('docs/construct-study/rc2-canonical-mapping.json','utf8'))
 assert.equal(createHash('sha256').update(JSON.stringify(src)).digest('hex'),rc3Bank.sourceMapping)
 assert.deepEqual(rc3Bank.items,src.items.map(({slot,claimId,displayFamily,key,itemType,contextFamily,question,premise})=>({slot,claimId,displayFamily,key,itemType,contextFamily,question,premise})))
 assert.deepEqual(rc3Bank.scenarios,src.scenarios.map(({id,sourceFamily,options,direct,agenda})=>({id,sourceFamily,options,direct,agenda})))
})
