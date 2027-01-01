import assert from 'node:assert/strict'
import test, { mock } from 'node:test'

const server = { owner: true, save: async () => null }
mock.module(new URL('../../lib/d8/storage.ts', import.meta.url), { namedExports: {
  sameDraftOwner: async () => server.owner, fetchProgress: async () => null, saveProgress: (...a) => server.save(...a),
  clearProgress: async () => true, hasPotentialDraft: async () => true,
} })
process.env.D8_MODE = 'live'
const { PUT } = await import('../api/d8/progress/route.ts')
const { refusal, sessionEndedText } = await import('./survey-recovery.ts')

async function save(body = {}) {
  const response = await PUT(new Request('https://x.test/api/d8/progress', {
    method: 'PUT', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ version: '08.9', edition: 'cases-2', orderIndex: 0, revision: 1, answers: {}, ...body }),
  }))
  return [response.status, (await response.json()).error]
}

test('a save refused because the session ended is not called a survey update', async () => {
  server.owner = false
  assert.equal(refusal(...await save()), 'session')
  server.owner = true
  assert.match(sessionEndedText('browser'), /^Your session ended\. Sign in again.*kept in this browser for up to 30 days and will be sent when you sign in\.$/)
  assert.match(sessionEndedText('page'), /Keep this page open/)
  assert.doesNotMatch(sessionEndedText(null), /not been sent/)
})

test('a page from an older survey version is told the survey was updated', async () => {
  assert.equal(refusal(...await save({ version: '08.8' })), 'version')
  assert.equal(refusal(...await save({ edition: 'cases-9' })), 'version')
  assert.equal(refusal(...await save()), 'conflict', 'another tab saving first is neither')
})

test('a server fault is neither, and is tried again', async () => {
  server.save = async () => { throw new Error('database') }
  assert.equal(refusal(...await save()), 'error')
  assert.equal(refusal(500), 'error')
  assert.equal(refusal(404, 'Not available'), 'gone')
})
