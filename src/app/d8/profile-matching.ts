// The step that looks across profiles, after each has been graded on its own. It may lower a grade or explain one, and
// its tables belong to one edition because they name that edition's questions and answers. No edition has any yet.
import type { Answers } from '@/lib/d8/bank'
import { editionOf } from '@/lib/d8/edition'
import { results } from '@/lib/d8/cases-3'
import type { Edition } from '@/lib/d8/editions'

export type Matching = (answers: Answers, profiles: Record<string, unknown>) => Record<string, unknown>

const steps: Record<Edition['matching'], Matching> = { none: (_, profiles) => profiles, get 'cases-3'() { return results().matching } }

export const matchingFor = (edition?: string): Matching => steps[editionOf(edition).matching]
