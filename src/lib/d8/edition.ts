import { editions, newest, type Edition, type EditionKey } from './editions'

export { newest }
/** The registry key of a saved edition marker, or null for a marker this code does not know. */
export function editionKey(edition: unknown): EditionKey | null {
  if (edition === undefined) return 'original'
  return typeof edition === 'string' && edition !== 'original' && Object.prototype.hasOwnProperty.call(editions, edition)
    ? edition as EditionKey : null
}
export function isEdition(edition: unknown): edition is string | undefined {
  return editionKey(edition) !== null
}
export function editionOf(edition?: string): Edition {
  const key = editionKey(edition)
  if (!key) throw new TypeError('Unknown survey edition')
  return editions[key]
}
/** Whether an edition has modules, a drawn order and grouped cards. Says nothing about being the current one. */
export function isModular(edition: unknown): boolean {
  const key = editionKey(edition)
  return key !== null && editions[key].modular
}
/** Whether a result from this edition can move to the current one. An edition never offers a way back to an older one. */
export function hasUpdate(edition?: string, to: EditionKey = newest): boolean {
  const key = editionKey(edition)
  return key !== null && editions[to].updatesFrom.includes(key)
}

export type Interactions = Record<string, 'same-answer' | 'edit-first' | 'same-for-all'>
export type Presentation = { orderIndex?: number; interactions?: Interactions; carried?: Carry }
export function validOrder(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 128
}
export function drawOrder() {
  return crypto.getRandomValues(new Uint8Array(1))[0] % 128
}
export function validPresentation(edition: unknown, order: unknown, marks: unknown): boolean {
  if (!isModular(edition)) return isEdition(edition) && order === undefined && marks === undefined
  if (!validOrder(order)) return false
  if (marks === undefined) return true
  return !!marks && typeof marks === 'object' && !Array.isArray(marks) &&
    Object.keys(marks).length <= 800 && Object.values(marks).every(v =>
      v === 'same-answer' || v === 'edit-first' || v === 'same-for-all')
}

// Only the server can supply the list. A changed answer belongs to the
// current edition, even if an earlier result once supplied its value.
export type Carry = { from: EditionKey; slots: string[] }
export function carriedForward(previous: (Presentation & {answers:Record<string,unknown>}) | null, answers: Record<string,unknown>) {
  if (!previous?.carried) return undefined
  const slots = previous.carried.slots.filter(slot => Object.prototype.hasOwnProperty.call(answers,slot) &&
    JSON.stringify(answers[slot]) === JSON.stringify(previous.answers[slot]))
  return slots.length ? { from:previous.carried.from, slots } : undefined
}
