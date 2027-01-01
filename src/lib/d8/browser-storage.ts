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

const chosenSignOut = (owner: string) => 'polyaxis-d8-signed-out:' + owner
export const SIGN_OUT_WINDOW = 15000

/** Every open tab hears that a session ended, but only the tab with the button knows that someone asked for it. */
export function noteSignOut(owner: string) {
  try { window.localStorage.setItem(chosenSignOut(owner), String(Date.now())) } catch { /* unavailable */ }
}

export function forgetSignOut(owner: string) {
  try { window.localStorage.removeItem(chosenSignOut(owner)) } catch { /* unavailable */ }
}

/**
 * A session ended. Clear this account's answers only when the person signed out. If the session expired, keep what was
 * not sent yet, under the same account, for the next sign-in. Returns whether the person signed out.
 */
export function endLocalSession(owner: string): boolean {
  let chosen = false
  try {
    const age = Date.now() - Number(window.localStorage.getItem(chosenSignOut(owner)) ?? NaN)
    chosen = age >= 0 && age < SIGN_OUT_WINDOW
  } catch { /* unavailable */ }
  if (chosen) clearLocalSurvey(owner, true)
  return chosen
}

// When the browser refuses storage, unsent answers are held here until the page closes.
const memory = new Map<string, string>()

/** Returns false when the entry will not outlive this page. */
export function writeUnsent(key: string, raw: string): boolean {
  try {
    window.localStorage.setItem(key, raw)
    memory.delete(key)
    return true
  } catch {
    memory.set(key, raw)
    return false
  }
}

export function readUnsent(owner: string): { key: string; raw: string }[] {
  const prefix = unsentPrefix(owner)
  const entries = new Map<string, string>()
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(prefix)) entries.set(key, window.localStorage.getItem(key) ?? '')
    }
  } catch { /* unavailable */ }
  for (const [key, raw] of memory) if (key.startsWith(prefix)) entries.set(key, raw)
  return [...entries].map(([key, raw]) => ({ key, raw }))
}

/** Where this account's unsent answers are: kept in the browser, only on this page, or nowhere. */
export function unsentPlace(owner: string): 'browser' | 'page' | null {
  const entries = readUnsent(owner)
  return !entries.length ? null : entries.some(({ key }) => memory.has(key)) ? 'page' : 'browser'
}

export function dropUnsent(key: string, raw?: string) {
  if (raw === undefined || memory.get(key) === raw) memory.delete(key)
  try { if (raw === undefined || window.localStorage.getItem(key) === raw) window.localStorage.removeItem(key) } catch { /* unavailable */ }
}

export function clearLocalSurvey(owner: string, removePreference = false) {
  for (const key of [...memory.keys()]) if (key.startsWith(unsentPrefix(owner))) memory.delete(key)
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
