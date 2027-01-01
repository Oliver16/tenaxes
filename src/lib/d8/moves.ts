// Answer by answer, what an update does with a question whose choices changed. For each edition that can be updated to,
// one table for each edition it can come from. Questions that are not listed carry or are asked again whole: updates.ts.
import type { Answer } from './bank'
import { survey } from './cases-3'
import type { EditionKey } from './editions'

type Move = {
  /** Old answer to new answer. Null means the question is asked again. */
  codes: Record<string, string | null>
  /** The question the answer belongs to now, when that changed. */
  to?: string
  /** A checklist that became a single choice: one ticked box becomes the answer. */
  single?: boolean
}
type Moves = Partial<Record<EditionKey, Partial<Record<EditionKey, Record<string, Move>>>>>

const moves: Moves = {
  get 'cases-3'() {
    const { carry } = survey()
    return { original: carry.original.some, 'cases-1': carry['cases-1'].some, 'cases-2': carry['cases-2'].some }
  },
}
export const movesBetween = (from: EditionKey, to: EditionKey): Record<string, Move> => moves[to]?.[from] ?? {}

/** The same answer in the new edition, or undefined when any part of it has to be asked again. */
export function moved(move: Move, answer: Answer): Answer | undefined {
  const code = (old: string) => (Object.hasOwn(move.codes, old) ? move.codes[old] : null)
  if (typeof answer === 'string') return code(answer) ?? undefined
  const codes = answer.map(code)
  if (!codes.every((c): c is string => c !== null)) return undefined
  return move.single ? (codes.length === 1 ? codes[0] : undefined) : codes
}
