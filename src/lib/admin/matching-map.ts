import 'server-only'
// The matching rules of the unreleased edition, arranged for the admin pages: what every answer does to every profile, and
// how any two profiles relate. Worked out once per server process from the files that the scorer and the results page read,
// so there is no copy that could go stale. matching-map.test.mjs compares it with the sources through Python.
//
// It reads the scorer's own table rather than the published catalog, because the catalog leaves out “any answer but”.
import tablesJson from '../../../d8_runtime/_cases3/tables.json'
import stanceTablesJson from '../../../d8_runtime/_cases3/stances.json'
import bankJson from '../../../d8_runtime/cases-3-bank.json'
import profilesJson from '../../../scripts/cases-3/profiles.json'
import stanceSourceJson from '../../../scripts/cases-3/stances.json'
import beliefsJson from '../../../scripts/cases-3/beliefs.json'
import reasonsJson from '../../../scripts/cases-3/pair-reasons.json'
import exceptionsJson from '../../../scripts/cases-3/pair-exceptions.json'
import candidatesJson from '../../../scripts/cases-3/pair-candidates.json'
import unscoredJson from '../../../scripts/cases-3/unscored.json'
import manualJson from '../../../scripts/cases-3/manual.json'
import allowedJson from '../../../scripts/cases-3/check-exceptions.json'
import catalogJson from '@/lib/d8/cases-3-catalog.json'
import stancesJson from '@/lib/d8/cases-3-stances.json'
import { names as profileNames, texts as profileTexts } from '@/lib/d8/cases-3-profiles'
import orderJson from '@/lib/d8/cases-3-order.json'
import acrossJson from '@/app/d8/reconcile-cases-3.json'
import cardsJson from '@/app/d8/cases-3-cards.json'
import readingsJson from '@/app/d8/readings-cases-3.json'
import type { Stances } from '@/lib/d8/catalogs'
import { editions } from '@/lib/d8/editions'
import { bare, type Term } from './rule-lines'

export const EDITION = 'cases-3'
/** Closed for edits once the edition is released. The development switch opens the survey but does not release it. */
export const editable = () =>
  !editions[EDITION].released || (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_D8_PREVIEW_EDITION === EDITION)

type RawTerm = [string, string[]] | [string, string[], boolean]
type RawLine = RawTerm[]
type Side = 'support' | 'oppose'
type Table = { tradition?: boolean; finding?: RawLine[]; beliefs?: Record<string, { role: 'defining' | 'common' | 'contrary'; kind?: string; never_open?: boolean; support: RawLine[]; oppose: RawLine[] }> }
type Question = {
  slot: string; lead: string | null; stem: string; help: string | null; multi: boolean; ids: string[]; options: Record<string, string>
  exclusive: string[]; when?: { id: string; values: string[] }[][]; endorsedFrom?: Record<string, string>
}
type Belief = { claim: string; role: string; kind?: string; strength: string; why?: string; shared?: string; support: string[]; oppose: string[]; cites?: { author: string; title: string }[] }
type Rule = { all: { slot: string; codes: string[] }[]; note: string }
type PairRow = [string, string, string, string[]]

const bank = bankJson.questions as unknown as Record<string, Question>
// The profiles, and beside them the issue stances and single findings. Neither list is counted or named anywhere in this file.
const ideologies = tablesJson.profiles as unknown as Record<string, Table>
const stances = stancesJson as unknown as Stances
const tables: Record<string, Table> = { ...ideologies, ...(stanceTablesJson.profiles as unknown as Record<string, Table>) }
const isStance = (id: string) => Object.hasOwn(stances.names, id)
const stanceSource = stanceSourceJson as unknown as Record<string, { beliefs?: Record<string, Belief>; sources: { author: string; title: string }[]; separating_answer?: string }>
const names: Record<string, string> = { ...profileNames, ...stances.names }
const texts = { ...profileTexts, ...stances.texts }
const catalog = { rules: { ...catalogJson.rules, ...stances.rules } } as unknown as { rules: Record<string, Record<string, { alone?: Partial<Record<Side, Record<string, string[]>>> }>> }
const source = profilesJson as unknown as Record<string, { beliefs: Record<string, Partial<Belief>> }>
const shared = beliefsJson as unknown as Record<string, Pick<Belief, 'claim' | 'support' | 'oppose'>>
const across = acrossJson as unknown as Record<'blocks' | 'limits' | 'confirm', Record<string, Rule[]>> & {
  deciding: Record<string, { slot: string; codes: string[] }[][]>; incompatible: PairRow[]; impossible: [string, string][]; mixes: [string, string, string][]; findings: string[]
}
/** Question to the reason why no profile reads it. */
const unscored = new Map(Object.values(unscoredJson as unknown as Record<string, string | { reason: string; slots: string[] }>)
  .flatMap(g => (typeof g === 'string' ? [] : g.slots.map(slot => [slot, g.reason] as const))))
