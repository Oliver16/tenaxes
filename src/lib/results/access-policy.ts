export const privateResultId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export type ResultAccessRow = { session_id: string; user_id: string|null; legacy_result_access: boolean }
export type AccessMode = 'account'|'browser'|'legacy'
export function resultAccessMode(row: ResultAccessRow, verifiedUserId: string|null, browserProof: boolean): AccessMode|null {
  if (!privateResultId.test(row.session_id)) return null
  // An account-owned row cannot be opened with an old cookie or UUID.
  if (row.user_id !== null) return row.user_id === verifiedUserId ? 'account' : null
  if (browserProof) return 'browser'
  // One-time grandfathering: old anonymous URLs were bearer capabilities.
  return row.legacy_result_access === true ? 'legacy' : null
}
