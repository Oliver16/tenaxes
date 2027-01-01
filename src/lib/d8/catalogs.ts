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
  texts?: Record<string, ProfileText>
  /** Positions on single issues, graded like profiles and shown in a group of their own. The released editions have none. */
  stances?: Stances }
export type Stances = { names: Record<string, string>; rules: Record<string, Record<string, Rule>>; texts: Record<string, ProfileText>
  /** “Issue stance”, or “Specific finding” for one that says a single thing and has no grade. */
  kinds: Record<string, string>
  /** The stance or profile each one stands beside. With a label the two are not strict opposites, and the page shows the label. */
  pairs: Record<string, { with: string; label?: string }>
  /** Pairs that no answers can fully match: two ids, what they disagree about, the questions that settle it. */
  incompatible: [a: string, b: string, why: string, questions: string[]][] }

const catalogs: Record<Edition['catalog'], Catalog> = { '08.9': frozen as unknown as Catalog, get 'cases-3'() { return results().catalog } }

export const catalogFor = (edition?: string): Catalog => catalogs[editionOf(edition).catalog]
