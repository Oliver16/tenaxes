// What an update asks again: for each edition that can be updated to, one list for each edition it can come from.
// Lists name questions whose meaning or choices changed. They need not name retired questions or answers that no longer
// exist, because an answer the new edition does not accept is never carried. Where only some answers changed: moves.ts.
import cases2Carry from './cases-2-carry.json'
import cases3Carry from './cases-3-carry.json'
import cases2Copy from './cases-2-copy.json'
import type { EditionKey } from './editions'

const cosmetic = new Set<string>(cases2Carry.fromOriginalWordingOnly)
const extended = ['EC-02/Cases/1', 'EC-02/Cases/2']

export const updates: Partial<Record<EditionKey, Partial<Record<EditionKey, string[]>>>> = {
  'cases-2': {
    original: [...Object.keys(cases2Copy).filter(slot => !cosmetic.has(slot)), ...extended],
    'cases-1': cases2Carry.fromCases1AskAgain,
  },
  'cases-3': {
    original: cases3Carry.original.ask,
    'cases-1': cases3Carry['cases-1'].ask,
    'cases-2': cases3Carry['cases-2'].ask,
  },
}
