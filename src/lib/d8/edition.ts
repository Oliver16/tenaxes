import type { Closed } from './closed'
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
/** Whether someone may save answers in this edition now. */
export function isOpen(edition: unknown): boolean {
  const key = editionKey(edition)
  return key !== null && editions[key].released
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
/** Whether a saved result is in the edition people get now, so there is nothing to update. A stored null is the original edition. */
export function isCurrent(edition?: string | null): boolean {
  return editionKey(edition ?? undefined) !== null && !hasUpdate(edition ?? undefined)
}

export type Interactions = Record<string, 'same-answer' | 'edit-first' | 'same-for-all'>
export type Presentation = { orderIndex?: number; interactions?: Interactions; carried?: Carry; closed?: Closed }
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
export type Carry = {
  /** The edition of the result that was updated. */
  from: EditionKey
  slots: string[]
  /** Answers that result had itself carried, under the edition they were first given in. Absent when there are none. */
  origins?: Partial<Record<EditionKey, string[]>>
}
/** The edition a carried answer was first given in, or undefined when the answer was not carried. */
export function originOf(carried: Carry, slot: string): EditionKey | undefined {
  if (!carried.slots.includes(slot)) return undefined
  const earlier = Object.entries(carried.origins ?? {}).find(([, slots]) => slots?.includes(slot))
  return earlier ? earlier[0] as EditionKey : carried.from
}
function withOrigins(from: EditionKey, slots: string[], origin: (slot: string) => EditionKey | undefined): Carry {
  const origins: Partial<Record<EditionKey, string[]>> = {}
  for (const slot of slots) {
    const first = origin(slot)
    if (first && first !== from) (origins[first] ??= []).push(slot)
  }
  return Object.keys(origins).length ? { from, slots, origins } : { from, slots }
}
/** The record for an update: every answer it takes from the source result, keeping where each was first given. */
export function carryFrom(source: { edition?: string; carried?: Carry }, answers: Record<string, unknown>, movedFrom: Record<string, string> = {}): Carry {
  const from = editionKey(source.edition)
  if (!from) throw new TypeError('Unknown survey edition')
  return withOrigins(from, Object.keys(answers), slot => source.carried && originOf(source.carried, movedFrom[slot] ?? slot))
}
export function carriedForward(previous: (Presentation & {answers:Record<string,unknown>}) | null, answers: Record<string,unknown>) {
  const carried = previous?.carried
  if (!carried) return undefined
  const slots = carried.slots.filter(slot => Object.prototype.hasOwnProperty.call(answers,slot) &&
    JSON.stringify(answers[slot]) === JSON.stringify(previous.answers[slot]))
  return slots.length ? withOrigins(carried.from, slots, slot => originOf(carried, slot)) : undefined
}
