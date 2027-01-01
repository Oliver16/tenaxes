import { presentProfiles } from './profile-presentation'
import { withEvaluatedRules } from './evaluated-claims'
// Turns one real result (answers + the 82 profile records) into the view model the genome renderer draws.
// Display only: nothing here feeds scoring or matching. The reading list, chromosomes, comparison rule, tension
// pairs and overlay routing all come from genome-readings.json, which tools/make_readings.py trims from
// docs/d8-renderer.json. One visible band is one question-level reading; nothing is averaged across readings.
import { questions, type Answer, type Answers } from '@/lib/d8/bank'
import { editionKey, isModular } from '@/lib/d8/edition'
import { editions, type EditionKey } from '@/lib/d8/editions'
import { questionsForEdition } from '@/lib/d8/survey-questions'
import catalogJson from '@/lib/d8/catalog.json'
import { promptsForEdition } from './application-prompts'
import { applicationReadings, type ApplicationReading } from './application-readings'
import readingsJson from './genome-readings.json'

type Case = { slot: string; map: Record<string, number | null> }
type Reading = {
  t: string; g: string; slot: string; k: 'o' | 'c'
  lo?: string; hi?: string; map?: Record<string, number | null>
  codes?: string[]; ex?: string[]; multi?: number
  strong?: string[]; stops?: Record<string, string>; host?: string; cases?: Case[]
}
type Spec = {
  version: string; compare: string
  bands: Record<string, Reading>
  groups: Record<string, { name: string; detail: string[] }>
  chromosomes: { id: string; name: string; regions: { id: string; name: string; bands: string[] }[] }[]
  slots: Record<string, [string | null | undefined, string]>
  cases: { id: string; p: string; c: string; flags: [string, string][]; note: string }[]
  prompts: { id: string; kind: string; l: string; lc: string[]; lb: string; r: string; rc: string[]; rb: string; note: string }[]
  profiles: Record<string, string[]>
  kinds: Record<string, string>
}
const spec = readingsJson as unknown as Spec
const catalog = catalogJson as unknown as { names: Record<string, string>; rules: Record<string, unknown>; grouping: Record<string, unknown> }

export const READINGS_VERSION = '08.9-display-4'
export const COMPARISON_VERSION = spec.compare
/** The visible reading IDs, in genome order. */
export const VISIBLE_IDS: string[] = spec.chromosomes.flatMap(c => c.regions.flatMap(r => r.bands))

export type Status = 'answered' | 'neutral' | 'unsure' | 'skipped' | 'not asked'
/** [slot, answer label, status, tag (null | 'follow-up' | 'topic'), decides the band (0/1), position, concrete case (0/1), heading for a follow-up] */
export type Evidence = [string, string, Status, string | null, 0 | 1, number | null, 0 | 1, string?]
/** [position, in principle, in concrete cases, state] */
export type BandValue = [number | null, number | null, number | null, string]
/** A position that can be compared with another person's: a mapped number, or the chosen codes of a named answer. */
export type Comparable = number | string | null
export type Person = {
  name: string; w: BandValue[]; ev: Record<number, Evidence[]>; ps: Record<number, number[]>; cv: Comparable[]
  applications?: Record<number, ApplicationReading[]>
}

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)
const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null)
const codesOf = (v: Answer) => (Array.isArray(v) ? v : [v])
const index: Record<string, number> = {}
VISIBLE_IDS.forEach((id, i) => { index[id] = i })
const topicBands = new Map<string, number>()
const contextBands: Record<string, string> = {
  'EC-01':'EC-01~2', 'EC-02':'EC-02~2', 'W2b.c':'W2b.c~2',
}
VISIBLE_IDS.forEach((id, i) => {
  const reading = spec.bands[id]
  if ((contextBands[reading.g] ?? id) === id && !topicBands.has(reading.g)) topicBands.set(reading.g, i)
})
const resultBank = (edition?: string) => isModular(edition) ? questionsForEdition(edition) : questions

function label(slot: string, v: Answer, bank = questions): string {
  if (v === 'unsure') return 'Unsure'
  if (v === 'skip') return 'Skipped'
  const q = bank[slot]
  return codesOf(v).map(c => (q && has(q.options, c) ? q.options[c] : c)).join(' · ')
}

function status(slot: string, v: Answer | undefined): Status {
  if (v === undefined) return 'not asked'
  if (v === 'unsure') return 'unsure'
  if (v === 'skip') return 'skipped'
  const q = questions[slot]
  if (v === 'n' && q && q.ids.includes('sa') && q.ids.includes('sd')) return 'neutral'
  return 'answered'
}

