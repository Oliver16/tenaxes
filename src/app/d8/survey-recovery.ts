import { validateAnswers, type Answer, type Answers } from '@/lib/d8/bank'
import { deviceKey, devicePreference, dropUnsent, readUnsent, writeUnsent } from '@/lib/d8/browser-storage'
import { parseClosed, same, type Closed } from '@/lib/d8/closed'
import { otherCase } from './survey-path'

export const VERSION = '08.9'
export type Interaction = 'same-answer' | 'edit-first' | 'same-for-all'
export type Interactions = Record<string, Interaction>
/** Marks set here since the last save. Null means the mark was cleared. */
export type InteractionChanges = Record<string, Interaction | null>
export type Draft = {
  carried?: { slots: string[] }
  edition?: string
  orderIndex?: number
  answers: Answers
  interactions?: Interactions
  closed?: Closed
  revision: number
}
/** Without `to`, the answer was taken back so the question can be asked again. */
export type Change = { slot: string; to?: Answer; from?: Answer }
export type BackupRef = { key: string; raw: string }
type Backup = {
  edition?: string
  orderIndex?: number
  v: string
  rev: number
  at: number
  mine: Change[]
  check: [string, Answer][]
  interactions?: InteractionChanges
  closed?: Closed
}
type BrowserBackup = BackupRef & { at: number; mine: Change[]; interactions: InteractionChanges; closed: Closed }

const BACKUP_AGE = 30 * 24 * 3600 * 1000

function validOrder(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 128
}

function validLayout(edition: unknown, orderIndex: unknown) {
  if (edition === 'cases-2') return validOrder(orderIndex)
  return (edition === undefined || edition === 'cases-1') && orderIndex === undefined
}

/** Answers changed here since the last server confirmation. */
export function changes(from: Answers, to: Answers): Change[] {
  if (from === to) return []
  return [
    ...Object.keys(to).filter(k => !same(from[k], to[k])).map(k => ({ slot: k, to: to[k], from: from[k] })),
    // Routing drops closed follow-ups by itself. Only a paired case can be taken back while its question stays open.
    ...Object.keys(from).filter(k => to[k] === undefined && otherCase.has(k)).map(k => ({ slot: k, from: from[k] })),
  ]
}

export function interactionChanges(from: Interactions = {}, to: Interactions): InteractionChanges {
  return Object.fromEntries([...new Set([...Object.keys(from), ...Object.keys(to)])]
    .filter(slot => from[slot] !== to[slot]).map(slot => [slot, to[slot] ?? null]))
}

/** Keep only marks that still describe an answer: none without one, and no "same answer" where the two cases differ. */
export function trueInteractions(answers: Answers, marks: InteractionChanges): Interactions {
  return Object.fromEntries(Object.entries(marks).filter((entry): entry is [string, Interaction] => {
    const [slot, mark] = entry
    return mark !== null && answers[slot] !== undefined &&
      (mark !== 'same-answer' || same(answers[slot], answers[otherCase.get(slot) ?? slot]))
  }))
}

/** Marks after an edit. Answering by hand clears how the earlier answer was filled in. */
export function markEdit(marks: Interactions, slots: string[], interaction?: Interaction): Interactions {
  const next = { ...marks }
  for (const slot of slots) {
    if (interaction) next[slot] = interaction
    else if (next[slot] !== 'edit-first') delete next[slot]
  }
  return next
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
  const { answers: raw, edition, orderIndex, revision, interactions, carried, closed } = value as Draft
  if (!Number.isSafeInteger(revision) || revision < 0 || !validLayout(edition, orderIndex)) throw new Error('Invalid draft metadata')
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid draft answers')
  // Keep individual valid answers if an older draft contains an obsolete slot.
  const answers = (validateAnswers(raw, edition) ? raw : Object.fromEntries(
    Object.entries(raw).filter(([k, v]) => validateAnswers({ [k]: v }, edition)),
  )) as Answers
  return { answers, edition, orderIndex, revision, interactions: readInteractions(interactions, answers), closed: parseClosed(closed, edition, answers),
    ...(Array.isArray(carried?.slots) ? { carried: { slots: carried.slots } } : {}) }
}

/** Saving has stopped until the person acts: the survey changed version, the draft is gone, or the session ended. */
export type Blocked = null | 'version' | 'gone' | 'session'
export type Refusal = Exclude<Blocked, null> | 'conflict' | 'error'

/** Why the server refused a save. 412 means the request no longer comes from the account this page belongs to. */
export function refusal(status: number, message = ''): Refusal {
  if (status === 404) return 'gone'
  if (status === 412) return 'session'
  if (status === 409) return /refresh/i.test(message) ? 'version' : 'conflict'
  return 'error'
}

/** What to tell someone whose session ended on this page. */
export function sessionEndedText(unsent: 'browser' | 'page' | null) {
  return 'Your session ended. Sign in again to resume your account survey.' + (unsent
    ? ' Your latest answers have not been sent yet. ' + (unsent === 'browser' ? 'They are kept in this browser for up to 30 days and will be sent when you sign in.' : 'Keep this page open until you do, or they will be lost.')
    : '')
}

export function sameLayout(a: Draft, b: Draft) {
  return a.edition === b.edition && a.orderIndex === b.orderIndex
}

export function readBackups(owner: string, server: Draft) {
  const found: BrowserBackup[] = []
  let layout = server
  let missing = false
  try {
    const items = readUnsent(owner).flatMap(({ key, raw }) => {
      let backup: Backup | null
      try { backup = JSON.parse(raw) as Backup } catch { backup = null }
      if (!backup || backup.v !== VERSION || !Array.isArray(backup.mine) || !Array.isArray(backup.check) ||
          !Number.isSafeInteger(backup.rev) || backup.rev < 0 || !(Date.now() - backup.at < BACKUP_AGE) ||
          !validLayout(backup.edition, backup.orderIndex)) {
        dropUnsent(key)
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
      const mine = b.mine.filter(c => c && typeof c.slot === 'string' &&
        (c.to === undefined ? otherCase.has(c.slot) : validateAnswers({ [c.slot]: c.to }, b.edition)))
      const answers = { ...server.answers }
      for (const { slot, to } of mine) if (to !== undefined) answers[slot] = to
      const interactions: InteractionChanges = {
        ...Object.fromEntries(Object.entries(b.interactions ?? {}).filter(([, mark]) => mark === null)),
        ...readInteractions(b.interactions, answers),
      }
      found.push({ key, raw, at: b.at, mine, interactions, closed: parseClosed(b.closed, b.edition, {}) })
    }
  } catch { /* storage unavailable */ }
  return { draft: layout, found, missing }
}

export function writeBackup(key: string, stored: Draft, latest: Answers, interactions: Interactions, closed: Closed = {}): boolean {
  try {
    const mine = changes(stored.answers, latest)
    const marks = interactionChanges(stored.interactions, interactions)
    if (!mine.length && !Object.keys(marks).length) { dropUnsent(key); return true }
    const check = Object.entries(stored.answers).slice(-10)
    const b: Backup = {
      v: VERSION, edition: stored.edition, orderIndex: stored.orderIndex, rev: stored.revision,
      at: Date.now(), mine, check, interactions: marks, closed,
    }
    return writeUnsent(key, JSON.stringify(b))
  } catch { return false }
}

export const dropBackup = dropUnsent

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
