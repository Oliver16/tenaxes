import test from 'node:test'
import assert from 'node:assert/strict'
import {empty, sum, tally, difference} from './item-stats.ts'
import {aggregateByDay,computeFlavorPopularity} from './analytics-utils.ts'

test('skip tracking never infers skips from old blanks, neutral or unsure',()=>{
  const items = new Map([['v/1',empty()],['v/2',empty()],['other/1',empty()]])
  tally(items,{bank_version:'v',responses:{1:null},skipped_ids:null})
  tally(items,{bank_version:'v',responses:{1:0},skipped_ids:[2]})
  tally(items,{bank_version:'v',responses:{1:-2,2:null},skipped_ids:[]})
  assert.deepEqual(items.get('other/1'),empty())
  assert.deepEqual(items.get('v/2'),{n:2,unsure:1,skipped:1,neutral:0,tracked:2})
  assert.deepEqual(sum([...items.values()]),{n:5,unsure:2,skipped:1,neutral:1,tracked:4})
})

test('UTC buckets include today exactly once and ranking counts first matches only',()=>{
  const days=aggregateByDay([{created_at:'2026-01-01T00:01:00Z'}],new Date('2026-01-01T01:00:00Z'))
  assert.equal(days.length,30)
  assert.deepEqual(days.at(-1),{date:'2026-01-01',count:1})
  assert.deepEqual(computeFlavorPopularity([{top_flavors:[{name:'A',affinity:92},{name:'B',affinity:81}]}]),[{flavor_name:'A',count:1,avg_affinity:92}])
})

test('UTC windows and leave-one-group-out comparisons use eligible denominators',()=>{
  const item={...empty(),week:empty(),month:empty()}
  const items=new Map([['v/1',item]])
  for(const d of [6,7,29,30]) tally(items,{bank_version:'v',responses:{},skipped_ids:[1]},d)
  assert.equal(item.week.n,1)
  assert.equal(item.month.skipped,3)
  assert.equal(item.tracked,4)
  assert.equal(difference(item,{...item,n:100,tracked:8,skipped:5},'skipped'),75)
  assert.equal(difference(item,item,'unsure'),null)
})