const allowed = allowedJson as { few_questions: Record<string, string>; same_evidence: Record<string, string> }
const kinds = readingsJson.kinds as Record<string, string>
const modules = orderJson.modules as { id: string; chapter: string; lead: string; part: number; roots: string[] }[]
const cards = cardsJson as unknown as {
  pairs: { id: string; slots: string[]; switches: (string | null)[]; prompts?: (string | null)[] }[]
  grids: { id: string; stem: string; rows: { slot: string; label: string }[] }[]
}

export const asked = (slot: string) => (Object.hasOwn(bank, slot) ? bank[slot] : undefined)
/** Shown here, but its source file is written elsewhere, so it takes no drafts. */
export const readOnly = isStance
export const isProfile = (id: string) => Object.hasOwn(tables, id)
export const plain = (s: string | null | undefined) => (s ?? '').replaceAll('**', '').trim()
export const profileName = (id: string) => (names[id] ?? id).replace(/ \([A-Z]{2}\)$/, '')
const gridOf = (slot: string) => cards.grids.find(g => g.rows.some(r => r.slot === slot))
const rowOf = (slot: string) => gridOf(slot)?.rows.find(r => r.slot === slot)
/** Setup and question. Some rows of a grid carry only its heading, so the row is added. */
const text = (slot: string) => [plain(bank[slot].lead), plain(bank[slot].stem), bank[slot].stem === gridOf(slot)?.stem ? plain(rowOf(slot)!.label) : ''].filter(Boolean).join(' ')
const label = (slot: string, code: string) => plain(bank[slot].options[code])
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

/** An answer as a rule reads it. `how` is set where the plain answer is not enough. */
export type Choice = { code: string; label: string; how?: 'alone' | 'empty' }
/** One question of a line. `but` means any answer except these, or none. */
export type ShownTerm = { slot: string; text: string; but?: true; choices: Choice[] }
/** Every term of a line is needed together. Any one choice of a term will do. */
export type ShownLine = ShownTerm[]
const choice = (slot: string, raw: string): Choice => {
  const code = bare(raw)
  return { code, label: label(slot, code), ...(raw[0] === '~' ? { how: 'empty' as const } : raw.endsWith('!') ? { how: 'alone' as const } : {}) }
}
const showTerm = (slot: string, codes: string[], not?: boolean): ShownTerm =>
  ({ slot, text: text(slot), ...(not ? { but: true as const } : {}), choices: codes.map(c => choice(slot, c)) })
const showLine = (line: RawLine): ShownLine => line.map(([slot, codes, not]) => showTerm(slot, codes, not))
const ruleLine = (rule: { slot: string; codes: string[] }[]): RawLine => rule.map(t => [t.slot, t.codes])
export const showTerms = (terms: Term[]): ShownLine => terms.map(t => showTerm(t.slot, t.codes, t.not))
export const inWords = (line: ShownLine) => line.map(t => '“' + t.text + '” → ' + (t.but ? 'any answer but ' : '') + t.choices.map(c =>
  '“' + c.label + '”' + (c.how === 'alone' ? ' (and no other box)' : c.how === 'empty' ? ' (left empty)' : '')).join(' or ')).join(', and also ')

