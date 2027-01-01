// The matching step of the cases-3 edition: the last thing presentProfiles does for that edition, and for no other.
import catalog from '@/lib/d8/cases-3-catalog.json'
import { names } from '@/lib/d8/cases-3-profiles'
import stances from '@/lib/d8/cases-3-stances.json'
import type { Answers } from '@/lib/d8/bank'
import { reconcile, type Tables } from './reconcile'
import rules from './reconcile-cases-3.json'

// A comparison run names another way to decide a full match in CASES3_MODE, as in the scorer. The site never sets it.
const mode = (typeof process !== 'undefined' && process.env?.CASES3_MODE) || catalog.mode
export const cases3Tables = { ...rules, names, rules: catalog.rules, mode } as unknown as Tables

/** The issue stances have their own tables: pairs that cannot both match, and none of the lists about the 82 profiles. */
export const stanceTables = {
  names: { ...names, ...stances.names }, rules: { ...catalog.rules, ...stances.rules }, mode, incompatible: stances.incompatible, gates: rules.gates, noSide: rules.noSide,
  findings: Object.keys(stances.kinds).filter(id => stances.kinds[id as keyof typeof stances.kinds] === 'Specific finding'),
  blocks: {}, limits: {}, confirm: {}, deciding: {}, mixes: [],
} as unknown as Tables

type Finding = { grade?: string; fields?: Record<string, { evidence?: { slot?: string }[] }> }
/** A finding on a single issue says nothing about someone who answered none of its questions. It then shows as “Not enough answers”, as a profile does. */
function unanswered(answers: Answers, row: unknown): unknown {
  const { grade, fields } = row as Finding, slots = Object.values(fields ?? {}).flatMap(f => f.evidence ?? []).flatMap(e => e.slot ?? [])
  return grade === 'hidden' && slots.length && slots.every(slot => [undefined, 'skip', 'unsure'].includes(answers[slot] as string | undefined)) ? { ...(row as Finding), display: 'insufficient' } : row
}

/** First the profiles among themselves, exactly as before there were stances. Then each stance, which may contradict another stance or a
 * profile that is still a match. Only the stances are taken from the second step, so no stance can move the grade of a profile. */
export function matchCases3(answers: Answers, rows: Record<string, unknown>): Record<string, unknown> {
  const isStance = (id: string) => id in stances.names, pick = (from: Record<string, unknown>, keep: (id: string) => boolean) => Object.fromEntries(Object.entries(from).filter(([id]) => keep(id)))
  const profiles = reconcile(answers, pick(rows, id => !isStance(id)), cases3Tables), held = Object.fromEntries(Object.entries(pick(rows, isStance)).map(([id, row]) => [id, stanceTables.findings.includes(id) ? unanswered(answers, row) : row]))
  return Object.keys(held).length ? { ...profiles, ...pick(reconcile(answers, { ...profiles, ...held }, stanceTables), isStance) } : profiles
}
