// Looks across profiles after each has been graded on its own. It can only lower a grade, and it never reads a missing,
// skipped, unsure or neutral answer as opposition. Stored scores are not changed. The tables belong to one edition,
// because they name that edition's questions and answers.
import type { Answer, Answers } from '@/lib/d8/bank'

/** What two contradictory profiles become when both would be a full match. Change it here only.
 * 'conflict' is a group of its own below the matches, and it is not counted among them. 'qualified' would keep both as matches. */
export const PAIR_STATE: 'conflict' | 'qualified' = 'conflict'

type Row = { slot: string; codes: string[] }
type Rule = { all: Row[]; note: string }
type Pair = [a: string, b: string, why: string, questions: string[]]
export type Tables = {
  names: Record<string, string>
  /** At most shared beliefs. */
  blocks: Record<string, Rule[]>
  /** At most a qualified match. */
  limits: Record<string, Rule[]>
  /** A full match needs these answers. */
  confirm: Record<string, Rule[]>
  /** A full match needs a real answer to one question of each group. Neutral is an answer. */
  deciding: Record<string, string[][]>
  incompatible: Pair[]
  mixes: [a: string, b: string, note: string][]
}
type Match = { kind?: string; grade?: string; policy?: string; baseline?: string; conflict?: Conflict; evidence?: { slot?: string; role?: string; value?: number }[] }
export type Against = { kind: 'conflict' | 'pair' | 'mix'; id: string; name: string; why: string; question: string }
export type Conflict = {
  /** The first thing found. A limited profile that also disagrees with another keeps its limit here and names the other in `with`. */
  kind: 'block' | 'limit' | 'confirm' | 'unanswered' | 'mix' | 'pair' | 'conflict'
  /** The person's answers this rests on, or the questions still open. */
  slots: string[]
  /** The other profiles, what each pair disagrees about and the question that settles it. */
  with?: Against[]
}

const shown = (grade?: string) => grade === 'full' || grade === 'qualified'
const unanswered = (v: unknown) => v === undefined || v === 'skip' || v === 'unsure'
const open = (v: unknown) => unanswered(v) || v === 'n'
const list = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
const plain = (name: string) => name.replace(/ \([A-Z]{2}\)$/, '')

export function reconcile(answers: Answers, rows: Record<string, unknown>, tables: Tables): Record<string, unknown> {
  const out = { ...rows }
  const at = (id: string) => out[id] as Match | undefined
  const holds = ({ slot, codes }: Row) => ([answers[slot]].flat() as Answer[]).some(v => codes.includes(String(v)))
  const met = (rules: Rule[] | undefined) => (rules ?? []).filter(rule => rule.all.every(holds))
  const slotsOf = (rules: Rule[]) => [...new Set(rules.flatMap(r => r.all.map(x => x.slot)))]
  const notes = (rules: Rule[]) => [...new Set(rules.map(r => r.note))].slice(0, 3).join(' ')
  const mark = (id: string, conflict: Conflict, text: string, grade?: string) => {
    const row = at(id)!
    const lower = grade && grade !== row.grade ? { grade, display: 'position', publishable: false } : {}
    const found = row.conflict ? { ...row.conflict, with: [...(row.conflict.with ?? []), ...(conflict.with ?? [])] } : conflict
    out[id] = { ...row, ...lower, baseline: row.baseline ?? row.grade, policy: [text, row.policy].filter(Boolean).join(' '), conflict: found }
  }
  for (const id of Object.keys(rows)) {
    if (!shown(at(id)?.grade)) continue
    const against = met(tables.blocks[id])
    if (against.length) {
      mark(id, { kind: 'block', slots: slotsOf(against) }, `${against.length > 1 ? 'Some of your answers rule' : 'One answer rules'} out a match. ${notes(against)}`, 'shared')
      continue
    }
    if (at(id)?.grade !== 'full') continue
    const limits = met(tables.limits[id])
    if (limits.length) {
      mark(id, { kind: 'limit', slots: slotsOf(limits) }, `${limits.length > 1 ? 'Some of your answers limit' : 'One answer limits'} this match. ${notes(limits)}`, 'qualified')
      continue
    }
    const missing = (tables.confirm[id] ?? []).filter(rule => !rule.all.every(holds))
    if (missing.length) {
      mark(id, { kind: 'confirm', slots: slotsOf(missing) }, notes(missing), 'qualified')
      continue
    }
    const undecided = (tables.deciding[id] ?? []).filter(group => group.every(slot => unanswered(answers[slot]))).map(group => group[0])
    if (undecided.length) mark(id, { kind: 'unanswered', slots: undecided },
      `${undecided.length > 1 ? 'Questions' : 'A question'} that could decide this match ${undecided.length > 1 ? 'have' : 'has'} no answer from you.`, 'qualified')
  }
  // Collect first, so the result does not depend on the order of the tables.
  const grades = Object.fromEntries(Object.keys(out).map(id => [id, at(id)?.grade]))
  const both = (a: string, b: string) => grades[a] === 'full' && grades[b] === 'full'
  const support = (id: string) => [...new Set((at(id)?.evidence ?? []).filter(e => e.role === 'Core' && (e.value ?? 0) > 0 && e.slot && e.slot in answers).map(e => e.slot!))]
  const facing = new Map<string, { clash: Against[]; beside: Against[] }>()
  for (const [a, b, why, questions] of tables.incompatible) {
    if (!shown(grades[a]) || !shown(grades[b])) continue
    const question = questions.find(slot => open(answers[slot])) ?? questions[0]
    for (const [x, y] of [[a, b], [b, a]]) {
      const entry = facing.get(x) ?? { clash: [], beside: [] }
      const kind = both(a, b) ? 'clash' : 'beside'
      entry[kind].push({ kind: kind === 'clash' ? 'conflict' : 'pair', id: y, name: plain(tables.names[y]), why, question })
      facing.set(x, entry)
    }
  }
  for (const [id, { clash, beside }] of facing) {
    if (clash.length) mark(id, { kind: 'conflict', slots: support(id), with: clash }, clash.length > 1
      ? `Your answers also meet the defining beliefs of ${list(clash.map(x => x.name))}, which cannot hold beside this view. Until that is settled, none of them is counted as a match.`
      : `Your answers also meet the defining beliefs of ${clash[0].name}, and the two cannot both hold. Until that is settled, neither is counted as a match.`, PAIR_STATE)
    else mark(id, { kind: 'pair', slots: support(id), with: beside }, `You are also close to ${list(beside.map(x => x.name))}, which ${beside.length > 1 ? 'disagree' : 'disagrees'} with this view.`)
  }
  for (const [a, b, note] of tables.mixes) {
    if (!shown(grades[a]) || !shown(grades[b]) || facing.get(a)?.clash.length || facing.get(b)?.clash.length) continue
    for (const [x, y] of [[a, b], [b, a]]) mark(x, { kind: 'mix', slots: support(x), with: [{ kind: 'mix', id: y, name: plain(tables.names[y]), why: note, question: '' }] },
      `A mix with ${plain(tables.names[y])}. ${note}`, 'qualified')
  }
  return out
}
