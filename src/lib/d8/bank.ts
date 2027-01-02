import data from './bank.generated.json'
import additions from '../../../d8_runtime/cases-2-additions.json'
import extensionsJson from '../../../d8_runtime/cases-2-option-extensions.json'
import retirements from '../../../d8_runtime/cases-2-retired.json'
import moduleData from './cases-2-order.json'
import { isLoaded, once, survey } from './cases-3'
import { editionOf, isEdition, validOrder } from './edition'
import type { Edition } from './editions'

export type Answer = string | string[]
export type Answers = Record<string, Answer>
export type Question = {
  slot: string
  stem: string
  lead: string | null
  help: string | null
  multi: boolean
  ids: string[]
  options: Record<string, string>
  exclusive: string[]
  /** Pairs of answers that switch each other off. */
  apart?: string[][]
}
export type RoutedQuestion = Question & {
  when?: { id: string; values: string[] }[][]
  states?: Record<string, string | null>
  endorsedFrom?: Record<string, string>
}
export type SurveyModule = {
  id: string
  chapter: string
  lead: string
  part: number
  slots: string[]
}
export type Route = {
  /** Set on a modular route. Its cards come from the same edition. */
  edition?: string
  used: Answers
  remaining: string[]
  active: string[]
  limited: boolean
  modules?: SurveyModule[]
  draftAnswers?: Answers
}

const { questions: list, children, roots } = data as unknown as {
  questions: RoutedQuestion[]
  children: Record<string, string[]>
  roots: string[]
}
const bySlot: Record<string, RoutedQuestion> = Object.fromEntries(list.map(q => [q.slot, q]))
export const questions: Record<string, Question> = bySlot
export const order = list.map(q => q.slot)
const domains = order.slice(479, 484)
const pilots = order.slice(698)
const authority = 'G4a.a/D07e/authority'
const publicGoals = 'G4a.a/Common/1'
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)
const agrees = (v: Answer | undefined) => v === 'a' || v === 'sa'

// Repurposed screens have new IDs so their answers cannot stand in for older claims.
export const retiredCases2Slots: ReadonlySet<string> = new Set(retirements)
const optionExtensions: Record<string, Record<string, string>> = extensionsJson
const cases2BySlot: Record<string, RoutedQuestion> = {
  ...Object.fromEntries(list.filter(q => !retiredCases2Slots.has(q.slot)).map(q => {
    const extra = optionExtensions[q.slot]
    if (!extra) return [q.slot, q]
    const ids = q.ids.slice()
    const otherIndex = ids.indexOf(q.slot === 'EC-02/D08b/title' ? 'investors' : 'other')
    ids.splice(otherIndex < 0 ? ids.length : otherIndex, 0, ...Object.keys(extra))
    return [q.slot, { ...q, ids, options: { ...q.options, ...extra } }]
  })),
  ...additions,
}
export const cases2Bank: Record<string, Question> = cases2BySlot

const additionsAtEnd: Record<string, string[]> = {
  'com-repair': ['NEW/repair-neighborhood'],
  'env-need': ['NEW/flood-town'],
  'own-size': ['NEW/home-buyers'],
  'law-police': ['NEW/face-cameras'],
  'pol-tech': ['NEW/loan-program'],
  'tax-who': ['NEW/top-tax'],
  'int-ally': ['NEW/ally-starts-war'],
}
// These immediately follow their topic's question and its regular follow-ups.
const inlineSlots: Record<string, string[]> = {
  'BE-01/D08/identity': ['BE-01/P87/sustain'],
  'S1.b/Common/1': ['NEW/duty-own-government', 'NEW/duty-abusive-government', 'S1.b/P87/duty'],
  'W2b.c/D07e/threshold': ['W2b.c/P87/purposes'],
  'EC-25/D07c/equal-terms': ['NEW/last-store'],
}
const transitionSlots = ['EC-16/D07g/transition', 'EC-16/D07g/endpoint']
const transitionSlotSet = new Set(transitionSlots)
const transitionGoalSlots = ['PH-04/Common/1', 'PH-04/Common/2']
const ownership = 'EC-01/Common/1/Detail'
const collectiveOwnership = new Set<Answer>(['worker_coop', 'consumer_coop', 'public', 'community', 'social_mix', 'common'])
const cases2Roots = new Set([...roots, ...pilots, ...Object.keys(additions)])
const parents = new Map<string, string[]>()
for (const [parent, slots] of Object.entries(children)) {
  for (const slot of slots) parents.set(slot, [...(parents.get(slot) ?? []), parent])
}

