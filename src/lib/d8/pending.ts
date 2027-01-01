// Malformed or orphaned backups must never lock an account out. The survey
// owns recovery and cleanup. Checking for a pending save deletes nothing.
export function pendingAnswers(owner: string, revision?: number) {
  try {
    return Object.keys(localStorage).some(key => {
      if (!key.startsWith('polyaxis-d8-unsent:' + owner + ':')) return false
      try {
        const b = JSON.parse(localStorage.getItem(key) ?? 'null')
        return b?.v === '08.9' && Number.isSafeInteger(b.rev) && b.rev >= 0 &&
          (revision === undefined || b.rev <= revision) && Number.isFinite(b.at) &&
          Date.now() - b.at < 30 * 86400000 && Array.isArray(b.check) && Array.isArray(b.mine) &&
          b.mine.some((m: { slot?: string }) => typeof m?.slot === 'string')
      } catch { return false }
    })
  } catch { return false }
}
