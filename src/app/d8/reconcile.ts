// Looks across profiles after each has been graded on its own. It can only lower a grade, and it never reads a missing,
// skipped, unsure or neutral answer as opposition. Stored scores are not changed. The tables belong to one edition,
// because they name that edition's questions and answers.
import type { Answer, Answers } from '@/lib/d8/bank'

/** What two contradictory profiles become when both would be a full match. Change it here only.
 * 'conflict' is a group of its own below the matches, and it is not counted among them. 'qualified' would keep both as matches. */
export const PAIR_STATE: 'conflict' | 'qualified' = 'conflict'

/** Which contradictory pairs move to that state. Change it here only.
 * 'full': both are full matches. Any other pair keeps both, each with a note.
 * 'weaker': also a qualified match beside a full one, which stays a match with a note, and two qualified ones.
 * 'any': every pair where both are at least qualified. */
export type PairRule = 'full' | 'weaker' | 'any'
export const PAIR_RULE: PairRule = 'full'

type Row = { slot: string; codes: string[] }
type Rule = { all: Row[]; note: string }
/** An answer that a full match needs. */
type Need = Rule & {
  /** More than the profile's sources ask. Another answer then holds the match at qualified and never rules it out. */
  strict?: boolean
  /** What makes the survey ask the question: any one of these groups. Someone who was never asked it is not held back by it. */
  opens?: Row[][]
}
type Pair = [a: string, b: string, why: string, questions: string[]]
export type Tables = {
  names: Record<string, string>
  /** At most shared beliefs. */
  blocks: Record<string, Rule[]>
  /** At most a qualified match. */
  limits: Record<string, Rule[]>
  /** A full match needs these answers. Another answer leaves shared beliefs. No answer, or one that takes no side, leaves a qualified match. */
  confirm: Record<string, Need[]>
  /** A full match needs a real answer to one question of each group. Neutral is an answer. */
  deciding: Record<string, string[][]>
  /** Answers such as “Another view” to one of these questions. They settle nothing, so the question counts as open. */
  noSide: Record<string, string[]>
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

export function reconcile(answers: Answers, rows: Record<string, unknown>, tables: Tables, rule: PairRule = PAIR_RULE): Record<string, unknown> {
  const out = { ...rows }
  const at = (id: string) => out[id] as Match | undefined
  const holds = ({ slot, codes }: Row) => ([answers[slot]].flat() as Answer[]).some(v => codes.includes(String(v)))
  const met = (rules: Rule[] | undefined) => (rules ?? []).filter(rule => rule.all.every(holds))
  const takesNoSide = (slot: string) => holds({ slot, codes: tables.noSide[slot] ?? [] })
  // An unticked box is not a rejection, so a checklist never counts as another answer.
  const another = ({ slot }: Row) => !open(answers[slot]) && !Array.isArray(answers[slot]) && !takesNoSide(slot)
  const neverAsked = (need: Need) => !!need.opens && need.all.every(({ slot }) => answers[slot] === undefined)
    && need.opens.flat().every(({ slot }) => !unanswered(answers[slot])) && !need.opens.some(group => group.every(holds))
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
      mark(id, { kind: 'block', slots: slotsOf(against) }, `${against.length > 1 ? 'Some of your answers rule' : 'One of your answers rules'} out a match. ${notes(against)}`, 'shared')
      continue
    }
    const missing = (tables.confirm[id] ?? []).filter(need => !need.all.every(holds) && !neverAsked(need))
    const contrary = missing.filter(need => !need.strict && need.all.some(row => !holds(row) && another(row)))
    if (contrary.length) {
      mark(id, { kind: 'confirm', slots: slotsOf(contrary) }, `${contrary.length > 1 ? 'Some of your answers go' : 'One of your answers goes'} against a belief this view turns on. ${notes(contrary)}`, 'shared')
      continue
    }
    if (at(id)?.grade !== 'full') continue
    const limits = met(tables.limits[id])
    if (limits.length) {
      mark(id, { kind: 'limit', slots: slotsOf(limits) }, `${limits.length > 1 ? 'Some of your answers keep' : 'One of your answers keeps'} this from being a full match. ${notes(limits)}`, 'qualified')
      continue
    }
    if (missing.length) {
      mark(id, { kind: 'confirm', slots: slotsOf(missing) }, notes(missing), 'qualified')
      continue
    }
    const undecided = (tables.deciding[id] ?? []).filter(group => group.every(slot => unanswered(answers[slot]) || takesNoSide(slot)))
    if (undecided.length) mark(id, { kind: 'unanswered', slots: undecided.map(group => group[0]) }, undecided.some(group => group.some(takesNoSide))
      ? 'Your answer to a question that could decide this match takes no side. So it stays qualified.'
      : `You have not answered ${undecided.length > 1 ? 'some questions' : 'one question'} that could decide this match. Until you do, it stays qualified.`, 'qualified')
  }
  // Collect first, so the result does not depend on the order of the tables.
  const grades = Object.fromEntries(Object.keys(out).map(id => [id, at(id)?.grade]))
  const moves = (x: string, y: string) => rule === 'any' || grades[x] === 'full' && grades[y] === 'full' || rule === 'weaker' && grades[x] === 'qualified'
  const support = (id: string) => [...new Set((at(id)?.evidence ?? []).filter(e => e.role === 'Core' && (e.value ?? 0) > 0 && e.slot && e.slot in answers).map(e => e.slot!))]
  const facing = new Map<string, { clash: Against[]; beside: Against[] }>()
  for (const [a, b, why, questions] of tables.incompatible) {
    if (!shown(grades[a]) || !shown(grades[b])) continue
    const question = questions.find(slot => open(answers[slot])) ?? questions[0]
    for (const [x, y] of [[a, b], [b, a]]) {
      const entry = facing.get(x) ?? { clash: [], beside: [] }
      const kind = moves(x, y) ? 'clash' : 'beside'
      entry[kind].push({ kind: kind === 'clash' ? 'conflict' : 'pair', id: y, name: plain(tables.names[y]), why, question })
      facing.set(x, entry)
    }
  }
  for (const [id, { clash, beside }] of facing) {
    if (clash.length) {
      const names = list(clash.map(x => x.name)), many = clash.length > 1
      mark(id, { kind: 'conflict', slots: support(id), with: clash }, grades[id] === 'qualified' && clash.every(x => grades[x.id] === 'full') && rule === 'weaker'
        ? `Your answers fit ${names} more fully, and ${many ? 'those views contradict' : 'that view contradicts'} this one. So this one is not counted as a match.`
        : grades[id] === 'full' && clash.every(x => grades[x.id] === 'full')
          ? many ? `Your answers also fit the defining beliefs of ${names}, which contradict this view. Until that is settled, none of them is counted as a match.`
            : `Your answers also fit the defining beliefs of ${names}, and the two views contradict each other. Until that is settled, neither is counted as a match.`
          : `Your answers also fit ${names}, which ${many ? 'contradict' : 'contradicts'} this view. Until that is settled, this one is not counted as a match.`, PAIR_STATE)
    }
    else mark(id, { kind: 'pair', slots: support(id), with: beside }, `Your answers also come close to ${list(beside.map(x => x.name))}, which ${beside.length > 1 ? 'disagree' : 'disagrees'} with this view.`)
  }
  for (const [a, b, note] of tables.mixes) {
    if (!shown(grades[a]) || !shown(grades[b]) || facing.get(a)?.clash.length || facing.get(b)?.clash.length) continue
    for (const [x, y] of [[a, b], [b, a]]) mark(x, { kind: 'mix', slots: support(x), with: [{ kind: 'mix', id: y, name: plain(tables.names[y]), why: note, question: '' }] },
      `Your answers mix this view with ${plain(tables.names[y])}. ${note}`, 'qualified')
  }
  return out
}
