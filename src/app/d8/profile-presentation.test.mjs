import test from 'node:test'
import assert from 'node:assert/strict'
import {presentProfiles} from './profile-presentation.ts'
import {buildGenome, visiblePositions} from './genome-model.ts'
import {applicationReadings, applicationTopics} from './application-readings.ts'
import {applicationPrompts} from './application-prompts.ts'
import {topicsForEdition} from './profile-context.ts'
import {questions,route,validateAnswers} from '../../lib/d8/bank.ts'
import {case2Questions} from '../../lib/d8/survey-questions.ts'
import additions from '../../../d8_runtime/cases-2-additions.json' with {type:'json'}
import example from '../sample/example.json' with {type:'json'}

const score=(grade,support,oppose)=>({grade,kind:'profile',split:{support,oppose}})
test('comparison labels preserve the scored evidence and keep all profiles accessible',()=>{
  const rows={
    'CULT.10':score('qualified',[],[]),
    'AUTH.FAS':score('shared',['a'],['b','c']),
    'CULT.06':score('shared',['a','b'],['ancestry']),
    'ECON.03':{...score('shared',['600','608','610','611','613','617','620','623','624'].map(id=>'ECON.03.'+id),[]),policy:'Open competition for government is unconfirmed.'},
    other:score('qualified',['a','b'],['c']),
  }
  const copy=structuredClone(rows)
  const result=presentProfiles({'BE-13/Common/1':'irrelevant'},rows)
  assert.deepEqual(rows,copy)
  assert.equal(result['CULT.10'].grade,'scoped')
  assert.equal(result['AUTH.FAS'].grade,'hidden')
  assert.equal(result['CULT.06'].grade,'hidden')
  assert.equal(result['ECON.03'].grade,'shared')
  assert.match(result['ECON.03'].policy,/competitive elections.*constitutional reform.*Open competition/)
  assert.doesNotMatch(result['ECON.03'].policy,/democratic direction/)
  assert.deepEqual(result.other,rows.other)
  assert.deepEqual(Object.keys(result),Object.keys(rows))
})
test('two rules from one family cannot outvote two opposed families',()=>{
  const rows={'ECON.03':score('shared',['ECON.03.623','ECON.03.624'],['ECON.03.610','ECON.03.617'])}
  assert.equal(presentProfiles({},rows)['ECON.03'].grade,'hidden')
})
test('fictional sample takes a complete routed path and renders every band and profile',()=>{
  assert.ok(validateAnswers(example.answers))
  const r=route(example.answers)
  assert.equal(r.limited,false)
  assert.deepEqual(r.remaining,[])
  assert.deepEqual(r.used,example.answers)
  const {D,C}=buildGenome(example.answers,example.scores)
  assert.equal(D.chars.length,412)
  assert.equal(D.chr.length,18)
  assert.equal(Object.keys(C.people['01']).length,82)
  assert.equal(Object.keys(C.overlay).length,82)
})

test('the scoped injury finding cannot be mistaken for broad paternalism',()=>{
  const policy='You permit intervention for permanent injury and death even though you say welfare alone is generally insufficient.'
  const applied=score('scoped',[],['PAT.3'])
  const record={...applied,policy,applications:{[policy]:['S4.a/Common/1','S4.a/Cases/2','S4.a/Clarify/1']}}
  const scores={'AUTH.PAT':record}
  assert.equal(presentProfiles({},scores)['AUTH.PAT'].grade,'hidden')
  assert.equal(presentProfiles({},scores,'cases-1')['AUTH.PAT'].grade,'hidden')
  assert.equal(presentProfiles({},scores,'cases-2')['AUTH.PAT'],record)
  assert.equal(presentProfiles({}, {'AUTH.PAT':applied}, 'cases-2')['AUTH.PAT'].grade,'hidden')
})

test('application findings from the module edition stay private and use the routed edition',()=>{
  const answers={'NEW/home-buyers':'cap','NEW/face-cameras':'targeted','NEW/duty-own-government':'unjust',
    'NEW/duty-abusive-government':'lost','EC-02/Cases/1':['management'],'T8':'alternate_route','T12':'unsure',
    'S2.c/D07b/viewpoint':'sd','P7a':'sa','P7b':'sd'}
  const {D,C}=buildGenome(answers,example.scores,undefined,'cases-2')
  const applications=Object.values(D.people[0].applications).flat()
  const reading=slot=>applications.find(a=>a.slot===slot)?.text
  assert.match(reading('NEW/home-buyers'),/concentrated ownership/)
  assert.match(reading('NEW/face-cameras'),/time-limited search/)
  assert.match(reading('EC-02/Cases/1'),/executive control/)
  assert.equal(reading('T12'),undefined)
  assert.equal(C.questions['NEW/face-cameras'].stem,'Should the city use them?')
  assert.match(D.rv['01'].find(p=>p.id==='state-obligation-under-abuse').right.question,/jails its critics/)
  assert.match(D.rv['01'].find(p=>p.id==='protest-viewpoint-and-route').note,/route restriction/)
  assert.match(D.rv['01'].find(p=>p.id==='review-13').note,/You drew a line/)
  assert.equal(D.chars.length,412)
  assert.equal(Object.keys(C.people['01']).length,82)
  const share=visiblePositions(answers,'cases-2')
  assert.deepEqual(Object.keys(share).sort(),['positions','version'])
  assert.equal(Object.keys(share.positions).length,412)
  assert.deepEqual(share,visiblePositions({'S2.c/D07b/viewpoint':'sd','P7a':'sa','P7b':'sd'},'cases-2'))
  assert.deepEqual(applicationReadings(answers,'cases-1'),[])
})

