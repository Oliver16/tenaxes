// What an opened profile card says about each defining belief, for an edition whose scorer lists the beliefs it could not
// settle. Display only: it reads the graded row and the answers, and never changes a grade.
import type { Answer, Answers } from '@/lib/d8/bank'
import noPosition from './no-position-cases-3.json'

type Line = [slot: string, codes: string[]][]
type Rule = { role: string; family: string; support: Line[] }
type Evidence = { claim?: string; slot?: string; role?: string; value?: number }
type Row = {
  unsettled?: string[]; split?: { support: string[]; oppose: string[] }; evidence?: Evidence[]
  conflict?: { with?: { kind: string; id: string; question: string }[] }
}
/** A question that bears on an open belief, and why its answer leaves the belief open. An empty reason means that the
 * line with the answer already says it: not answered, skipped or unsure. */
export type Ask = { slot: string; why: '' | 'no side' | 'unsettled' }
/** What to say about another profile that contradicts this one: a question still open, or the two answers that collide. */
export type Clash = { ask: string } | { answers: [mine: string, theirs: string] }
/** Each belief is a list of claims, because the scorer counts claims of one family as one belief read in several ways. */
export type CardDetails = {
  agree: string[][]
  differ: string[][]
  both: { claims: string[]; support: string[]; oppose: string[] }[]
  open: { claims: string[]; asks: Ask[] }[]
  clash: Record<string, Clash>
}

const given = (v: Answer | undefined) => ([v].flat() as (string | undefined)[]).filter((c): c is string => c !== undefined)
const missing = (v: Answer | undefined) => v === undefined || v === 'skip' || v === 'unsure'
/** An answer that takes no position, as the scorer reads it (NO_POSITION in d8_runtime/_cases3/answers.py). */
function takesNoSide(slot: string, v: Answer | undefined): boolean {
  const none = [...(noPosition.definite.includes(slot) ? ['n'] : noPosition.always), ...((noPosition.more as Record<string, string[]>)[slot] ?? [])]
  return !missing(v) && given(v).every(c => none.includes(c))
}
const unique = <T,>(list: T[]) => [...new Set(list)]
const topic = (slot: string) => slot.split('/')[0]

/** The questions that still bear on an open belief: on each way to support it, the ones not answered that way. */
function asksFor(rules: Rule[], answers: Answers): Ask[] {
  const ways = rules.flatMap(r => r.support).map(line => {
    const left = line.filter(([slot, codes]) => takesNoSide(slot, answers[slot]) || !given(answers[slot]).some(c => codes.includes(c)))
    // Some answers count only when nothing else is ticked, which these lines do not say. Then every question is listed.
    return (left.length ? left : line).map(([slot]) => slot)
  })
  // A question that the survey never put to this person helps only if every way goes through one.
  const asked = ways.filter(way => way.every(slot => answers[slot] !== undefined))
  return unique((asked.length ? asked : ways).flat()).map(slot => ({
    slot, why: missing(answers[slot]) ? '' : takesNoSide(slot, answers[slot]) ? 'no side' : 'unsettled',
  }))
}

/** One answer behind each of two profiles that contradict each other. */
function collision(mine: Row, theirs: Row | undefined, question: string): [string, string] | undefined {
  const backs = (row?: Row) => unique((row?.evidence ?? []).filter(e => e.role === 'Core' && (e.value ?? 0) > 0 && e.slot).map(e => e.slot!))
  const against = (row?: Row) => new Set((row?.evidence ?? []).filter(e => (e.value ?? 0) < 0).map(e => e.slot))
  // First the question the two disagree about, then an answer that counts against the other view, then the same topic.
  const ranked = (row: Row | undefined, other: Row | undefined) => {
    const harm = against(other), rank = (slot: string) => slot === question ? 0 : harm.has(slot) ? 1 : topic(slot) === topic(question) ? 2 : 3
    return backs(row).map((slot, i) => ({ slot, rank: rank(slot), i })).sort((a, b) => a.rank - b.rank || a.i - b.i)
  }
  const pairs = ranked(mine, theirs).flatMap(a => ranked(theirs, mine).filter(b => b.slot !== a.slot).map(b => ({ a, b })))
  const best = pairs.sort((x, y) => x.a.rank + x.b.rank - y.a.rank - y.b.rank)[0]
  return best && [best.a.slot, best.b.slot]
}

/** Details for every row of one result whose scorer listed what it could not settle. Other rows get none. */
export function cardDetails(answers: Answers, rows: Record<string, unknown>, catalog: Record<string, unknown>): Record<string, CardDetails> {
  const out: Record<string, CardDetails> = {}
  for (const [id, raw] of Object.entries(rows)) {
    const row = raw as Row
    if (!Array.isArray(row?.unsettled)) continue
    const rules = (catalog[id] ?? {}) as Record<string, Rule>, card: CardDetails = { agree: [], differ: [], both: [], open: [], clash: {} }
    const families: Record<string, string[]> = {}
    for (const [claim, rule] of Object.entries(rules)) if (rule.role === 'Core') (families[rule.family] ??= []).push(claim)
    for (const claims of Object.values(families)) {
      const yes = claims.filter(c => row.split?.support.includes(c)), no = claims.filter(c => row.split?.oppose.includes(c))
      const behind = (sign: 1 | -1) => unique((row.evidence ?? []).filter(e => e.claim && claims.includes(e.claim) && (e.value ?? 0) * sign > 0 && e.slot).map(e => e.slot!))
      if (yes.length && no.length) {
        // A question that only helps on one side and decides the other is shown where it decides.
        const support = behind(1), oppose = behind(-1), only = support.filter(slot => !oppose.includes(slot))
        card.both.push({ claims: unique([...yes, ...no]), support: only.length ? only : support, oppose })
      }
      else if (yes.length) card.agree.push(yes)
      else if (no.length) card.differ.push(no)
      else card.open.push({ claims, asks: asksFor(claims.map(c => rules[c]), answers) })
    }
    for (const { id: other, question } of row.conflict?.with ?? []) {
      if (!question) continue
      const found = missing(answers[question]) || takesNoSide(question, answers[question]) ? undefined : collision(row, rows[other] as Row | undefined, question)
      if (found) card.clash[other] = { answers: found }
      else if (missing(answers[question]) || takesNoSide(question, answers[question])) card.clash[other] = { ask: question }
    }
    out[id] = card
  }
  return out
}
