import test from 'node:test'
import assert from 'node:assert/strict'
import { editionName, newestFirst, resultHistory } from './result-history.ts'
import { newest } from './editions.ts'

const old = { id:'old', date:'2026-12-31T19:48:22-05:00', edition:null, guest:false }
const latest = { ...old, id:'latest', edition:newest, date:'2027-01-01T19:34:38-05:00' }
const guest = { ...latest, guest:true, id:'guest', date:'2027-01-02T20:00:00Z' }
const history = { signedIn:true, records:[old,guest,latest], accountDraft:{revision:5,edition:newest}, guestDraft:null }

test('an old link points to the newest completed account result without switching the selected result', () => {
  const v = resultHistory(history,old.id)
  assert.equal(v.selected,old)
  assert.equal(v.latest,latest)
  assert.equal(v.currentEdition,latest)
  assert.equal(v.draft,history.accountDraft)
  assert.equal(editionName(null),'Original edition')
  assert.equal(editionName('unrecognized'),'Unknown edition')
})
test('latest submission and current survey edition are independent', () => {
  const edit = {...guest,id:'edit',guest:false,edition:null}
  const v = resultHistory({...history, records:[...history.records,edit]},edit.id)
  assert.equal(v.latest,edit)
  assert.equal(v.currentEdition,latest)
  assert.equal(resultHistory(history,'deleted'),null)
  assert.equal(resultHistory({...history,records:[old,guest]},old.id).currentEdition,undefined)
})
test('guest and account histories stay separate, including drafts and repeated submissions', () => {
  const again = {...guest,guest:false,id:'again'}
  const h = {...history, records:[...history.records,again]}
  assert.equal(resultHistory(h,latest.id).currentEdition,again)
  assert.equal(resultHistory(h,guest.id).latest,guest)
  assert.equal(resultHistory({...h,signedIn:false},guest.id).draft,null)
  assert.deepEqual(newestFirst(history.records),[guest,latest,old])
  assert.equal(history.records[0],old)
})
