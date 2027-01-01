// What only the results page needs for cases-3: one download, loaded by cases-3.ts.
import { matchCases3 } from '@/app/d8/matching-cases-3'
import rewrite from '@/app/d8/notes-to-rewrite-cases-3.json'
import catalogJson from './cases-3-catalog.json'
import type { Catalog } from './catalogs'

export const catalog = catalogJson as unknown as Catalog
export const matching = matchCases3
/** Private sentences written for the older wording of a question. They stay hidden. */
export const hiddenNotes: ReadonlySet<string> = new Set(rewrite.slots)