/** One reading's position. Only its own question decides it; missing, unsure, skipped, neutral and unlisted answers stay distinct. */
function positionCodes(b: Reading, modern: boolean) {
  const codes = b.codes ?? []
  return modern && b.slot === 'EC-02/D08b/title' ? [...codes, 'working', 'private'] : codes
}

function position(b: Reading, answers: Answers, modern = false): { v: number | null; held: number[]; cv: Comparable; st: string } {
  const none = (st: string) => ({ v: null, held: [], cv: null, st })
  const a = has(answers, b.slot) ? answers[b.slot] : undefined
  const s = status(b.slot, a)
  if (a === undefined) return none('notasked')
  if (s === 'unsure') return none('unsure')
  if (s === 'skipped') return none('skipped')
  if (s === 'neutral') return none('nolean')
  const codes = codesOf(a)
  if (b.k === 'o') {
    const xs = codes.map(c => (b.map && has(b.map, c) ? b.map[c] : null)).filter((x): x is number => typeof x === 'number')
    if (xs.length !== codes.length || !xs.length) return none('offscale')
    const v = mean(xs) as number
    return { v, held: [], cv: v, st: 'value' }
  }
  const list = positionCodes(b, modern)
  if (!codes.length || codes.some(c => (b.ex ?? []).includes(c) || !list.includes(c))) return none('offscale')
  return { v: null, held: codes.map(c => list.indexOf(c)).sort((x, y) => x - y), cv: [...codes].sort().join('|'), st: 'position' }
}

/** Reads one set of answers into the visible bands. Used for the respondent and for anyone laid beside them. */
export function readPerson(answers: Answers, name: string, bank?: typeof questions, edition?: string): Person {
  bank ??= resultBank(edition)
  const w: BandValue[] = [], ev: Record<number, Evidence[]> = {}, ps: Record<number, number[]> = {}, cv: Comparable[] = []
  const applications: Record<number, ApplicationReading[]> = {}
  for (const finding of applicationReadings(answers, edition)) {
    const i = topicBands.get(finding.topic)
    if (i !== undefined && has(bank, finding.slot)) (applications[i] ??= []).push(finding)
  }
  const followUps: Record<string, string[]> = {}
  for (const [id, b] of Object.entries(spec.bands)) if (b.host) (followUps[b.host] ||= []).push(id)
  const row = (slot: string, tag: string | null, decides: 0 | 1, pos: number | null, isCase: 0 | 1, heading?: string): Evidence => {
    const a = has(answers, slot) ? answers[slot] : undefined
    return [slot, a === undefined ? '' : label(slot, a, bank), status(slot, a), tag, decides, pos, isCase, heading]
  }
  VISIBLE_IDS.forEach((id, i) => {
    const b = spec.bands[id], p = position(b, answers, isModular(edition))
    const caseVals: number[] = [], rows: Evidence[] = [row(b.slot, null, 1, p.v, 0)]
    for (const c of b.cases ?? []) {
      const a = has(answers, c.slot) ? answers[c.slot] : undefined
      const x = a !== undefined && typeof a === 'string' && has(c.map, a) ? c.map[a] : null
      if (typeof x === 'number') caseVals.push(x)
      rows.push(row(c.slot, null, 0, typeof x === 'number' ? x : null, 1))
    }
    // conditional readings appear under their host only when the respondent was routed to them
    for (const fid of followUps[id] ?? []) {
      const f = spec.bands[fid]
      if (!has(answers, f.slot)) continue
      rows.push(row(f.slot, 'follow-up', 0, position(f, answers).v, 0, f.t))
    }
    for (const slot of spec.groups[b.g]?.detail ?? []) if (has(bank, slot)) rows.push(row(slot, 'topic', 0, null, 0))
    w.push([p.v, p.v, mean(caseVals), p.st]); ev[i] = rows; cv.push(p.cv)
    if (b.k === 'c') ps[i] = p.held
  })
  return Object.keys(applications).length ? { name, w, ev, ps, cv, applications } : { name, w, ev, ps, cv }
}

const hit = (v: Answer | undefined, codes: string[]) => v !== undefined && codesOf(v).some(c => codes.includes(c))
/** The visible band a reading is shown under: itself, or its host for a follow-up. */
const shownAt = (id: string): number | undefined => {
  const b = spec.bands[id]
  return b ? index[b.host ?? id] : undefined
}

