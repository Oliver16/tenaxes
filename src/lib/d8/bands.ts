// How many bands the genome shows in each edition, and how many subjects (chromosomes) they fall into. Public pages print it, and some run where the readings are too large to
// load. bands.test.mjs checks it against the readings.
import { newest, type EditionKey } from './editions'

export const bandsIn: Record<EditionKey, number> = { original: 412, 'cases-1': 412, 'cases-2': 412, 'cases-3': 460 }
export const subjectsIn: Record<EditionKey, number> = { original: 18, 'cases-1': 18, 'cases-2': 18, 'cases-3': 19 }

/** The numbers for anyone who takes the survey now. */
export const BANDS = bandsIn[newest]
export const SUBJECTS = subjectsIn[newest]