type Bank = {
  questions: Record<string, RoutedQuestion>
  /** Questions that no other question opens. */
  roots: ReadonlySet<string>
  children: Record<string, string[]>
  parents: Map<string, string[]>
}
const cases3 = once((): Bank => {
  const { questions, roots, children } = survey().bank
  return { questions, roots: new Set(roots), children, parents: openedBy(children) }
})
const banks: Record<Edition['bank'], Bank> = {
  original: { questions: bySlot, roots: new Set([...roots, ...pilots]), children, parents },
  'cases-2': { questions: cases2BySlot, roots: cases2Roots, children, parents },
  get 'cases-3'() { return cases3() },
}
function openedBy(children: Record<string, string[]>) {
  const found = new Map<string, string[]>()
  for (const [parent, slots] of Object.entries(children)) {
    for (const slot of slots) found.set(slot, [...(found.get(slot) ?? []), parent])
  }
  return found
}
type Layout = {
  modules: Map<string, { chapter: string; lead: string; roots: string[] }>
  orders: string[][]
  additionsAtEnd: Record<string, string[]>
  inlineSlots: Record<string, string[]>
}
const layout3 = once((): Layout => {
  const { modules, orders } = survey().order
  return { modules: new Map(modules.map(m => [m.id, m])), orders, additionsAtEnd: {}, inlineSlots: {} }
})
const layouts: Record<NonNullable<Edition['layout']>, Layout> = {
  'cases-2': { modules: new Map(moduleData.modules.map(m => [m.id, m])), orders: moduleData.orders, additionsAtEnd, inlineSlots },
  get 'cases-3'() { return layout3() },
}

function valid(q: Question, v: unknown): v is Answer {
  if (v === 'skip' || v === 'unsure') return true
  if (!q.multi) return typeof v === 'string' && own(q.options, v)
  if (!Array.isArray(v) || !v.length || v.length > q.ids.length) return false
  const codes = new Set<string>()
  for (const id of v) {
    if (typeof id !== 'string' || !own(q.options, id) || codes.has(id)) return false
    if (v.length > 1 && q.exclusive.includes(id)) return false
    codes.add(id)
  }
  return !q.apart?.some(pair => pair.every(id => codes.has(id)))
}

/** A checklist after one box is pressed. Empty when the last box is cleared. */
export function ticked(q: Question, before: string[], code: string): string[] {
  if (before.includes(code)) return before.filter(c => c !== code)
  if (q.exclusive.includes(code)) return [code]
  const off = [...q.exclusive, ...(q.apart ?? []).filter(pair => pair.includes(code)).flat()]
  return [...before.filter(c => !off.includes(c)), code]
}

export function validateAnswers(value: unknown, edition?: string): value is Answers {
  if (!isEdition(edition) || !isLoaded(edition)) return false
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return false
  const bank = banks[editionOf(edition).bank].questions
  return Object.entries(value).every(([key,v]) => own(bank,key) && valid(bank[key],v))
}

export function choicesFor(slot: string, used: Answers, edition?: string): string[] {
  const bank = banks[editionOf(edition).bank].questions
  if (!own(bank, slot)) throw new TypeError('Unknown question')
  const {ids, endorsedFrom, exclusive} = bank[slot]
  if (!endorsedFrom) return ids.slice()
  return ids.filter(id => exclusive.includes(id) || agrees(used[endorsedFrom[id]]))
}

function signals(q: RoutedQuestion, v: Answer): string[] {
  if (v === 'skip' || v === 'unsure') return []
  if (Array.isArray(v)) return v
  if (!q.states) return [v]
  const signal = q.states[v]
  return signal ? [signal] : []
}

/**
 * The answers that opened a follow-up: one list for each of its conditions that holds. A condition that only keeps a
 * question open unless some answer was given names no answer, and neither does one met by "Not sure" or a skip.
 */
export function openers(slot: string, used: Answers, edition?: string): string[][] {
  const bank = banks[editionOf(edition).bank].questions
  return (bank[slot]?.when ?? []).flatMap(group => {
    const found: string[] = []
    for (const { id, values } of group) {
      const given = own(used, id) ? signals(bank[id], used[id]) : []
      if (values[0] === '$unless') { if (given.some(v => values.includes(v))) return []; continue }
      if (!own(used, id)) return []
      if (values.includes('$notAffirmed') ? given.includes('affirmed') : !given.some(v => values.includes('*') || values.includes(v))) return []
      if (used[id] !== 'skip' && used[id] !== 'unsure') found.push(id)
    }
    return found.length ? [found] : []
  })
}

