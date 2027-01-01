// What an update asks again: for each edition that can be updated to, one list for each edition it can come from.
// Lists name questions whose meaning or choices changed. They need not name retired questions or answers that no longer
// exist, because an answer the new edition does not accept is never carried. Where only some answers changed: moves.ts.
import cases2Carry from './cases-2-carry.json'
import { survey } from './cases-3'
import cases2Copy from './cases-2-copy.json'
import type { EditionKey } from './editions'

const cosmetic = new Set<string>(cases2Carry.fromOriginalWordingOnly)
const extended = ['EC-02/Cases/1', 'EC-02/Cases/2']

export const updates: Partial<Record<EditionKey, Partial<Record<EditionKey, string[]>>>> = {
  'cases-2': {
    original: [...Object.keys(cases2Copy).filter(slot => !cosmetic.has(slot)), ...extended],
    'cases-1': cases2Carry.fromCases1AskAgain,
  },
  get 'cases-3'() {
    const { carry } = survey()
    return { original: carry.original.ask, 'cases-1': carry['cases-1'].ask, 'cases-2': carry['cases-2'].ask }
  },
}
