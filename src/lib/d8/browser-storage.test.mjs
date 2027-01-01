import assert from 'node:assert/strict'
import test from 'node:test'
import { clearLocalSurvey, dropUnsent, endLocalSession, forgetSignOut, noteSignOut, readUnsent, unsentPlace, unsentPrefix, writeUnsent } from './browser-storage.ts'

function browser({ full = false } = {}) {
  const localStorage = {}
  for (const [method, value] of Object.entries({
    setItem(key, raw) { if (full) throw new Error('QuotaExceededError'); localStorage[key] = raw },
    getItem(key) { return localStorage[key] ?? null },
    removeItem(key) { delete localStorage[key] },
  })) Object.defineProperty(localStorage, method, { value })
  globalThis.window = { localStorage }
  return localStorage
}
const key = owner => unsentPrefix(owner) + 'x'

test('an expired session keeps that account’s unsent answers, and a chosen sign-out clears them', () => {
  const storage = browser()
  writeUnsent(key('one'), 'answers')
  writeUnsent(key('two'), 'other')
  assert.equal(endLocalSession('one'), false)
  assert.deepEqual(readUnsent('one'), [{ key: key('one'), raw: 'answers' }])
  // Nothing opts the person in to the full copy.
  assert.deepEqual(Object.keys(storage).sort(), [key('one'), key('two')].sort())

  noteSignOut('one')
  assert.equal(endLocalSession('one'), true)
  assert.equal(endLocalSession('one'), true, 'a second tab hears the same sign-out')
  assert.deepEqual(readUnsent('one'), [])
  assert.deepEqual(readUnsent('two'), [{ key: key('two'), raw: 'other' }])
  forgetSignOut('one')
  assert.equal(endLocalSession('one'), false)
})

test('an old sign-out does not make a later expiry look chosen', t => {
  browser()
  noteSignOut('one')
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 60000 })
  assert.equal(endLocalSession('one'), false)
})

test('unsent answers stay on the page when the browser refuses storage', () => {
  browser({ full: true })
  assert.equal(writeUnsent(key('one'), 'answers'), false)
  assert.equal(unsentPlace('one'), 'page')
  assert.equal(unsentPlace('two'), null)
  assert.deepEqual(readUnsent('one'), [{ key: key('one'), raw: 'answers' }])
  dropUnsent(key('one'), 'newer answers')
  assert.equal(readUnsent('one').length, 1)
  clearLocalSurvey('one')
  assert.equal(unsentPlace('one'), null)
})
