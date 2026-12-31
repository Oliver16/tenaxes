import assert from 'node:assert/strict'
import { test } from 'node:test'

const mod = await import('./auth-recovery.ts')
const { hasRecoveryVerifier } = mod.default ?? mod
const project = 'https://example.supabase.co'
const key = 'sb-example-auth-token-code-verifier'
const verifier = 'v'.repeat(56)
const encoded = value => 'base64-' + Buffer.from(JSON.stringify(value)).toString('base64url')

test('recovery fallback recognizes the current project recovery verifier', () => {
  assert.equal(hasRecoveryVerifier(project, name => name === key ? encoded(verifier + '/PASSWORD_RECOVERY') : undefined), true)
  assert.equal(hasRecoveryVerifier(project, name => name === key ? JSON.stringify(verifier + '/recovery') : undefined), true)
})

test('recovery fallback ignores ordinary auth and invalid cookies', () => {
  assert.equal(hasRecoveryVerifier(project, () => encoded(verifier)), false)
  assert.equal(hasRecoveryVerifier(project, () => encoded(verifier + '/signup')), false)
  assert.equal(hasRecoveryVerifier(project, () => 'base64-!!!'), false)
  assert.equal(hasRecoveryVerifier(project, name => name === 'sb-other-auth-token-code-verifier' ? encoded(verifier + '/PASSWORD_RECOVERY') : undefined), false)
})
