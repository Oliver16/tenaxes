import test from 'node:test'
import assert from 'node:assert/strict'
import {presentProfiles} from './profile-presentation.ts'
import {buildGenome} from './genome-model.ts'
import {route,validateAnswers} from '../../lib/d8/bank.ts'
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