/** Explicit question pairs worth a second look. Review prompts only: never a penalty, never a contradiction verdict. */
function tensions(answers: Answers, bank: typeof questions, edition?: string) {
  const side = (slot: string, bi: number) => ({
    slot, band: VISIBLE_IDS[bi], bi,
    question: slot.startsWith('NEW/') ? [bank[slot]?.lead, bank[slot]?.stem].filter(Boolean).join(' ') : bank[slot]?.stem ?? slot,
    answer: label(slot, answers[slot], bank),
  })
  const out: { id: string; kind: string; note: string; left: ReturnType<typeof side>; right: ReturnType<typeof side> }[] = []
  const seen = new Set<string>()
  for (const c of spec.cases) {
    const p = answers[c.p], k = answers[c.c], bi = shownAt(c.id)
    if (bi === undefined || typeof p !== 'string' || typeof k !== 'string') continue
    if (c.flags.some(([x, y]) => x === p && y === k)) out.push({ id: c.p + '|' + c.c, kind: 'principle and case', note: c.note, left: side(c.p, bi), right: side(c.c, bi) })
  }
  const prompts = [...spec.prompts, ...promptsForEdition(edition)]
  for (const r of prompts) {
    if (!hit(answers[r.l], r.lc) || !hit(answers[r.r], r.rc)) continue
    const key = r.kind + '|' + [r.l, r.r].sort().join('|'), lb = shownAt(r.lb), rb = shownAt(r.rb)
    if (seen.has(key) || lb === undefined || rb === undefined) continue
    seen.add(key)
    const note = r.kind !== 'paired cases' ? r.note : isModular(edition)
      ? 'You drew a line between these two cases. Which detail mattered to you?'
      : bank !== questions ? 'These situations differ in more than one way. Which circumstances mattered to you?' : r.note
    out.push({ id: r.id, kind: r.kind, note, left: side(r.l, lb), right: side(r.r, rb) })
  }
  return out
}

type ProfileEvidence = { slot?: string; claim?: string; role?: string; value?: number; met?: boolean }
type ProfileField = { conflicts?: string[]; evidence?: ProfileEvidence[] }
type OverlayField = { Core: number | null; Typical: number | null; cond: boolean | null; conflicts: string[]; evidence: ProfileEvidence[] }

/**
 * Routes each profile's saved evidence to the one reading its question decides. Evidence from cases, details and
 * follow-ups never colours a band, and nothing is spread to sibling readings or inferred from missing answers.
 */
function overlay(scores: Record<string, unknown>, me: Person): Record<string, Record<string, OverlayField>> {
  const out: Record<string, Record<string, OverlayField>> = {}
  for (const [pid, raw] of Object.entries(scores)) {
    const fields = (raw as { fields?: Record<string, ProfileField> } | null)?.fields
    if (!fields || typeof fields !== 'object') continue
    const acc: Record<string, { core: number[]; typ: number[]; cond: boolean[]; conflicts: Set<string>; evidence: ProfileEvidence[] }> = {}
    for (const f of Object.values(fields)) {
      for (const e of f?.evidence ?? []) {
        const s = e.slot !== undefined && has(spec.slots, e.slot) ? spec.slots[e.slot] : undefined
        if (!s || !s[0] || (s[1] !== 'direct' && s[1] !== 'choice')) continue
        const bi = index[s[0]]
        if (bi === undefined || me.cv[bi] === null) continue
        const a = (acc[s[0]] ||= { core: [], typ: [], cond: [], conflicts: new Set(), evidence: [] })
        a.evidence.push(e)
        if (typeof e.met === 'boolean') a.cond.push(e.met)
        else if (typeof e.value === 'number' && e.value !== 0) {
          if (e.role === 'Core') a.core.push(e.value)
          else if (e.role === 'Typical') a.typ.push(e.value)
        }
        if (e.claim && (f.conflicts ?? []).includes(e.claim)) a.conflicts.add(e.claim)
      }
    }
    out[pid] = Object.fromEntries(Object.entries(acc).map(([id, a]) => [id, {
      Core: mean(a.core), Typical: mean(a.typ), cond: a.cond.length ? a.cond.every(Boolean) : null,
      conflicts: [...a.conflicts], evidence: a.evidence,
    }]))
  }
  return out
}

