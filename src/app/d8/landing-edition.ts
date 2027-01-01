// What the landing page draws, for the edition people get now. Read on the server, so a visitor downloads one edition's
// examples and not the question bank.
import { editionOf, newest } from '@/lib/d8/edition'
import type { Edition } from '@/lib/d8/editions'
import { questionsForEdition } from '@/lib/d8/survey-questions'
import type { Data, Examples, Tensions, Try } from './landing-data'
import first from './landing-data.json'
import third from './landing-data-cases-3.json'
import firstTensions from './landing-tension.json'
import thirdTensions from './landing-tension-cases-3.json'
import { readingsFor } from './readings'

/** One pair of files for each reading list. The first one also serves cases-2, which shows the same bands. */
type Files = { data: Data; tensions: Tensions }
const original = { data: first, tensions: firstTensions } as unknown as Files
const files: Record<Edition['readings'], Files> = {
  original, 'cases-2': original, 'cases-3': { data: third, tensions: thirdTensions } as unknown as Files,
}

/** The questions to try. The data file chose them and holds each answer's place on the band; the words are the survey's own. */
export function currentTries(edition: string = newest): Try[] {
  const questions = questionsForEdition(edition), { bands, ids } = readingsFor(edition)
  return files[editionOf(edition).readings].data.tries.map(t => {
    const q = questions[bands[ids[t.i]].slot]
    return { i: t.i, q: q.stem, o: t.o.map(([, at, kind], n) => [q.options[q.ids[n]], at, kind]) }
  })
}
export function currentLanding(edition: string = newest): { data: Examples; tensions: Tensions; tries: Try[] } {
  const { data: { chr, b, people, diff, count, names, shared }, tensions } = files[editionOf(edition).readings]
  return { data: { chr, b, people, diff, count, names, shared }, tensions, tries: currentTries(edition) }
}