export const roles = ['irreducible', 'application', 'common', 'contrary'] as const
export type Role = (typeof roles)[number]
const roleOf = (b: { role: string; kind?: string }) => (b.role === 'defining' ? b.kind : b.role) as Role

// The values a draft starts from. scripts/cases-3/apply_drafts.py works out the same ones and refuses a draft whose base
// is no longer one of them, so the two must agree for every question and belief. A test compares them all.
export type QuestionValue = {
  setup: string; prompt: string; help: string; answers: { code: string; label: string }[]
  /** One row of a card that asks several things under one heading. */
  grid: { heading: string; row: string } | null
  /** What the question says when its partner came first. */
  second: { setup: string; prompt: string } | null
}
export type BeliefValue = { claim: string; role: Role; support: string[]; oppose: string[]; shared: string | null }

/** Rows that one approved card holds together. apply_drafts.py cannot edit such a card, so these take no drafts. */
const whole = new Set(Object.values(manualJson.split).flatMap(s => s.slots))
export const locked = (slot: string) => (whole.has(slot) ? 'One approved card holds this question and the other rows of its grid, so it cannot be edited here. It has to be changed in packet.json and manual.json.' : '')
export function questionValue(slot: string): QuestionValue {
  const q = bank[slot]
  const grid = gridOf(slot)
  const pair = cards.pairs.find(p => p.slots.includes(slot))
  const other = pair ? 1 - pair.slots.indexOf(slot) : 0
  return {
    setup: q.lead ?? '', prompt: q.stem, help: q.help ?? '', answers: q.ids.map(code => ({ code, label: q.options[code] })),
    grid: grid ? { heading: grid.stem, row: rowOf(slot)!.label } : null,
    second: pair ? { setup: pair.switches[other] ?? '', prompt: pair.prompts?.[other] ?? q.stem } : null,
  }
}
function written(profile: string, id: string): Belief | undefined {
  const from = isStance(profile) ? stanceSource : source, beliefs = (Object.hasOwn(from, profile) && from[profile].beliefs) || {}
  if (!Object.hasOwn(beliefs, id)) return undefined
  const own = beliefs[id]
  return { ...(own.shared ? shared[own.shared] : {}), ...own } as Belief
}
export function beliefValue(profile: string, id: string): BeliefValue | undefined {
  const b = written(profile, id)
  return b && { claim: b.claim, role: roleOf(b), support: b.support, oppose: b.oppose, shared: b.shared ?? null }
}
/** The other profiles that read the same belief. */
export const sharers = (id: string) =>
  Object.entries(source).flatMap(([profile, p]) => Object.entries(p.beliefs).filter(([, b]) => b.shared === id).map(([belief]) => ({ profile, belief, name: profileName(profile) })))

// What each answer does -------------------------------------------------------------------------------------------------

export type Effect = 'support' | 'oppose' | 'finding' | 'blocks' | 'limits' | 'confirm' | 'deciding'
type Hit = { profile: string; effect: Effect; role?: Role; note: string; codes: string[]; not?: boolean; together: boolean }
function hits() {
  const out = new Map<string, Hit[]>()
  const add = (line: RawLine, hit: Omit<Hit, 'codes' | 'not' | 'together'>) => {
    for (const [slot, codes, not] of line) {
      if (!out.has(slot)) out.set(slot, [])
      out.get(slot)!.push({ ...hit, codes, not, together: line.length > 1 })
    }
  }
  for (const [profile, t] of Object.entries(tables)) {
    for (const line of t.finding ?? []) add(line, { profile, effect: 'finding', note: '' })
    for (const [id, b] of Object.entries(t.beliefs ?? {}))
      for (const effect of ['support', 'oppose'] as const)
        for (const line of b[effect]) add(line, { profile, effect, role: roleOf(b), note: written(profile, id)!.claim })
    for (const effect of ['blocks', 'limits', 'confirm'] as const)
      for (const rule of across[effect][profile] ?? []) add(ruleLine(rule.all), { profile, effect, note: rule.note })
    for (const group of across.deciding[profile] ?? [])
      for (const t of group) add(ruleLine([t]), { profile, effect: 'deciding', note: '' })
  }
  return out
}

