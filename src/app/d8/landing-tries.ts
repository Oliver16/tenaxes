// The questions people can try on the landing page, worded as the survey words them now. landing-data.json chose them and
// holds each answer's place on the band. Read on the server, so the page does not download the question bank.
import { newest } from '@/lib/d8/edition'
import { questionsForEdition } from '@/lib/d8/survey-questions'
import { DATA, type Try } from './landing-data'
import { readingsFor } from './readings'

export function currentTries(edition: string = newest): Try[] {
  const questions = questionsForEdition(edition), { bands } = readingsFor(edition), ids = readingsFor().ids
  return DATA.tries.map(t => {
    const q = questions[bands[ids[t.i]].slot]
    return { i: t.i, q: q.stem, o: t.o.map(([, at, kind], n) => [q.options[q.ids[n]], at, kind]) }
  })
}
