import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signInChanged } from './auth-change.ts'

test('coming back to a tab is not a new sign-in', () => {
  assert.equal(signInChanged('a', 'a'), false)
  assert.equal(signInChanged(null, null), false)
})
test('the first notice, signing in, signing out and switching accounts all count', () => {
  for (const [known, next] of [[undefined, 'a'], [undefined, null], [null, 'a'], ['a', null], ['a', 'b']])
    assert.equal(signInChanged(known, next), true)
})
