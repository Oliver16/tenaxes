import { route, validateAnswers, type Answers } from './bank'
import { editionKey, isModular, newest } from './edition'
import scenarios from './scenarios.json'
import { updates } from './updates'
import wordingOnly from './wording-only.json'

export const edition = 'cases-1'
export const latestEdition = newest
const cosmetic = new Set<string>(wordingOnly)
export const askAgain = new Set(Object.keys(scenarios).filter(slot => !cosmetic.has(slot)))

const accepts = (slot: string, answer: unknown) => validateAnswers({ [slot]: answer }, newest)

/** Questions of the current edition that someone coming from an earlier one answers again. */
export function slotsToAskAgain(sourceEdition?: string): ReadonlySet<string> {
  const source = editionKey(sourceEdition)
  if (source === newest) return new Set()
  const changed = source && updates[newest]?.[source]
  if (!changed) throw new TypeError('Unknown survey edition')
  return new Set(changed.filter(slot => accepts(slot, 'skip')))
}

/** `sourceOrder` is the module order the source was taken in. It is only needed when the source has one. */
export function prepareUpdate(answers: Answers, sourceEdition?: string, orderIndex = 0, sourceOrder = orderIndex) {
  // Establish completeness on the source edition before applying its successor's gates and retirements.
  const original = route(answers, sourceEdition, isModular(sourceEdition) ? sourceOrder : undefined)
  if (original.remaining.length) throw new Error('Incomplete source result')
  const changed = slotsToAskAgain(sourceEdition)
  // A question or choice that is gone cannot be carried, even when its list says to. It is asked again, and never
  // turned into another answer.
  const retained = Object.fromEntries(Object.entries(original.used).filter(([slot, answer]) =>
    !changed.has(slot) && accepts(slot, answer)))
  return route(retained, newest, orderIndex)
}
