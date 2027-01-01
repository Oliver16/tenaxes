// The landing page's tension chart, taken from the sample profile so the two can never disagree.
// Run with: npx tsx scripts/landing-tension.ts [FIXTURE], where the fixture is the sample's cases-3 result when it is not in
// its usual place.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { buildGenome } from '../src/app/d8/genome-model'
import { readingsFor } from '../src/app/d8/readings'
import fixture from '../src/app/sample/example.json'

/** Pairs in the order the page shows them: one for each band, opening with the easiest to picture. */
const ORDER = [123, 172, 142, 306, 79, 145, 75, 201, 144]
const ORDER_3 = ['O5.a~3', 'X.5~1', 'W2a.c~1', 'S5b.a~2', 'X.2~1', 'S5b.e~1', 'SO-04~1']
export const SAMPLE_3 = 'src/app/sample/example-cases-3.json'
type Fixture = { answers: unknown; scores: unknown; edition?: string }
type Side = { slot: string; bi: number; question: string; answer: string }
export function landingTension({ answers, scores, edition }: Fixture = fixture) {
  const { D } = buildGenome(answers as never, scores as never, undefined, edition) as unknown as { D: {
    chars: { t: string; lo: string; hi: string }[]; people: Record<string, { w: [number | null, number | null, number | null, string][]; ev: Record<number, [string, string, string, string | null, number, number | null][]> }>
    rv: Record<string, { kind: string; left: Side; right: Side }[]>
  } }
  const { w, ev } = Object.values(D.people)[0], all = Object.values(D.rv)[0], split = all.filter(r => r.kind === 'principle and case')
  const plain = (s: string) => s.replace(/\*\*/g, '')
  const at = (x: Side) => ev[x.bi].find(e => e[0] === x.slot)?.[5] ?? null
  const ids = readingsFor(edition).ids, place = (i: number) => { const k = edition ? ORDER_3.indexOf(ids[i]) : ORDER.indexOf(i); return k < 0 && edition ? ORDER_3.length : k }
  // The chart needs both answers on one band, on opposite sides of it. cases-3 also pairs answers that do not meet that.
  const drawn = split.filter(r => !edition || r.left.bi === r.right.bi && (at(r.left) ?? 0) * (at(r.right) ?? 0) < 0)
  return {
    total: all.length,
    // where every band sits; null where the sample gave no answer on a scale
    w: w.map(x => (x[0] === null ? null : Math.round(x[0]))),
    pairs: [...new Set(drawn.map(r => r.left.bi))].sort((a, b) => place(a) - place(b)).map(i => {
      const r = drawn.find(x => x.left.bi === i)!
      return { i, v: [at(r.left), at(r.right)], lo: D.chars[i].lo, hi: D.chars[i].hi, q: [plain(r.left.question), plain(r.right.question)], a: [plain(r.left.answer), plain(r.right.answer)] }
    }),
  }
}
if (process.argv[1]?.endsWith('landing-tension.ts')) {
  writeFileSync('src/app/d8/landing-tension.json', JSON.stringify(landingTension()) + '\n')
  const file = process.argv[2] ?? SAMPLE_3
  if (existsSync(file)) writeFileSync('src/app/d8/landing-tension-cases-3.json', JSON.stringify(landingTension(JSON.parse(readFileSync(file, 'utf8')))) + '\n')
}
