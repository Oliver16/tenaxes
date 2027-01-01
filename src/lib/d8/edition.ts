import type { Closed } from './closed'

export const newest = 'cases-2'
export type Interactions = Record<string, 'same-answer' | 'edit-first' | 'same-for-all'>
export type Presentation = { orderIndex?: number; interactions?: Interactions; carried?: Carry; closed?: Closed }
export function validOrder(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 128
}
export function drawOrder() {
  return crypto.getRandomValues(new Uint8Array(1))[0] % 128
}
export function validPresentation(edition: unknown, order: unknown, marks: unknown): boolean {
  if (edition !== newest) return (edition === undefined || edition === 'cases-1') && order === undefined && marks === undefined
  if (!validOrder(order)) return false
  if (marks === undefined) return true
  return !!marks && typeof marks === 'object' && !Array.isArray(marks) &&
    Object.keys(marks).length <= 800 && Object.values(marks).every(v =>
      v === 'same-answer' || v === 'edit-first' || v === 'same-for-all')
}

// Only the server can supply the list. A changed answer belongs to the
// current edition, even if an earlier result once supplied its value.
export type Carry = { from: 'original' | 'cases-1'; slots: string[] }
export function carriedForward(previous: (Presentation & {answers:Record<string,unknown>}) | null, answers: Record<string,unknown>) {
  if (!previous?.carried) return undefined
  const slots = previous.carried.slots.filter(slot => Object.prototype.hasOwnProperty.call(answers,slot) &&
    JSON.stringify(answers[slot]) === JSON.stringify(previous.answers[slot]))
  return slots.length ? { from:previous.carried.from, slots } : undefined
}