export function buildGenome(answers: Answers, scores: Record<string, unknown>, bank?: typeof questions, edition?: string) {
  bank ??= resultBank(edition)
  const me = readPerson(answers, 'You', bank, edition)
  const chars = VISIBLE_IDS.map(id => {
    const b = spec.bands[id], q = bank[b.slot]
    return {
      id, t: b.t, lo: b.lo ?? '', hi: b.hi ?? '', fam: spec.groups[b.g]?.name ?? '', scaled: b.k === 'o', review: false,
      kind: '', form: b.k === 'o' ? 'two-ended' : 'named', rel: [] as string[],
      strong: b.strong ?? null, stops: b.stops ?? null,
      pos: b.k === 'c' ? { type: b.multi ? 'set' : 'named', labels: positionCodes(b, isModular(edition)).map(c => (q && has(q.options, c) ? q.options[c] : c)) } : null,
    }
  })
  const regionOf: Record<string, string> = {}
  spec.chromosomes.forEach(c => c.regions.forEach(r => r.bands.forEach(b => { regionOf[b] = r.id })))
  const me01 = '01'
  const D = {
    chars,
    chr: spec.chromosomes.map(c => ({ id: c.id, name: c.name, regions: c.regions.map(r => ({ id: r.id, name: r.name, bands: r.bands.map(b => index[b]) })) })),
    people: [me] as Person[],
    rv: { [me01]: tensions(answers, bank, edition) },
    prof: Object.fromEntries(Object.entries(spec.profiles).map(([id, bands]) => [id, [...new Set(bands.map(b => regionOf[b]).filter(Boolean))]])),
    kind: spec.kinds,
  }
  const C = {
    names: catalog.names, rules: catalog.rules, grouping: catalog.grouping,
    people: { [me01]: withEvaluatedRules(presentProfiles(answers,scores,edition), catalog.rules, slot => has(bank!, slot)) }, answers: { [me01]: answers }, questions: bank,
    overlay: overlay(scores, me),
  }
  return { D, C }
}

// A bare historical comparison version is readable but has no proven edition.
export function comparisonVersion(edition?: string) {
  const key = editionKey(edition)
  if (!key) throw Error('Unknown edition')
  return COMPARISON_VERSION + '/' + key
}
/** Every version a stored link may carry, with the edition it proves. */
const acceptedVersions = new Map<string, EditionKey | undefined>([[COMPARISON_VERSION, undefined],
  ...(Object.keys(editions) as EditionKey[]).map(key => [COMPARISON_VERSION + '/' + key, key] as const)])
const modularVersion = (version: string) => {
  const key = acceptedVersions.get(version)
  return !!key && editions[key].modular
}
/** A shared snapshot in the visible-positions format. */
export type SharedPositions = { version: string; positions: Record<string, Comparable> }
export function isSharedPositions(x: unknown): x is SharedPositions {
  if (!x || typeof x !== 'object') return false
  const g = x as SharedPositions
  if (!acceptedVersions.has(g.version) || !g.positions || typeof g.positions !== 'object' || Array.isArray(g.positions)) return false
  const keys = Object.keys(g.positions)
  return keys.length === VISIBLE_IDS.length && VISIBLE_IDS.every(id => {
    const v = g.positions[id], b = spec.bands[id]
    if (v === null) return true
    if (b.k === 'o') return typeof v === 'number' && Number.isInteger(v) && Math.abs(v) <= 100
    return typeof v === 'string' && v.length > 0 && v.split('|').every(c => positionCodes(b, modularVersion(g.version)).includes(c) && !(b.ex ?? []).includes(c))
  })
}
/** Lays a shared snapshot beside the respondent. It carries positions only, so a blank band has no stated reason. */
export function personFromPositions(g: SharedPositions, name: string): Person {
  const w: BandValue[] = [], ps: Record<number, number[]> = {}, cv: Comparable[] = []
  VISIBLE_IDS.forEach((id, i) => {
    const v = g.positions[id], b = spec.bands[id]
    if (typeof v === 'number') w.push([v, v, null, 'value'])
    else if (typeof v === 'string') { w.push([null, null, null, 'position']); ps[i] = v.split('|').map(c => positionCodes(b, modularVersion(g.version)).indexOf(c)).sort((x, y) => x - y) }
    else { w.push([null, null, null, 'noshare']); if (b.k === 'c') ps[i] = [] }
    cv.push(v ?? null)
  })
  return { name, w, ev: {}, ps, cv }
}

/**
 * The only thing a share link may carry: the versioned visible positions. No answers, cases, follow-ups or profile evidence.
 * For Codex's snapshot code; nothing calls it yet.
 */
export function visiblePositions(answers: Answers, edition?: string): { version: string; positions: Record<string, Comparable> } {
  const me = readPerson(answers, '', undefined, edition)
  return { version: comparisonVersion(edition), positions: Object.fromEntries(VISIBLE_IDS.map((id, i) => [id, me.cv[i]])) }
}
