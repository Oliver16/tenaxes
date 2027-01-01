// How many bands the genome shows in each edition. Public pages print it, and some run where the readings are too large to
// load. bands.test.mjs checks it against the readings.
import { newest, type EditionKey } from './editions'

export const bandsIn: Record<EditionKey, number> = { original: 412, 'cases-1': 412, 'cases-2': 412, 'cases-3': 446 }

/** The number of bands for anyone who takes the survey now. */
export const BANDS = bandsIn[newest]