// Exhaustive Draft 08 traversal. Only a reached question can open a child.
// Recompute from the roots so edits close stale branches on both client and server.
export function route(answers: Answers, edition?: string, orderIndex?: number): Route {
  if (!validateAnswers(answers, edition)) throw new TypeError('Invalid Draft 08 answers')
  const record = editionOf(edition)
  const layout = record.layout && layouts[record.layout]
  // The rules written into this function belong to the released editions. A self-contained bank states its own.
  const ruled = !record.selfContained
  if (layout && !validOrder(orderIndex)) throw new TypeError('Invalid survey order')
  const { questions: bank, children, parents, roots: starts } = banks[record.bank]
  const active: string[] = [], remaining: string[] = []
  const used: Answers = {}
  const evidence: Record<string,string[]> = {}
  const seen = new Set<string>()
  const modules: SurveyModule[] = []
  let currentModule: SurveyModule | undefined
  function matches(id: string, values: string[]) {
    // Open unless this answer was given. A question not yet answered, or never shown, does not close it.
    if (values[0] === '$unless') return !evidence[id]?.some(v => values.includes(v))
    if (!own(used, id)) return false
    if (values.includes('$notAffirmed')) return !evidence[id].includes('affirmed')
    return evidence[id].some(v => values.includes('*') || values.includes(v))
  }
  function visit(slot: string, extra = false) {
    if (seen.has(slot)) return
    if (layout && !own(bank, slot)) {
      for (const next of layout.inlineSlots[slot] ?? []) visit(next)
      return
    }
    const q = bank[slot]
    if (q.endorsedFrom && !Object.values(q.endorsedFrom).every(k => own(used,k))) return
    if (!extra && q.when && !q.when.some(group => group.every(({id,values}) => matches(id,values)))) return
    seen.add(slot)
    active.push(slot)
    currentModule?.slots.push(slot)
    const v = answers[slot]
    if (!own(answers,slot) || (q.endorsedFrom && Array.isArray(v) &&
      v.some(id => !choicesFor(slot,used,edition).includes(id)))) {
      remaining.push(slot)
    } else {
      used[slot] = v
      evidence[slot] = signals(q,v)
      for (const child of children[slot] ?? []) visit(child)
    }
    if (!layout) return
    if (ruled && slot === authority && agrees(used[authority]) && own(used,publicGoals) && used[publicGoals] !== 'experts') {
      for (const domain of domains) visit(domain,true)
    }
    for (const next of layout.inlineSlots[slot] ?? []) visit(next)
  }

  if (!layout) {
    for (const root of roots) visit(root)
    // genome87/packet.py supplements the base traversal after all regular branches.
    if (agrees(used[authority]) && used[publicGoals] !== 'experts') {
      for (const slot of domains) visit(slot,true)
    }
    for (const slot of pilots) visit(slot)
    return {used, remaining, active, limited:false}
  }

  const variant = layout.orders[orderIndex!]
  const partSize = Math.ceil(variant.length / 7)
  const transitionModule = variant[Math.max(variant.indexOf('chg-econ'), variant.indexOf('own-mix'))]
  for (const [index, id] of variant.entries()) {
    const mod = layout.modules.get(id)!
    currentModule = { id, chapter: mod.chapter, lead: mod.lead, part: 1 + Math.floor(index / partSize), slots: [] }
    for (const slot of mod.roots) {
      if (!ruled || !transitionSlotSet.has(slot)) visit(slot)
    }
    for (const slot of layout.additionsAtEnd[id] ?? []) visit(slot)
    if (ruled && id === transitionModule && transitionGoalSlots.some(slot => used[slot] === 'replace') && collectiveOwnership.has(used[ownership])) {
      for (const slot of transitionSlots) visit(slot)
    }
    if (currentModule.slots.length) modules.push(currentModule)
  }

  // A compatible answer can wait in a draft while a prerequisite is blank. Keep it out
  // of the visible route and scoring until that prerequisite actually opens the branch.
  const reachable = new Map<string, boolean>()
  const mightMatch = (id: string, predicate: () => boolean) => own(used,id) ? predicate() : couldReach(id)
  function hasPossiblePath(slot: string) {
    if (ruled && transitionSlotSet.has(slot)) {
      return transitionGoalSlots.some(id => mightMatch(id, () => used[id] === 'replace')) &&
        mightMatch(ownership, () => collectiveOwnership.has(used[ownership]))
    }
    if (ruled && domains.includes(slot) && mightMatch(publicGoals, () => used[publicGoals] !== 'experts') &&
      mightMatch(authority, () => agrees(used[authority]))) return true
    if (!starts.has(slot) && !parents.get(slot)?.some(couldReach)) return false
    const q = bank[slot]
    if (q.endorsedFrom && !Object.values(q.endorsedFrom).every(couldReach)) return false
    return !q.when || q.when.some(group => group.every(({id,values}) => (values[0] === '$unless' && !own(used,id)) || mightMatch(id, () => matches(id,values))))
  }
  function couldReach(slot: string): boolean {
    if (seen.has(slot)) return true
    if (reachable.has(slot)) return reachable.get(slot)!
    if (!own(bank,slot)) return false
    reachable.set(slot, false)
    const possible = hasPossiblePath(slot)
    reachable.set(slot, possible)
    return possible
  }
  const draftAnswers: Answers = { ...used }
  for (const [slot, value] of Object.entries(answers)) {
    if (!seen.has(slot) && couldReach(slot)) draftAnswers[slot] = value
  }
  return {used, remaining, active, limited:false, modules, draftAnswers, edition}
}
