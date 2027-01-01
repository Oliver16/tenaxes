// Builds src/app/d8/landing-data-cases-3.json: the landing page's two example people, reduced to what the page draws.
// Run it from the repository root after a scoring rule, a band or a name changes: npx tsx scripts/landing/build-cases-3.ts
// It ships band titles, end labels and positions, and no raw answers. The original edition's file was built the same way,
// by tools/landing_data.ts outside the repository, and does not change.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { buildGenome } from '../../src/app/d8/genome-model'
import { readingsFor } from '../../src/app/d8/readings'
import { route, validateAnswers, type Answers } from '../../src/lib/d8/bank'
import { bandsIn, subjectsIn } from '../../src/lib/d8/bands'
import { catalogFor } from '../../src/lib/d8/catalogs'
import { questionsForEdition } from '../../src/lib/d8/survey-questions'

const EDITION = 'cases-3'
const SHARED = 'Communitarianism'    // a profile both examples match in full
const TRY = ['BE-02~2', 'BE-12~1', 'S5b.b~1', 'W2a.d~2', 'EN-03~1']
const OUT = 'src/app/d8/landing-data-cases-3.json'

const { people: sheets, orderIndex } = JSON.parse(readFileSync('scripts/landing/people-cases-3.json', 'utf8')) as { people: Answers[]; orderIndex: number }
for (const answers of sheets) {
  if (!validateAnswers(answers, EDITION)) throw new Error('not valid answers')
  const { used, remaining } = route(answers, EDITION, orderIndex)
  if (remaining.length || Object.keys(used).length !== Object.keys(answers).length) throw new Error('the answers do not follow the survey: ' + remaining.join(', '))
}
const scores = JSON.parse(execFileSync('python3', ['-B', '-c',
  'import json,sys;from d8_runtime import score;json.dump([score(a,edition="cases-3") for a in json.load(sys.stdin)],sys.stdout,allow_nan=False)',
], { input: JSON.stringify(sheets), maxBuffer: 50_000_000, encoding: 'utf8' })) as Record<string, unknown>[]

const built = sheets.map((answers, p) => buildGenome(answers, scores[p], undefined, EDITION) as any)
const { ids, bands } = readingsFor(EDITION), { D, C } = built[0]
const BLANK: Record<string, string> = {
  notasked: 'Blank: not asked', nolean: 'Blank: neither agrees nor disagrees', unsure: 'Blank: unsure',
  skipped: 'Blank: skipped', offscale: 'Blank: chose an answer outside this scale',
}
const plain = (s: string) => s.replace(/\*\*/g, ''), cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
function reading(me: any, i: number): string {
  const c = D.chars[i], v = me.w[i][0], st = me.w[i][3]
  if (c.pos) return me.ps[i]?.length ? me.ps[i].map((k: number) => plain(c.pos.labels[k])).join(' + ') : BLANK[st]
  if (v === null) return BLANK[st]
  if (c.stops && c.stops[v] != null) return cap(plain(c.stops[v]))
  if (v === 0) return 'The middle position'
  const end = v > 0 ? c.hi : c.lo
  return Math.abs(v) === 100 ? cap(end) : 'Toward “' + end + '”'
}
const people = built.map(b => {
  const me = b.D.people[0]
  return {
    v: me.w.map((w: any) => w[0]),
    s: me.w.map((w: any) => (w[3] === 'value' || w[3] === 'position' ? 0 : { nolean: 1, offscale: 2, unsure: 3, notasked: 4, skipped: 5 }[w[3] as string])),
    k: Object.fromEntries(Object.entries(me.ps).filter(([, p]: any) => p.length)),
    r: D.chars.map((_: any, i: number) => reading(me, i)),
  }
})

// The product's comparison rule: both hold a position, and the positions are unequal.
const [a, b] = built.map(x => x.D.people[0].cv)
let common = 0, different = 0, strength = 0
const diff = a.map((x: any, i: number) => {
  const y = b[i]
  if (x == null || y == null) return -1
  common++
  if (x === y) return 0
  different++
  if (D.chars[i].strong && typeof x === 'number' && typeof y === 'number' && x * y > 0) { strength++; return 1 }
  return 2
})

