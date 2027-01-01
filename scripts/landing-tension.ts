// The landing page's tension chart, taken from the sample profile so the two can never disagree.
// Run with: npx tsx scripts/landing-tension.ts
import { writeFileSync } from 'node:fs'
import { buildGenome } from '../src/app/d8/genome-model'
import { questions } from '../src/lib/d8/bank'
import fixture from '../src/app/sample/example.json'

/** Pairs in the order the page shows them: one for each band, opening with the easiest to picture. */
const ORDER = [123, 172, 142, 306, 79, 145, 75, 201, 144]
type Side = { slot: string; bi: number; question: string; answer: string }
export function landingTension() {
  const { D } = buildGenome(fixture.answers as never, fixture.scores as never) as unknown as { D: {
    chars: { t: string; lo: string; hi: string }[]; people: Record<string, { w: [number | null, number | null, number | null, string][]; ev: Record<number, [string, string, string, string | null, number, number | null][]> }>
    rv: Record<string, { kind: string; left: Side; right: Side }[]>
  } }
  const { w, ev } = Object.values(D.people)[0], all = Object.values(D.rv)[0], split = all.filter(r => r.kind === 'principle and case')
  const plain = (s: string) => s.replace(/\*\*/g, '')
  return {
    total: all.length,
    // where every band sits; null where the sample gave no answer on a scale
    w: w.map(x => (x[0] === null ? null : Math.round(x[0]))),
    pairs: [...new Set(split.map(r => r.left.bi))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).map(i => {
      const r = split.find(x => x.left.bi === i)!
      const at = (x: Side) => ev[i].find(e => e[0] === x.slot)?.[5] ?? null
      return { i, v: [at(r.left), at(r.right)], lo: D.chars[i].lo, hi: D.chars[i].hi, q: [r.left, r.right].map(x => plain(questions[x.slot].stem)), a: [plain(r.left.answer), plain(r.right.answer)] }
    }),
  }
}
if (process.argv[1]?.endsWith('landing-tension.ts')) writeFileSync('src/app/d8/landing-tension.json', JSON.stringify(landingTension()) + '\n')
