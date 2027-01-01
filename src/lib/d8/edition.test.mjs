import { test } from 'node:test'
import assert from 'node:assert/strict'
import { comparisonVersion, COMPARISON_VERSION } from '../../app/d8/genome-model.ts'
import { validGenome, snapshot, unpack } from './genome.ts'
import { validPresentation } from './edition.ts'

test('visible shares distinguish all editions and never carry private metadata', () => {
  const keys=new Set()
  for(const edition of [undefined,'cases-1','cases-2']){
    const projection=snapshot({},edition)
    assert.equal(validGenome(projection),true)
    assert.equal(projection.version,comparisonVersion(edition))
    assert.deepEqual(Object.keys(projection),['version','positions'])
    assert.equal(Object.keys(projection.positions).length,412)
    keys.add(projection.version)
    const legacy={version:'08.9', key:COMPARISON_VERSION, bands:projection.positions}
    assert.equal(unpack(legacy,{edition:edition??null}).version,projection.version)
    assert.notEqual(unpack(legacy).version,projection.version)
    assert.equal(unpack({...legacy,key:'unknown'}),null)
  }
  assert.equal(keys.size,3)
})
test('the module order is required and historical drafts may not acquire it',()=>{
  assert.equal(validPresentation('cases-2',undefined,{}),false)
  assert.equal(validPresentation('cases-2',127,{'N1':'same-answer'}),true)
  assert.equal(validPresentation('cases-2',1,{'N1':'arbitrary text'}),false)
  assert.equal(validPresentation('cases-1',0,undefined),false)
  assert.equal(validPresentation(undefined,undefined,undefined),true)
})

test('worker-managed factory keeps private title choices distinct in private and shared results', async()=>{
  const {buildGenome,personFromPositions}=await import('../../app/d8/genome-model.ts')
  const {validateAnswers}=await import('./bank.ts')
  const {case2Questions}=await import('./survey-questions.ts')
  const slot='EC-02/D08b/title', band='EC-02~3'
  for(const choice of ['working','private','investors','workers']){
    const a={[slot]:choice}
    assert.ok(validateAnswers(a,'cases-2'))
    const snap=snapshot(a,'cases-2')
    assert.ok(validGenome(snap))
    assert.equal(snap.positions[band],choice)
    const {D}=buildGenome(a,{},undefined,'cases-2')
    const i=D.chars.findIndex(x=>x.id===band)
    assert.deepEqual(personFromPositions(snap,'Friend').ps[i],D.people[0].ps[i])
    assert.equal(D.chars[i].pos.labels[D.people[0].ps[i][0]],case2Questions[slot].options[choice])
    if(['working','private'].includes(choice)){
      assert.equal(validateAnswers(a,'cases-1'),false)
      assert.equal(validGenome({...snap,version:comparisonVersion('cases-1')}),false)
    }
  }
})