// The wall holds the profiles of the edition's catalog, without the stances on single issues and the personal beliefs. Grades are
// the ones the results page shows.
const profiles = catalogFor(EDITION).names as Record<string, string>
const grade = (p: number, id: string) => built[p].C.people['01'][id].grade === 'full'
const clean = (n: string) => n.replace(/ \([A-Z]{2}\)$/, '')
const names = Object.keys(profiles)
  .map(id => [clean(profiles[id]), (grade(0, id) ? 1 : 0) + (grade(1, id) ? 2 : 0)] as [string, number])
  .sort((x, y) => x[0].localeCompare(y[0]))
const sid = Object.keys(profiles).find(id => clean(profiles[id]) === SHARED)!
if (!grade(0, sid) || !grade(1, sid)) throw new Error('both examples must fully match ' + SHARED)
// Counted as the results cards and the scorer count: defining rules that rest on the same answers are one belief (one family).
const rules = C.rules[sid] as Record<string, { role: string; family: string }>
const families = (list: string[]) => new Set(list.filter(k => rules[k]?.role === 'Core').map(k => rules[k].family))
const core = families(Object.keys(rules))
const against = built.map(x => families(x.C.people['01'][sid].split.oppose))
const agreed = built.map((x, p) => [...families(x.C.people['01'][sid].split.support)].filter(f => !against[p].has(f)))

// Bands the shared tradition's defining beliefs land on, by the product's own routing: 1 supports, -1 opposes, 0 no defining reading.
const sides = built.map(x => (x.C.overlay[sid] ?? {}) as Record<string, { Core: number | null; evidence: any[] }>)
const at = (p: number, id: string) => { const v = sides[p][id]?.Core; return v == null ? 0 : v >= 0 ? 1 : -1 }
const traits = ids.map((id, i) => [i, at(0, id), at(1, id)]).filter(t => t[1] || t[2])
// every marked band must rest on a defining belief that example is counted as agreeing with
const landed = built.map(() => new Set<string>())
built.forEach((_, p) => traits.forEach(t => {
  if (t[p + 1] !== 1) return
  const ev = sides[p][ids[t[0]]].evidence.filter((e: any) => e.role === 'Core')
  if (!ev.length || !ev.every((e: any) => agreed[p].includes(rules[e.claim].family))) throw new Error('band without a counted belief: ' + D.chars[t[0]].t)
  ev.forEach((e: any) => landed[p].add(rules[e.claim].family))
}))
if (!traits.length) throw new Error('no defining bands for ' + SHARED)

const Q = questionsForEdition(EDITION)
const tries = TRY.map(id => {
  const x = bands[id], q = Q[x.slot], codes = x.codes ?? []
  return {
    i: ids.indexOf(id), q: plain(q.stem),
    o: q.ids.map(code => [plain(q.options[code]), x.k === 'o' ? x.map?.[code] ?? null : (x.ex ?? []).includes(code) ? null : codes.indexOf(code), x.k === 'o' && code === 'n' ? 1 : 0]),
  }
})
const out = {
  chr: D.chr.map((c: any) => ({ n: c.name, r: c.regions.map((r: any) => [r.name, r.bands.length]) })),
  b: D.chars.map((c: any) => (c.pos ? [c.t] : [c.t, c.lo, c.hi])),
  people, diff, count: { common, different, strength }, names,
  shared: { name: SHARED, core: core.size, agree: agreed.map(x => x.length), oppose: against.map(x => x.size), traits, offBands: agreed.some((x, p) => x.some(f => !landed[p].has(f))) },
  tries,
}
// genome order must equal array order, because the page draws bands by position
let n = 0
D.chr.forEach((c: any) => c.regions.forEach((r: any) => r.bands.forEach((i: number) => { if (i !== n++) throw new Error('order') })))
if (n !== bandsIn[EDITION] || out.chr.length !== subjectsIn[EDITION]) throw new Error('unexpected genome size')
writeFileSync(OUT, JSON.stringify(out) + '\n')
console.log(OUT, (JSON.stringify(out).length / 1024).toFixed(1) + ' KB', out.count, { ...out.shared, traits: traits.map(t => D.chars[t[0]].t + ' ' + t.slice(1)) })
console.log('full', [1, 2].map(m => names.filter(x => x[1] & m).length), 'both', names.filter(x => x[1] === 3).map(x => x[0]).join(', '), 'of', names.length)
