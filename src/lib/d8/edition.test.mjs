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