// How two profiles relate -----------------------------------------------------------------------------------------------

type Held = { line: RawLine; claim: string }
const defining = (t: Table) => Object.entries(t.beliefs ?? {}).filter(([, b]) => b.role === 'defining')
const given = (line: RawLine) => line.filter(t => t.length === 2)
const overlap = (a: string[], b: string[]) => a.filter(c => b.includes(bare(c)) && c[0] !== '~' || b.includes(c))
/** `line` with its answers narrowed to those that also give every answer of `no`, or null where none do. As `touch` in checks.py. */
function meets(line: RawLine, no: RawLine): RawLine | null {
  const out = line.map(t => [...t] as RawTerm)
  for (const [slot, codes] of given(no)) {
    const at = out.findIndex(t => t.length === 2 && t[0] === slot && overlap(t[1], codes).length)
    if (at < 0) return null
    out[at][1] = overlap(out[at][1], codes)
  }
  return given(no).length ? out : null
}
function sides() {
  const holds: Record<string, Held[]> = {}, denies: Record<string, Held[]> = {}, needs: Record<string, Map<string, Set<string>>> = {}
  for (const [id, t] of Object.entries(tables)) {
    const claim = (b: string) => plain(written(id, b)!.claim)
    holds[id] = defining(t).flatMap(([b, x]) => x.support.map(line => ({ line, claim: claim(b) })))
    denies[id] = Object.entries(t.beliefs ?? {}).flatMap(([b, x]) =>
      (x.role === 'defining' ? x.oppose : x.role === 'contrary' ? x.support : []).map(line => ({ line, claim: (x.role === 'contrary' ? 'Contrary to it: ' : '') + claim(b) })))
      .concat((across.blocks[id] ?? []).map(r => ({ line: ruleLine(r.all), claim: 'Ruled out: ' + plain(r.note) })))
    needs[id] = new Map()
    for (const { line } of holds[id]) for (const [slot, codes] of given(line)) {
      if (!needs[id].has(slot)) needs[id].set(slot, new Set())
      codes.forEach(c => needs[id].get(slot)!.add(bare(c)))
    }
  }
  return { holds, denies, needs }
}

