import 'server-only'
// The worked example: one profile and a contrast, for the fictional person on the public sample page. The arithmetic comes
// from the scorer (scripts/cases-3/methodology_example.py), and the final grades from the step the results page runs.
import sample from '../sample/example-cases-3.json'
import sums from './example-cases-3.json'
import { presentProfiles } from '../d8/profile-presentation'
import { asked, plain } from '@/lib/admin/matching-map'
import { criteria, type Belief } from '@/lib/d8/criteria'
import type { Answers } from '@/lib/d8/bank'

type Graded = { grade: string; policy?: string; rests?: string[]; Core: number; Typical: number }
const answers = sample.answers as unknown as Answers
export type Verdict = 'yes' | 'no' | 'both' | 'open'
export type Row = { id: string; role: string; claim: string; weight: number; verdict: Verdict; asked: boolean; counted: boolean; answers: { question: string; answer: string }[] }

const said = (b: Belief, slots: string[]) => slots.map(slot => {
  const term = [...b.support, ...b.oppose].flat().find(t => t.slot === slot)!, q = asked(slot)!
  return { question: term.text, answer: [answers[slot]].flat().map(c => plain(q.options[c]).replace(/\.$/, '')).join('; ') }
})

function work() {
  const graded = presentProfiles(answers, sample.scores as unknown as Record<string, unknown>, sample.edition) as Record<string, Graded>
  const find = (id: string) => criteria().find(c => c.id === id)!
  const main = find(sums.profile), beliefs = new Map(main.beliefs.map(b => [b.id, b]))
  const rows: Row[] = sums.beliefs.map(r => ({
    id: r.id, role: r.role, claim: beliefs.get(r.id)!.claim.replace(/\.$/, ''), weight: r.weight,
    verdict: r.value === null ? 'open' : r.value === 1 ? 'yes' : r.value === -1 ? 'no' : 'both',
    asked: !!r.asked, counted: !!r.counted?.length, answers: said(beliefs.get(r.id)!, r.slots),
  }))
  return { ...sums, main, rows, result: graded[sums.profile], contrast: { ...find('AUTH.REP'), alone: (sample.scores as unknown as Record<string, Graded>)['AUTH.REP'].grade, result: graded['AUTH.REP'] } }
}
let made: ReturnType<typeof work> | undefined
export const example = () => (made ??= work())
