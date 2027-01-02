import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as file from './robots.ts'
const robots=file.default?.default??file.default
test('preview fetchers can read a posted link, and everyone else is kept out of it',()=>{
  const {rules}=robots()
  const everyone=rules.find(r=>r.userAgent==='*'), previews=rules.find(r=>r.userAgent.includes('Twitterbot'))
  for(const path of ['/d8/g/','/d8/r/'])assert(everyone.disallow.includes(path)&&previews.allow.includes(path))
  assert(previews.userAgent.includes('facebookexternalhit'))
  assert(!previews.disallow.includes('/d8/g/'))
  for(const rule of rules)for(const path of ['/api/','/admin/','/auth/','/d8/results/'])assert(rule.disallow.includes(path))
})
