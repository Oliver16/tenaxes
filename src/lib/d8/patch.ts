import { retiredCases2Slots, route, type Answers } from './bank'
import { newest } from './edition'
import cases2Carry from './cases-2-carry.json'
import cases2Copy from './cases-2-copy.json'
import scenarios from './scenarios.json'
import wordingOnly from './wording-only.json'

export const edition = 'cases-1'
export const latestEdition = newest
const cosmetic = new Set<string>(wordingOnly)
export const askAgain = new Set(Object.keys(scenarios).filter(slot => !cosmetic.has(slot)))
const cases2Cosmetic = new Set<string>(cases2Carry.fromOriginalWordingOnly)
const extended = ['EC-02/Cases/1', 'EC-02/Cases/2']
const fromOriginal = [...Object.keys(cases2Copy).filter(slot => !cases2Cosmetic.has(slot)), ...extended]

export function slotsToAskAgain(sourceEdition?: string): ReadonlySet<string> {
  if (sourceEdition === latestEdition) return new Set()
  if (sourceEdition !== undefined && sourceEdition !== edition) throw new TypeError('Unknown survey edition')
  const changed = sourceEdition === edition ? cases2Carry.fromCases1AskAgain : fromOriginal
  return new Set(changed.filter(slot => !retiredCases2Slots.has(slot)))
}

export function prepareUpdate(answers: Answers, sourceEdition?: string, orderIndex = 0) {
  // Establish completeness on the source edition before applying its successor's gates and retirements.
  const original = route(answers, sourceEdition, sourceEdition === latestEdition ? orderIndex : undefined)
  if (original.remaining.length) throw new Error('Incomplete source result')
  const changed = slotsToAskAgain(sourceEdition)
  const retained = Object.fromEntries(Object.entries(original.used).filter(([slot]) =>
    !changed.has(slot) && !retiredCases2Slots.has(slot)))
  return route(retained, latestEdition, orderIndex)
}
