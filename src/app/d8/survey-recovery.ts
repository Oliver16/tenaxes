import { validateAnswers, type Answer, type Answers } from '@/lib/d8/bank'
import { deviceKey, devicePreference, unsentPrefix } from '@/lib/d8/browser-storage'

export const VERSION = '08.9'
export type Interaction = 'same-answer' | 'edit-first' | 'same-for-all'
export type Interactions = Record<string, Interaction>
export type Draft = {
  carried?: { slots: string[] }
  edition?: string
  orderIndex?: number
  answers: Answers
  interactions?: Interactions
  revision: number
}
export type Change = { slot: string; to: Answer; from?: Answer }
export type BackupRef = { key: string; raw: string }
type Backup = {
  edition?: string
  orderIndex?: number
  v: string
  rev: number
  at: number
  mine: Change[]
  check: [string, Answer][]
  interactions?: Interactions
}
type BrowserBackup = BackupRef & { at: number; mine: Change[]; interactions: Interactions }

const BACKUP_AGE = 30 * 24 * 3600 * 1000

function validOrder(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 128
}

function validLayout(edition: unknown, orderIndex: unknown) {
  if (edition === 'cases-2') return validOrder(orderIndex)
  return (edition === undefined || edition === 'cases-1') && orderIndex === undefined
}

export function same(a: Answer | undefined, b: Answer | undefined): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every(x => b.includes(x))
  return a === b
}

/** Answers changed here since the last server confirmation. */
export function changes(from: Answers, to: Answers): Change[] {
  if (from === to) return []
  return Object.keys(to).filter(k => !same(from[k], to[k])).map(k => ({ slot: k, to: to[k], from: from[k] }))
}

function validInteraction(value: unknown): value is Interaction {
  return value === 'same-answer' || value === 'edit-first' || value === 'same-for-all'
}

function readInteractions(raw: unknown, answers: Answers): Interactions {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(Object.entries(raw).filter(([slot, value]) =>
    Object.prototype.hasOwnProperty.call(answers, slot) && validInteraction(value)))
}

export function parseDraft(value: unknown): Draft {
  if (!value || typeof value !== 'object') throw new Error('Invalid draft')
  const { answers: raw, edition, orderIndex, revision, interactions, carried } = value as Draft
  if (!Number.isSafeInteger(revision) || revision < 0 || !validLayout(edition, orderIndex)) throw new Error('Invalid draft metadata')
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid draft answers')
  // Keep individual valid answers if an older draft contains an obsolete slot.
  const answers = (validateAnswers(raw, edition) ? raw : Object.fromEntries(
    Object.entries(raw).filter(([k, v]) => validateAnswers({ [k]: v }, edition)),
  )) as Answers
  return { answers, edition, orderIndex, revision, interactions: readInteractions(interactions, answers),
    ...(Array.isArray(carried?.slots) ? { carried: { slots: carried.slots } } : {}) }
}

export function sameLayout(a: Draft, b: Draft) {
  return a.edition === b.edition && a.orderIndex === b.orderIndex
}

export function readBackups(owner: string, server: Draft) {
  const found: BrowserBackup[] = []
  const prefix = unsentPrefix(owner)
  let layout = server
  let missing = false
  try {
    const items = Object.keys(window.localStorage).filter(k => k.startsWith(prefix)).flatMap(key => {
      const raw = window.localStorage.getItem(key) ?? ''
      let backup: Backup | null
      try { backup = JSON.parse(raw) as Backup } catch { backup = null }
      if (!backup || backup.v !== VERSION || !Array.isArray(backup.mine) || !Array.isArray(backup.check) ||
          !Number.isSafeInteger(backup.rev) || backup.rev < 0 || !(Date.now() - backup.at < BACKUP_AGE) ||
          !validLayout(backup.edition, backup.orderIndex)) {
        window.localStorage.removeItem(key)
        return []
      }
      return [{ key, raw, backup }]
    }).sort((a, b) => a.backup.at - b.backup.at)
    const started = !server.revision ? items.find(({ backup }) => backup.rev === 0)?.backup : undefined
    if (started) layout = { ...server, edition: started.edition, orderIndex: started.orderIndex }
    for (const { key, raw, backup: b } of items) {
      if (!server.revision && b.rev > 0) { missing = true; continue }
      const fits = b.check.filter(entry => Array.isArray(entry) && same(server.answers[entry[0]], entry[1])).length
      // A first-save conflict can assign a different order to the same edition.
      if (b.edition !== layout.edition || (b.rev > 0 && b.orderIndex !== layout.orderIndex)) continue
      if (b.rev > server.revision || fits < b.check.length * 0.6) continue
      const mine = b.mine.filter(c => c && typeof c.slot === 'string' && validateAnswers({ [c.slot]: c.to }, b.edition))
      const interactions = readInteractions(b.interactions, {
        ...server.answers, ...Object.fromEntries(mine.map(({ slot, to }) => [slot, to])),
      })
      found.push({ key, raw, at: b.at, mine, interactions })
    }
  } catch { /* storage unavailable */ }
  return { draft: layout, found, missing }
}

export function writeBackup(key: string, stored: Draft, latest: Answers, interactions: Interactions): boolean {
  try {
    const mine = changes(stored.answers, latest)
    const marks = Object.fromEntries(Object.entries(interactions).filter(([slot, mark]) => stored.interactions?.[slot] !== mark))
    if (!mine.length && !Object.keys(marks).length) { window.localStorage.removeItem(key); return true }
    const check = Object.entries(stored.answers).slice(-10)
    const b: Backup = {
      v: VERSION, edition: stored.edition, orderIndex: stored.orderIndex, rev: stored.revision,
      at: Date.now(), mine, check, interactions: marks,
    }
    window.localStorage.setItem(key, JSON.stringify(b))
    return true
  } catch { return false }
}

export function dropBackup(key: string, raw?: string) {
  try { if (raw === undefined || window.localStorage.getItem(key) === raw) window.localStorage.removeItem(key) } catch { /* unavailable */ }
}

export function optedIn(owner: string): boolean {
  try { return window.localStorage.getItem(devicePreference(owner)) === '1' } catch { return false }
}

export function readDeviceCopy(owner: string): Draft | null {
  if (!optedIn(owner)) return null
  try {
    const copy = JSON.parse(window.localStorage.getItem(deviceKey(owner)) ?? 'null')
    if (!copy || copy.v !== VERSION || !(Date.now() - copy.at < BACKUP_AGE)) return null
    const draft = parseDraft(copy)
    return Object.keys(draft.answers).length ? draft : null
  } catch { return null }
}

export function writeDeviceCopy(owner: string, draft: Draft) {
  try {
    window.localStorage.setItem(deviceKey(owner), JSON.stringify({ ...draft, v: VERSION, at: Date.now() }))
    return true
  } catch { return false }
}
