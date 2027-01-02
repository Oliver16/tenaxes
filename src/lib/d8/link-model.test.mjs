import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readCode,showCode} from './link-model.ts'
import {parseInvite} from './genome.ts'
const code='K7QM4TXR9WBP'
test('a code is read however it was typed or sent',()=>{
  assert.equal(showCode(code),'K7QM-4TXR-9WBP')
  for(const text of [code,'K7QM-4TXR-9WBP',' k7qm 4txr 9wbp ','k7qm4txr9wbp','My code is K7QM-4TXR-9WBP. Paste it in.'])assert.equal(readCode(text),code,text)
  assert.equal(readCode('o1il-4txr-9wbp'),'01114TXR9WBP','look-alike letters are read as the digits they stand for')
})
test('other text is not a code',()=>{
  for(const text of ['','hello','K7QM-4TXR','K7QM-4TXR-9WBP-1234','K7QU-4TXR-9WBP','hi there some words of text here'])assert.equal(readCode(text),null,text)
})
test('links are still read, and never mistaken for codes',()=>{
  const token='a1b2'.repeat(16), site='https://polyaxis.org'
  for(const path of ['/d8/r/','/d8/g/'])assert.equal(parseInvite(site+path+token,site),token)
  assert.equal(parseInvite(token,site),token)
  assert.equal(parseInvite('K7QM-4TXR-9WBP',site),code)
  assert.equal(parseInvite('https://example.com/d8/r/'+token,site),null)
})