test('each new item and each connected older slot has a live result reader',()=>{
  const topics=topicsForEdition('cases-2')
  for(const [slot,topic] of Object.entries(applicationTopics)) {
    const q=case2Questions[slot]
    assert.ok(q,slot)
    assert.ok(topics[topic].slots.includes(slot),slot)
    const answer=q.multi?[q.ids[0]]:q.ids[0]
    assert.ok(applicationReadings({[slot]:answer},'cases-2').some(a=>a.slot===slot),slot)
    assert.deepEqual(applicationReadings({[slot]:'skip'},'cases-2'),[])
  }
  for(const [slot,q] of Object.entries(additions)) for(const id of q.ids) {
    assert.ok(applicationReadings({[slot]:id},'cases-2').some(a=>a.slot===slot),slot+' '+id)
  }
  for (const prompt of applicationPrompts) for (const [slot,codes] of [[prompt.l,prompt.lc],[prompt.r,prompt.rc]]) {
    assert.ok(codes.every(code=>case2Questions[slot]?.ids.includes(code)),prompt.id+' '+slot)
  }
})

test('scored mirrors retain both original vignettes and their answer meanings',()=>{
  for (const slot of ['P2a','P2b','P6a','P6b','P7a','P7b']) {
    assert.equal(case2Questions[slot].stem,questions[slot].stem)
    assert.deepEqual(case2Questions[slot].ids,questions[slot].ids)
    assert.deepEqual(case2Questions[slot].options,questions[slot].options)
  }
  assert.equal(case2Questions['EC-02/D08b/title'].options.none,'No separate owner')
  const title='EC-02/D08b/title'
  assert.deepEqual(case2Questions[title].ids.filter(c=>!['working','private'].includes(c)),questions[title].ids)
  for (const slot of ['G4a.a/D07e/authority','CU-10/Common/1','S2.a/D07e/regeneration']) {
    assert.deepEqual(case2Questions[slot].ids,questions[slot].ids)
  }
})

import descriptions from './profile-descriptions.json' with {type:'json'}
import catalog from '../../lib/d8/catalog.json' with {type:'json'}
test('all profiles have their own two or three sentence explanation',()=>{
  assert.deepEqual(Object.keys(descriptions).sort(),Object.keys(catalog.names).sort())
  assert.equal(new Set(Object.values(descriptions)).size,82)
  for(const [id,text] of Object.entries(descriptions)){
    assert.match(text,/^(?:[^.!?]+[.!?]){2,3}$/,id)
  }
})
test('shared authority qualifies both mechanisms without changing saved evidence',()=>{
  const rd=score('full',['RD.1','RD.2'],[])
  const dd=score('full',['DD.1','DD.2'],[])
  const raw={'AUTH.RD':rd,'AUTH.DD':dd}
  for(const law of ['some_binding','concurrent']){
    const result=presentProfiles({'G5.a/Common/1':law},raw)
    for(const id of Object.keys(raw)){
      assert.equal(result[id].grade,'qualified')
      assert.match(result[id].policy,/legislators/)
      assert.equal(raw[id].grade,'full')
      assert.deepEqual(result[id].split,raw[id].split)
    }
  }
  const rep=score('full',['RD.1','RD.2','RD.3'],[])
  for(const law of ['representatives','advisory']){
    assert.equal(presentProfiles({'G5.a/Common/1':law},{'AUTH.RD':rep})['AUTH.RD'].grade,'full')
  }
  assert.equal(presentProfiles({'G5.a/Common/1':'binding'},raw)['AUTH.DD'].grade,'full')
  assert.equal(presentProfiles({},raw)['AUTH.RD'].grade,'qualified')
  for(const grade of ['qualified','shared','hidden','scoped']){
    const original=score(grade,['DD.1'],[])
    assert.equal(presentProfiles({'G5.a/Common/1':'some_binding'},{'AUTH.DD':original})['AUTH.DD'].grade,grade)
  }
})
