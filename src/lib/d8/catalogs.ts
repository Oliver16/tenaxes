// The published profile rules each edition was graded on. They are read every time a result opens, so a new edition gets
// its own file and the released one is never edited.
import frozen from './catalog.json'
import { results } from './cases-3'
import { editionOf } from './edition'
import type { Edition } from './editions'
import type { ProfileText } from './cases-3-profiles'

export type Rule = { role: string; family: string; claim: string }
export type Catalog = { names: Record<string, string>; rules: Record<string, Record<string, Rule>>; grouping: Record<string, unknown>
  /** What an opened profile card says about the view. The released editions have none. */
  texts?: Record<string, ProfileText> }

const catalogs: Record<Edition['catalog'], Catalog> = { '08.9': frozen as unknown as Catalog, get 'cases-3'() { return results().catalog } }

export const catalogFor = (edition?: string): Catalog => catalogs[editionOf(edition).catalog]
