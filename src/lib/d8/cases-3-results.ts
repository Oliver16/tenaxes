// What only the results page needs for cases-3: one download, loaded by cases-3.ts.
import { matchCases3 } from '@/app/d8/matching-cases-3'
export { cardDetails } from '@/app/d8/card-details'
import { cases3Notes, cutNotes } from '@/app/d8/notes-cases-3'
import catalogJson from './cases-3-catalog.json'
import { names, texts } from './cases-3-profiles'
import stancesJson from './cases-3-stances.json'
import type { Catalog, Stances } from './catalogs'

export const catalog: Catalog = { ...(catalogJson as unknown as Catalog), names, texts, stances: stancesJson as unknown as Stances }
export const matching = matchCases3
/** Private sentences for the questions this edition rewords, and the older questions whose sentence it drops. */
export const notes = cases3Notes
export const cut: ReadonlySet<string> = new Set(cutNotes)
