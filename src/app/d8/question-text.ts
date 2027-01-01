// How a question and its answers read on a results page, away from the survey card they were asked on.
import type { questions } from '@/lib/d8/bank'

type Bank = typeof questions
type Grid = { rows: { slot: string; label: string }[] }
/** Answer text without the marks that only the survey card turns into bold type or instructions. */
export const answerText = (text: string) => text.replace(/\*\*/g, '').replace(/\s*\(choose this alone\)/gi, '')
/** The setup, where there is one, and then the question. Without it two cases of a pair can read the same. */
export const askedText = (q: { lead?: string | null; stem: string }) => [q.lead, q.stem].filter(Boolean).join(' ')

/**
 * A bank as a results page shows it, for an edition whose setups belong to its questions. The setup is part of each
 * question, and a grid row that the question text does not name is added to it.
 */
export function resultQuestions(bank: Bank, grids: readonly Grid[]): Bank {
  const text = (slot: string) => bank[slot] && askedText(bank[slot])
  const rows = Object.fromEntries(grids.flatMap(({ rows }) =>
    new Set(rows.map(r => text(r.slot))).size < rows.length ? rows.map(r => [r.slot, r.label]) : []))
  return Object.fromEntries(Object.entries(bank).map(([slot, q]) => [slot, {
    ...q, lead: null, stem: askedText(q) + (rows[slot] ? ` **${rows[slot]}**` : ''),
    options: Object.fromEntries(Object.entries(q.options).map(([code, label]) => [code, answerText(label)])),
  }])) as Bank
}

const sentences = (text: string) => text.replace(/\*\*/g, '').replace(/([.?!]["”’]?) (?=[A-Z“"])/g, '$1\n').replace(/U\.S\.\n/g, 'U.S. ').split('\n')
/**
 * A question in short form, next to the one it is compared with: its first sentence that the other does not share, and
 * the sentence that asks for an answer.
 */
export function shortForm(text: string, other: string): string {
  const own = sentences(text), shared = new Set(sentences(other)), last = own.length - 1
  const first = Math.max(0, own.findIndex(s => !shared.has(s)))
  return first === last ? own[last] : own[first] + (first === last - 1 ? ' ' : ' … ') + own[last]
}
