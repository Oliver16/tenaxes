// Store only owner-scoped recovery data so an account change cannot mix drafts.
export const UNSENT = 'polyaxis-d8-unsent:'
export const unsentPrefix = (owner: string) => UNSENT + owner + ':'
export const deviceKey = (owner: string) => 'polyaxis-d8-device:' + owner
const knownDraft = (owner: string) => 'polyaxis-d8-known-draft:' + owner
export const devicePreference = (owner: string) => 'polyaxis-d8-device-opt-in:' + owner

export function rememberSurveyDraft(owner: string) {
  try { window.localStorage.setItem(knownDraft(owner), '1') } catch { /* unavailable */ }
}

export function hadSurveyDraft(owner: string) {
  try { return window.localStorage.getItem(knownDraft(owner)) === '1' } catch { return false }
}

export function clearLocalSurvey(owner: string, removePreference = false) {
  try {
    const storage = window.localStorage
    storage.removeItem(deviceKey(owner))
    storage.removeItem(knownDraft(owner))
    if (removePreference) storage.removeItem(devicePreference(owner))
    for (const key of Object.keys(storage)) {
      if (key.startsWith(unsentPrefix(owner))) storage.removeItem(key)
    }
  } catch { /* storage unavailable */ }
}