/** The last three involve a stance: a contradiction, a label the page shows on both cards, and opposites that have no grade to lower. */
export type PairStatus = 'generated' | 'exception' | 'candidate' | 'impossible' | 'mix' | 'none' | 'stance' | 'label' | 'opposite'
function build() {
  const byQuestion = hits()
  const { holds, denies, needs } = sides()
  const ids = Object.keys(tables).sort()
  const key = (a: string, b: string) => [a, b].sort().join('|')
  const listed = new Map<string, { status: PairStatus; why: string; questions: string[] }>()
  for (const [a, b] of across.impossible) listed.set(key(a, b), { status: 'impossible', why: '', questions: [] })
  for (const [a, b, why] of across.mixes) listed.set(key(a, b), { status: 'mix', why, questions: [] })
  for (const [a, b] of candidatesJson.pairs) listed.set(key(a, b), { status: 'candidate', why: '', questions: [] })
  for (const [a, b, why, questions] of reasonsJson.pairs as PairRow[]) listed.set(key(a, b), { status: 'generated', why, questions })
  for (const [a, b, why, questions] of exceptionsJson.pairs as PairRow[]) listed.set(key(a, b), { status: 'exception', why, questions })

  for (const [a, pair] of Object.entries(stances.pairs)) listed.set(key(a, pair.with), { status: pair.label ? 'label' : 'opposite', why: pair.label ?? '', questions: [] })
  for (const [a, b, why, questions] of stances.incompatible) listed.set(key(a, b), { status: 'stance', why, questions })

  const against = (a: string, b: string) => {
    const rows = new Map<string, { line: RawLine; yes: Set<string>; no: Set<string> }>()
    for (const yes of holds[a]) for (const no of denies[b]) {
      const line = meets(yes.line, no.line)
      if (!line) continue
      const k = JSON.stringify(line)
      if (!rows.has(k)) rows.set(k, { line, yes: new Set(), no: new Set() })
      rows.get(k)!.yes.add(yes.claim)
      rows.get(k)!.no.add(no.claim)
    }
    return [...rows.values()]
  }
  const both = (a: string, b: string) => [...needs[a]].flatMap(([slot, codes]) => {
    const same = [...codes].filter(c => needs[b].get(slot)?.has(c))
    return same.length ? [{ slot, codes: bank[slot].ids.filter(c => same.includes(c)) }] : []
  })
  const relations = new Map<string, { conflict: number; shared: number }>()
  ids.forEach((a, i) => ids.slice(i + 1).forEach(b => {
    const slots = new Set<string>()
    for (const [x, y] of [[a, b], [b, a]]) for (const yes of holds[x]) for (const no of denies[y])
      if (meets(yes.line, no.line)) given(no.line).forEach(t => slots.add(t[0]))
    relations.set(key(a, b), { conflict: slots.size, shared: both(a, b).length })
  }))

  const checksOf = (id: string) => {
    const beliefs = Object.entries(tables[id].beliefs ?? {}), firm = defining(tables[id])
    if (!beliefs.length) return []
    const single = (side: Side) => new Set(firm.flatMap(([, b]) => b[side].filter(l => l.length === 1).flatMap(([[slot, codes]]) => codes.map(c => slot + ' ' + c.replace(/!$/, '')))))
    const clash = [...single('support')].filter(x => single('oppose').has(x))
    const few = needs[id].size < 3, excuse = allowed.few_questions[id]
    const mine = (isStance(id) ? stances.incompatible : across.incompatible).filter(([a, b]) => a === id || b === id)
    const exceptions = new Set((exceptionsJson.pairs as PairRow[]).map(([a, b]) => key(a, b)))
    const bareOnes = mine.filter(([a, b]) => relations.get(key(a, b))!.conflict === 0 && !isStance(id) && !exceptions.has(key(a, b)))
    const print = (b: { support: RawLine[]; oppose: RawLine[] }) => JSON.stringify([b.support, b.oppose].map(lines =>
      lines.map(line => line.map(([slot, codes, not]) => JSON.stringify([slot, [...codes].sort(), !!not])).sort().join()).sort()))
    const seen = new Map<string, string>()
    const twins = beliefs.flatMap(([k, b]) => { const p = print(b), first = seen.get(p); if (!first) seen.set(p, k); return first && !allowed.same_evidence[first + ' ' + k] ? [first + ' and ' + k] : [] })
    const lost = beliefs.filter(([k, b]) => (['support', 'oppose'] as const).some(side => {
      const want = b[side].flat().flatMap(([slot, codes]) => codes.filter(c => c.endsWith('!')).map(c => slot + ' ' + c.slice(0, -1)))
      const have = Object.entries(catalog.rules[id]?.[k]?.alone?.[side] ?? {}).flatMap(([slot, codes]) => codes.map(c => slot + ' ' + c))
      return [...new Set(want)].sort().join() !== have.sort().join()
    })).map(([k]) => k)
    return [
      { name: 'Three questions or more behind its defining beliefs', state: !few ? 'pass' : excuse ? 'excepted' : 'fail', detail: needs[id].size + ' questions' + (few && excuse ? '. ' + excuse : '') },
      { name: 'No single answer counts both for and against its defining beliefs', state: clash.length ? 'fail' : 'pass', detail: clash.join(', ') },
      { name: isStance(id) ? 'Every contradictory pair has a written reason' : 'Every contradictory pair has an answer behind it, or a written reason', state: bareOnes.length ? 'fail' : 'pass', detail: bareOnes.length ? bareOnes.map(([a, b]) => profileName(a === id ? b : a)).join(', ') : mine.length + ' pairs' },
      { name: 'No two of its beliefs rest on exactly the same answers', state: twins.length ? 'fail' : 'pass', detail: twins.length ? twins.join(', ') : beliefs.length + ' beliefs' },
      { name: 'The published rules keep every “only this box” condition', state: lost.length ? 'fail' : 'pass', detail: lost.join(', ') },
    ] as { name: string; state: 'pass' | 'excepted' | 'fail'; detail: string }[]
  }

  const home = new Map<string, (typeof modules)[number]>()
  const parents = new Map<string, string>()
  for (const [parent, slots] of Object.entries(bankJson.children as Record<string, string[]>)) slots.forEach(s => parents.set(s, parent))
  for (const m of modules) for (const slot of m.roots) if (!home.has(slot)) home.set(slot, m)
  const moduleOf = (slot: string) => { let at: string | undefined = slot; while (at && !home.has(at)) at = parents.get(at); return at ? home.get(at) : undefined }

  const profiles = ids.map(id => {
    const firm = defining(tables[id]), checks = checksOf(id)
    const finding = across.findings.includes(id) || stances.kinds[id] === 'Specific finding'
    // What shows a finding: its own lines, or the support of its beliefs where it has some.
    const triggers = finding ? tables[id].finding ?? firm.flatMap(([, b]) => b.support) : []
    return {
      id, name: profileName(id), group: finding ? 'finding' as const : isStance(id) ? 'stance' as const : 'profile' as const,
      kind: finding ? 'Specific finding' : stances.kinds[id] ?? kinds[id] ?? 'Profile',
      triggers: new Set(triggers.flatMap(line => given(line).flatMap(([slot, codes]) => codes.map(c => slot + ' ' + c)))).size,
      defining: firm.length, irreducible: firm.filter(([, b]) => b.kind === 'irreducible').length,
      questions: tables[id].finding ? new Set(tables[id].finding!.flat().map(t => t[0])).size : needs[id].size,
      checks: checks.some(c => c.state === 'fail') ? 'fail' as const : checks.some(c => c.state === 'excepted') ? 'excepted' as const : checks.length ? 'pass' as const : 'none' as const,
    }
  }).sort(byName)
  const questions = Object.values(bank).map(q => ({
    slot: q.slot, text: text(q.slot), chapter: moduleOf(q.slot)?.chapter ?? '', lead: moduleOf(q.slot)?.lead ?? '', multi: q.multi, everyone: !q.when && !q.endorsedFrom && !parents.has(q.slot),
    answers: q.ids.map(code => ({ code, label: label(q.slot, code) })), unscored: unscored.get(q.slot) ?? null,
    profiles: [...new Set((byQuestion.get(q.slot) ?? []).map(h => h.profile))].filter(id => !isStance(id)),
    stances: [...new Set((byQuestion.get(q.slot) ?? []).map(h => h.profile))].filter(isStance),
  }))
  return { byQuestion, against, both, relations, listed, key, ids, profiles, questions, checksOf }
}
let cached: ReturnType<typeof build> | undefined
const map = () => (cached ??= build())

