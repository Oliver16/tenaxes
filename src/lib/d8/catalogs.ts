// The published profile rules each edition was graded on. They are read every time a result opens, so a new edition gets
// its own file and the released one is never edited.
import frozen from './catalog.json'
import cases3 from './cases-3-catalog.json'
import { editionOf } from './edition'
import type { Edition } from './editions'

export type Rule = { role: string; family: string; claim: string }
type Catalog = { names: Record<string, string>; rules: Record<string, Record<string, Rule>>; grouping: Record<string, unknown> }

const catalogs: Record<Edition['catalog'], Catalog> = { '08.9': frozen as unknown as Catalog, 'cases-3': cases3 as unknown as Catalog }

export const catalogFor = (edition?: string): Catalog => catalogs[editionOf(edition).catalog]
