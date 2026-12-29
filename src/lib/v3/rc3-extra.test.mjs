import test from 'node:test'
import assert from 'node:assert/strict'
import {buildRc3AnalysisContext} from './rc3-analysis-context.ts'
import {rc3People,comparableHistoricalItems} from './rc3-people.ts'
import {rc3Bank} from './rc3-profile.ts'
test('RC3 AI context preserves unsure, skip, neutral and unanswered; no old fit scores',()=>{
  const [a,b,c,d]=rc3Bank.items
  const ctx=buildRc3AnalysisContext({[a.slot]:null,[b.slot]:'skip',[c.slot]:0},{},'test')
  assert.deepEqual(ctx.questions.slice(0,4).map(x=>x.answer),[null,'skip',0,'unanswered'])
  assert.equal(ctx.commitments.length,37)
  assert.equal(ctx.priorities.length,0)
})
test('historical issue comparisons exclude changed questions, missing responses and unsupported estimates',()=>{
  const items=new Set(comparableHistoricalItems.map(q=>q.slot))
  assert.equal(items.size,36)
  assert.deepEqual(rc3People({}),[])
  const people=rc3People(Object.fromEntries(rc3Bank.items.map(q=>[q.slot,1])))
  assert(people.length>0)
  for(const p of people){
    assert(p.pairs.every(q=>items.has(q.id)&&p.evidence.some(s=>Object.hasOwn(s.answers,q.id))))
    assert.equal(p.same+p.opposed+p.neutral,p.pairs.length)
    assert(p.pairs.length>=5&&p.dimensions>=3&&p.sources>=2)
  }
})

test('sample priority extension contains all 48 exact scheduled choices, distinct from frozen ordinary panel',async()=>{
  const {rc3PrioritySchedule,RC3_REVISION,RC3_PRIORITY_WORDING}=await import('./rc3-profile.ts')
  const {readFileSync}=await import('node:fs')
  const fixture=JSON.parse(readFileSync('src/lib/v3/rc3-sample-priorities-v2.json','utf8').replace(/^\uFEFF/,''))
  assert.equal(fixture.revision,RC3_REVISION)
  assert.equal(fixture.priorityWording,RC3_PRIORITY_WORDING)
  assert.deepEqual(Object.keys(fixture.responses).sort(),rc3PrioritySchedule(fixture.seed).map(p=>p.id).sort())
  for(const r of Object.values(fixture.responses))assert([-2,-1,0,1,2,null,'skip','onlyA','onlyB','reject'].includes(r.answer)&&r.reason)
})

test('people rankings are capped at five and exclude limited or zero-direction comparisons; roster includes 500 distinct people',async()=>{
  const {rc3People,rc3PeopleGroups,rc3PeopleRoster}=await import('./rc3-people.ts')
  assert.equal(new Set(rc3PeopleRoster.map(p=>p.name)).size,500)
  const all=rc3People(Object.fromEntries(rc3Bank.items.map(q=>[q.slot,1])),true)
  const {shared,opposing}=rc3PeopleGroups(all)
  assert(shared.length<=5&&opposing.length<=5)
  assert(shared.every(p=>p.eligible&&p.same>0))
  assert(opposing.every(p=>p.eligible&&p.opposed>0))
  assert(shared.every((p,i)=>i===0||shared[i-1].same>=p.same))
  assert(opposing.every((p,i)=>i===0||opposing[i-1].opposed>=p.opposed))
})

test('dimension summary excludes distinct content and flags opposed factor directions',async()=>{
  const {interpretRc3,rc3DimensionSummary}=await import('./rc3-profile.ts')
  const items=rc3Bank.items.filter(q=>q.displayFamily==='C9')
  const answers=Object.fromEntries(items.map(q=>[q.slot,q.key*(q.claimId==='nature.intrinsic'?2:-2)]))
  const profile=interpretRc3(answers)
  const s=rc3DimensionSummary('C9',answers,profile)
  assert.equal(s.score,1)
  assert.equal(s.separate,3)
  assert.equal(s.total,items.filter(q=>q.claimId==='nature.intrinsic').length)
  assert.equal(rc3DimensionSummary('C9',{},interpretRc3({})).score,null)
  const c1=Object.fromEntries(rc3Bank.items.filter(q=>q.displayFamily==='C1').map(q=>[q.slot,q.key*(q.claimId==='econ.ownership'?-2:2)]))
  assert.equal(rc3DimensionSummary('C1',c1,interpretRc3(c1)).mixed,true)
})

test('conflicts prioritize contextual priority changes then established competing views',async()=>{
  const {rc3ConflictOrder}=await import('./rc3-profile.ts')
  const direct=(source,normalized,bothBacked=false)=>({source,id:'D'+source,kind:'direct',normalized,bothBacked})
  const agenda=(source,normalized)=>({source,id:'A'+source,kind:'agenda',normalized})
  const rows=[direct('D',null),direct('B',1,true),direct('C',2),agenda('C',-1),direct('A',1,true),agenda('A',-1),direct('E',2)]
  assert.deepEqual(rc3ConflictOrder(rows).map(g=>g.d.source),['A','C','B','E','D'])
  assert.equal(rc3ConflictOrder(rows,true)[0].rank,1)
})

test('RC3 alignment requires comparable coverage and signal, and preserves a full pole flip',async()=>{
  const {interpretRc3,rc3Alignment}=await import('./rc3-profile.ts')
  assert.equal(rc3Alignment(interpretRc3({}),{}).rating,null)
  const neutral=Object.fromEntries(rc3Bank.items.map(q=>[q.slot,0]))
  assert.equal(rc3Alignment(interpretRc3(neutral),neutral).rating,null)
  const aligned=Object.fromEntries(rc3Bank.items.map(q=>[q.slot,q.key*2]))
  assert.equal(rc3Alignment(interpretRc3(aligned),aligned).rating,100)
  const flipped=Object.fromEntries(rc3Bank.items.map(q=>[q.slot,q.key*(q.itemType==='conceptual'?2:-2)]))
  assert.equal(rc3Alignment(interpretRc3(flipped),flipped).rating,0)
})

test('all 48 priority pairs have unique general prompts; concrete prompts and option identities remain intact',async()=>{
  const {rc3PrioritySchedule}=await import('./rc3-profile.ts')
  const {readFileSync}=await import('node:fs')
  const stems=JSON.parse(readFileSync('src/lib/v3/rc3-agenda-stems.json','utf8'))
  const options=JSON.parse(readFileSync('src/lib/v3/rc3-agenda-options.json','utf8'))
  const ids=rc3Bank.scenarios.map(s=>s.id).sort()
  assert.deepEqual(Object.keys(stems).sort(),ids)
  assert.deepEqual(Object.keys(options).sort(),ids)
  assert.equal(new Set(Object.values(stems)).size,48)
  for(let i=0;i<20;i++)for(const p of rc3PrioritySchedule('words-'+i)){
    const s=rc3Bank.scenarios.find(s=>s.id===p.source)
    const expected=p.kind==='agenda'?options[s.id]:s.direct
    assert.equal(p.stem,p.kind==='agenda'?stems[s.id]:s.direct.stem)
    assert.equal(p.left,p.reversed?expected.right:expected.left)
    assert.equal(p.right,p.reversed?expected.left:expected.right)
  }
})