// What the routes return ------------------------------------------------------------------------------------------------

export const profileList = () => ({ edition: EDITION, editable: editable(), profiles: map().profiles })
export type ProfileList = ReturnType<typeof profileList>

export function profileView(id: string) {
  const m = map(), t = tables[id], text = texts[id], beside = stances.pairs[id]
  return {
    ...m.profiles.find(p => p.id === id)!, editable: editable() && !isStance(id), readOnly: isStance(id),
    description: text?.description ?? '', matchesWhen: text?.matches_when ?? '', says: text?.finding ?? '', separating: stanceSource[id]?.separating_answer ?? '',
    sources: (stanceSource[id]?.sources ?? []).map(s => s.author + ', ' + s.title),
    beside: beside ? { id: beside.with, name: profileName(beside.with), label: beside.label ?? '' } : null, tradition: !!t.tradition,
    beliefs: Object.entries(t.beliefs ?? {}).map(([belief, b]) => {
      const w = written(id, belief)!
      return {
        id: belief, claim: plain(w.claim), role: roleOf(b), neverOpen: !!b.never_open, strength: w.strength, why: w.why ?? '', sources: (w.cites ?? []).map(c => c.author + ', ' + c.title),
        sharedWith: w.shared ? sharers(w.shared).filter(s => s.profile !== id).map(s => s.name) : [],
        support: b.support.map(showLine), oppose: b.oppose.map(showLine), value: beliefValue(id, belief)!,
      }
    }),
    finding: (t.finding ?? []).map(showLine),
    rules: (['blocks', 'limits', 'confirm'] as const).flatMap(kind => (across[kind][id] ?? []).map(r => ({ kind, note: plain(r.note), line: showLine(ruleLine(r.all)) }))),
    deciding: (across.deciding[id] ?? []).map(group => group.map(t => showTerm(t.slot, t.codes))),
    relations: m.ids.filter(o => o !== id).map(other => {
      const pair = m.listed.get(m.key(id, other))
      return { id: other, name: profileName(other), status: pair?.status ?? 'none' as PairStatus, why: pair?.why ?? '', ...m.relations.get(m.key(id, other))! }
    }).filter(r => r.status !== 'none' || r.conflict || r.shared).sort((a, b) => b.conflict - a.conflict || byName(a, b)),
    checks: m.checksOf(id),
  }
}
export type ProfileView = ReturnType<typeof profileView>

export const questionList = () => ({
  edition: EDITION, editable: editable(), questions: map().questions, profiles: map().profiles.map(({ id, name, group }) => ({ id, name, group })),
})
export type QuestionList = ReturnType<typeof questionList>

export function questionView(slot: string) {
  const q = bank[slot], rows = map().byQuestion.get(slot) ?? []
  const test = ({ id, values }: { id: string; values: string[] }) =>
    values[0] === '$unless' ? showTerm(id, values.slice(1), true) : showTerm(id, values)
  return {
    ...map().questions.find(x => x.slot === slot)!, editable: editable(), locked: locked(slot), help: plain(q.help), exclusive: q.exclusive, value: questionValue(slot),
    partner: cards.pairs.find(p => p.slots.includes(slot))?.slots.filter(s => s !== slot).map(s => ({ slot: s, text: text(s) }))[0] ?? null,
    rows: gridOf(slot)?.rows.length ?? 0,
    when: (q.when ?? []).map(group => group.map(test)),
    endorsed: Object.entries(q.endorsedFrom ?? {}).map(([code, from]) => ({ label: label(slot, code), slot: from, text: text(from) })),
    effects: q.ids.map(code => {
      const seen = new Map<string, { effect: Effect; role?: Role; how: 'given' | 'alone' | 'empty' | 'but'; together: boolean; profiles: Map<string, Set<string>> }>()
      for (const h of rows) {
        const raw = h.codes.find(c => bare(c) === code)
        if (h.not ? raw : !raw) continue
        const how = h.not ? 'but' as const : choice(slot, raw!).how ?? 'given' as const
        const k = [h.effect, h.role, how, h.together].join()
        if (!seen.has(k)) seen.set(k, { effect: h.effect, role: h.role, how, together: h.together, profiles: new Map() })
        const p = seen.get(k)!.profiles
        if (!p.has(h.profile)) p.set(h.profile, new Set())
        if (h.note) p.get(h.profile)!.add(plain(h.note))
      }
      return { code, label: label(slot, code), groups: [...seen.values()].map(g => ({ ...g, profiles: [...g.profiles].map(([id, notes]) => ({ id, name: profileName(id), notes: [...notes] })).sort(byName) })) }
    }),
  }
}
export type QuestionView = ReturnType<typeof questionView>

export function pairView(a: string, b: string) {
  const m = map(), found = m.listed.get(m.key(a, b))
  const side = (x: string, y: string) => m.against(x, y).map(r => ({ line: showLine(r.line), yes: [...r.yes], no: [...r.no] }))
  return {
    a: { id: a, name: profileName(a) }, b: { id: b, name: profileName(b) }, status: found?.status ?? 'none' as PairStatus, why: found?.why ?? '',
    questions: (found?.questions ?? []).map(slot => ({ slot, text: text(slot) })), ...m.relations.get(m.key(a, b))!,
    forA: side(a, b), forB: side(b, a), both: m.both(a, b).map(t => showTerm(t.slot, t.codes)),
  }
}
export type PairView = ReturnType<typeof pairView>
