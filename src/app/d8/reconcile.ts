// Looks across profiles after each has been graded on its own. It can only lower a grade, and it never reads a missing,
// skipped, unsure or neutral answer as opposition. Stored scores are not changed. The tables belong to one edition,
// because they name that edition's questions and answers.
import type { Answer, Answers } from '@/lib/d8/bank'

/** Which contradictory pairs are both moved to "In conflict", a group below the matches. Change it here only.
 * In every setting two full matches both move, and a qualified match beside a full one moves while the full one stays.
 * The order of grades needs that: otherwise an answer against a profile could take it from "In conflict" to a match.
 * 'full': nothing more. Two qualified ones both stay, each with a note.
 * 'both': two qualified ones move as well.
 * 'any': every pair where both are at least qualified, so a full match moves beside a qualified one. */
export type PairRule = 'full' | 'both' | 'any'
export const PAIR_RULE: PairRule = 'both'

type Row = { slot: string; codes: string[] }
type Rule = { all: Row[]; note: string }
/** An answer that a full match needs. */
type Need = Rule & {
  /** A holder can answer otherwise. Another answer then holds the match at qualified and never rules it out. */
  strict?: boolean
}
/** What makes the survey ask a follow-up: these answers, or anything but them. */
type Gate = Row & { unless?: boolean }
type Pair = [a: string, b: string, why: string, questions: string[]]
export type Tables = {
  names: Record<string, string>
  /** At most shared beliefs. */
  blocks: Record<string, Rule[]>
  /** At most a qualified match. */
  limits: Record<string, Rule[]>
  /** A full match needs these answers. Another answer leaves shared beliefs. No answer, or one that takes no side, leaves a qualified match. */
  confirm: Record<string, Need[]>
  /** A full match needs one of the named answers from each group. Any other answer leaves it qualified. */
  deciding: Record<string, Row[][]>
  /** Findings about an arrangement, not views a person holds. They are never matches and contradict no profile. */
  findings: string[]
  /** Answers such as “Another view” to a question a full match needs. They settle nothing, so the question counts as open. */
  noSide: Record<string, string[]>
  /** For each follow-up these tables read: any one of these groups opens it. */
  gates: Record<string, Gate[][]>
  incompatible: Pair[]
  /** The published beliefs, so that a card can name the one that is still open and the question that would settle it. */
  rules?: Record<string, Record<string, { claim?: string; family?: string; role?: string; kind?: string; support: [slot: string, codes: string[]][][]
    /** Boxes that count only when no other box is ticked. */
    alone?: { support?: Record<string, string[]> }
    /** Answers that keep a line from counting, one entry for each line of `support`. */
    unless?: { support?: [slot: string, codes: string[]][][] } }>>
  mixes: [a: string, b: string, note: string][]
  /** How a full match is decided (scripts/cases-3/settings.json). Only the first value asks for every defining belief. */
  mode?: 'minimum-three-defining' | 'by-kind' | 'irreducible-plus-evidence'
}
type Match = { kind?: string; grade?: string; policy?: string; baseline?: string; conflict?: Conflict; rests?: string[]; unsettled?: string[]; against?: string[]; evidence?: { claim?: string; slot?: string; role?: string; value?: number }[] }
export type Against = { kind: 'conflict' | 'pair' | 'mix'; id: string; name: string; why: string; question: string }
export type Conflict = {
  /** The first thing found. A limited profile that also disagrees with another keeps its limit here and names the other in `with`. */
  kind: 'block' | 'limit' | 'confirm' | 'unanswered' | 'unsettled' | 'against' | 'few' | 'mix' | 'pair' | 'conflict'
  /** The person's answers this rests on, or the questions still open. */
  slots: string[]
  /** The other profiles, what each pair disagrees about and the question that settles it. */
  with?: Against[]
}

const shown = (grade?: string) => grade === 'full' || grade === 'qualified'
const unanswered = (v: unknown) => v === undefined || v === 'skip' || v === 'unsure'
const open = (v: unknown) => unanswered(v) || v === 'n'
const list = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
/** A profile's name without the short code some names end with. */
export const plain = (name: string) => name.replace(/ \([A-Z]{2}\)$/, '')

export function reconcile(given: Answers, rows: Record<string, unknown>, tables: Tables, rule: PairRule = PAIR_RULE): Record<string, unknown> {
  const out = { ...rows }, answers = { ...given }, strictly = !tables.mode || tables.mode === 'minimum-three-defining', counted = tables.mode === 'irreducible-plus-evidence'
  const at = (id: string) => out[id] as Match | undefined
  const holds = ({ slot, codes }: Row) => ([answers[slot]].flat() as Answer[]).some(v => codes.includes(String(v)))
  const met = (rules: Rule[] | undefined) => (rules ?? []).filter(rule => rule.all.every(holds))
  const takesNoSide = (slot: string) => holds({ slot, codes: tables.noSide[slot] ?? [] })
  // An unticked box is not a rejection, so a checklist never counts as another answer.
  const another = ({ slot }: Row) => !open(answers[slot]) && !Array.isArray(answers[slot]) && !takesNoSide(slot)
  const closed = (slot: string, settled: (v: unknown) => boolean) => !!tables.gates[slot] && tables.gates[slot].flat().every(gate => settled(answers[gate.slot]))
    && !tables.gates[slot].some(group => group.every(gate => holds(gate) !== !!gate.unless))
  // Someone the survey never asked is not held back by the question, once it is known that it would not ask.
  const neverAsked = (need: Need) => need.all.every(({ slot }) => answers[slot] === undefined && closed(slot, v => !unanswered(v)))
  // An answer to a follow-up that the survey has closed counts for nothing, as in the scorer.
  for (let shut; (shut = Object.keys(answers).filter(slot => closed(slot, v => v !== undefined))).length;) for (const slot of shut) delete answers[slot]
  const slotsOf = (rules: Rule[]) => [...new Set(rules.flatMap(r => r.all.map(x => x.slot)))]
  const notes = (rules: Rule[]) => [...new Set(rules.map(r => r.note))].slice(0, 3).join(' ')
  // Where an answer is evidence and not a requirement, its note says what a holder usually thinks.
  const typical = (rules: Rule[]) => notes(rules).replace(/A full match needs you to /g, 'A typical holder would ').replace(/A full match needs (\w+) to be your /g, 'For a typical holder, $1 would be the ')
  const mark = (id: string, conflict: Conflict, text: string, grade?: string) => {
    const row = at(id)!
    const lower = grade && grade !== row.grade ? { grade, display: 'position', publishable: false } : {}
    const found = row.conflict ? { ...row.conflict, with: [...(row.conflict.with ?? []), ...(conflict.with ?? [])] } : conflict
    out[id] = { ...row, ...lower, baseline: row.baseline ?? row.grade, policy: [text, row.policy].filter(Boolean).join(' '), conflict: found }
  }
  // The order of these steps is what keeps an answer against a profile, or a question left open, from improving it:
  // full, qualified, in conflict, shared beliefs, not a match.
  // 1. Answers that rule a profile out. A narrow finding goes through this as well.
  // 2. Answers that leave at most a qualified match.
  const waiting: Record<string, { conflict: Conflict; text: string }> = {}
  for (const id of Object.keys(rows)) {
    const grade = at(id)?.grade
    if (!shown(grade) && grade !== 'scoped' && !(grade === 'shared' && tables.findings.includes(id))) continue
    const stops = met(tables.blocks[id])
    if (stops.length) {
      mark(id, { kind: 'block', slots: slotsOf(stops) }, `${stops.length > 1 ? 'Some of your answers rule' : 'One of your answers rules'} out a match. ${notes(stops)}`, tables.findings.includes(id) ? 'hidden' : 'shared')
      continue
    }
    if (!shown(grade)) continue
    const needed = tables.mode === 'by-kind' ? [] : (tables.confirm[id] ?? []).filter(need => !need.all.every(holds) && !neverAsked(need))
    const contrary = needed.filter(need => need.all.some(row => !holds(row) && another(row)))
    // Unless every belief is required, these answers are evidence: one that is open costs nothing, and a different one leaves a qualified match.
    const missing = strictly ? needed : contrary
    const ruledOut = strictly ? contrary.filter(need => !need.strict) : []
    if (ruledOut.length) {
      mark(id, { kind: 'confirm', slots: slotsOf(ruledOut) }, `${ruledOut.length > 1 ? 'Some of your answers go' : 'One of your answers goes'} against a belief this view turns on. ${notes(ruledOut)}`, 'shared')
      continue
    }
    if (grade !== 'full') continue
    const limits = met(tables.limits[id])
    if (limits.length) {
      mark(id, { kind: 'limit', slots: slotsOf(limits) }, `${limits.length > 1 ? 'Some of your answers keep' : 'One of your answers keeps'} this from being a full match. ${notes(limits)}`, 'qualified')
      continue
    }
    if (contrary.length) {
      mark(id, { kind: 'confirm', slots: slotsOf(contrary) }, strictly ? notes(contrary) : `${typical(contrary)} You answered otherwise, so this match is qualified.`, 'qualified')
      continue
    }
    const against = counted ? at(id)?.against ?? [] : []
    if (against.length) {
      const contrary = against.filter(claim => tables.rules?.[id]?.[claim]?.role === 'Contradictory'), usual = against.filter(claim => !contrary.includes(claim))
      const names = usual.map(claim => `“${(tables.rules?.[id]?.[claim]?.claim ?? '').replace(/\.$/, '')}”`)
      mark(id, { kind: 'against', slots: [...new Set((at(id)?.evidence ?? []).filter(e => e.claim && against.includes(e.claim) && (e.value ?? 0) < 0).map(e => e.slot!))] },
        [usual.length && `You disagree, at least in one answer, with ${usual.length > 1 ? 'beliefs' : 'a belief'} that most holders share: ${list(names)}.`, contrary.length && 'You hold a belief that this view rejects.', 'So this match is qualified.'].filter(Boolean).join(' '), 'qualified')
      continue
    }
    // Questions still open wait until the pairs are compared, so leaving one open never takes a profile out of a conflict.
    if (missing.length) {
      waiting[id] = { conflict: { kind: 'confirm', slots: slotsOf(missing) }, text: notes(missing) }
      continue
    }
    const undecided = (tables.deciding[id] ?? []).filter(group => !group.some(row => holds(row))).map(group => group.find(row => another(row)) ?? group.find(row => !unanswered(answers[row.slot])) ?? group[0])
    if (!undecided.length) continue
    const plural = undecided.length > 1, given = undecided.some(row => !unanswered(answers[row.slot]))
    waiting[id] = { conflict: { kind: 'unanswered', slots: undecided.map(row => row.slot) }, text: given
      ? `Your answer${plural ? 's' : ''} to ${plural ? 'questions' : 'a question'} that could decide this match ${plural ? 'do' : 'does'} not settle it for this view. So it stays qualified.`
      : `You have not answered ${plural ? 'some questions' : 'one question'} that could decide this match. Until you do, it stays qualified.` }
  }
  // A full match has every defining belief. One that is open, for whatever reason, holds the match at qualified.
  const openBeliefs = (id: string) => {
    const claims = at(id)?.unsettled ?? [], all = tables.rules?.[id] ?? {}
    const toAsk = claims.flatMap(claim => {
      const lines = all[claim]?.support ?? [], alone = all[claim]?.alone?.support ?? {}, unless = all[claim]?.unless?.support ?? []
      // A box that must be ticked alone settles nothing beside another box, so its question is still open.
      const settles = (row: Row) => [answers[row.slot]].flat().length > 1 ? holds({ ...row, codes: row.codes.filter(code => !alone[row.slot]?.includes(code)) }) : holds(row)
      // The shortest way left to support it that the survey has not closed. An answer that keeps a line from counting leaves its question open too.
      const ways = lines.map((line, i) => [...line.filter(([slot, codes]) => !settles({ slot, codes })), ...(unless[i] ?? []).filter(([slot, codes]) => holds({ slot, codes }))].map(([slot]) => slot)).filter(way => way.length)
      return (ways.filter(way => !way.some(slot => closed(slot, v => v !== undefined))).sort((a, b) => a.length - b.length)[0] ?? ways[0] ?? [])
    })
    const names = claims.map(claim => `“${(all[claim]?.claim ?? '').replace(/\.$/, '')}”`)
    return claims.length ? { slots: [...new Set(toAsk)], text: `Your answers do not settle ${claims.length > 1 ? `${claims.length} of its defining beliefs` : 'one of its defining beliefs'}: ${list(names)}. A full match needs every one of them.` } : undefined
  }
  for (const id of Object.keys(rows)) {
    if (!shown(at(id)?.grade)) continue
    const left = openBeliefs(id)
    if (!left) continue
    if (at(id)!.grade === 'qualified') mark(id, { kind: 'unsettled', slots: left.slots }, left.text)
    else waiting[id] = { conflict: { kind: 'unsettled', slots: [...new Set([...left.slots, ...(waiting[id]?.conflict.slots ?? [])])] }, text: [left.text, waiting[id]?.text].filter(Boolean).join(' ') }
  }
  // 3. Contradictory pairs. Collect first, so the result does not depend on the order of the tables.
  const grades = Object.fromEntries(Object.keys(out).map(id => [id, tables.findings.includes(id) ? undefined : at(id)?.grade]))
  const moves = (x: string, y: string) => grades[y] === 'full' || rule === 'any' || rule === 'both' && grades[x] === 'qualified'
  const support = (id: string) => [...new Set((at(id)?.evidence ?? []).filter(e => e.role === 'Core' && (e.value ?? 0) > 0 && e.slot && e.slot in answers).map(e => e.slot!))]
  const usual = (id: string) => (at(id)?.evidence ?? []).filter(e => e.claim && tables.rules?.[id]?.[e.claim]?.kind === 'application' && (e.value ?? 0) > 0 && e.slot && e.slot in answers).map(e => e.slot!)
  /** Every question whose answers could count toward the three. */
  const bearing = (id: string) => new Set([...Object.values(tables.rules?.[id] ?? {}).filter(r => r.role === 'Core' || r.kind === 'application').flatMap(r => r.support.flat().map(([slot]) => slot)),
    ...[...(tables.confirm[id] ?? []).flatMap(need => need.all), ...(tables.deciding[id] ?? []).flat()].map(row => row.slot)])
  const resting = (id: string) => [...new Set([...support(id), ...(strictly ? [] : usual(id)), ...[...(tables.confirm[id] ?? []).flatMap(need => need.all), ...(tables.deciding[id] ?? []).flat()].filter(holds).map(row => row.slot)])]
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
      mark(id, { kind: 'conflict', slots: support(id), with: clash }, grades[id] === 'qualified' && clash.every(x => grades[x.id] === 'full')
        ? `Your answers fit ${names} more fully, and ${many ? 'those views contradict' : 'that view contradicts'} this one. So this one is not counted as a match.`
        : grades[id] === 'full' && clash.every(x => grades[x.id] === 'full')
          ? many ? `Your answers also fit the defining beliefs of ${names}, which contradict this view. Until that is settled, none of them is counted as a match.`
            : `Your answers also fit the defining beliefs of ${names}, and the two views contradict each other. Until that is settled, neither is counted as a match.`
          : `Your answers also fit ${names}, which ${many ? 'contradict' : 'contradicts'} this view. Until that is settled, this one is not counted as a match.`, 'conflict')
    }
    else mark(id, { kind: 'pair', slots: support(id), with: beside }, `Your answers also come close to ${list(beside.map(x => x.name))}, which ${beside.length > 1 ? 'disagree' : 'disagrees'} with this view.`)
  }
  // 4. Questions still open.
  for (const [id, { conflict, text }] of Object.entries(waiting)) if (at(id)?.grade === 'full') mark(id, conflict, text, 'qualified')
  for (const [a, b, note] of tables.mixes) {
    // Two full matches are a mix of both. A full match beside a qualified one keeps its grade, and only the other names the mix.
    if (!shown(at(a)?.grade) || !shown(at(b)?.grade)) continue
    const whole = [a, b].filter(id => at(id)!.grade === 'full')
    for (const [x, y] of [[a, b], [b, a]]) if (whole.length !== 1 || whole[0] !== x) mark(x, { kind: 'mix', slots: support(x), with: [{ kind: 'mix', id: y, name: plain(tables.names[y]), why: note, question: '' }] },
      `Your answers mix this view with ${plain(tables.names[y])}. ${note}`, 'qualified')
  }
  // 5. A finding is never a match. It says that these answers fit an arrangement, not that the person holds a view.
  for (const id of tables.findings) if (shown(at(id)?.grade)) out[id] = { ...at(id)!, baseline: at(id)!.baseline ?? at(id)!.grade, grade: 'scoped', display: 'position', publishable: false }
  // 6. What a match rests on: the answers that support its defining beliefs, and those it was required to have.
  for (const id of Object.keys(out)) {
    if (!shown(at(id)?.grade)) continue
    out[id] = { ...at(id)!, rests: resting(id) }
    // With fewer beliefs required, a full match must rest on three separate answers.
    const few = at(id)!.rests!.length, asked = bearing(id).size
    if (counted && at(id)!.grade === 'full' && few < 3) mark(id, { kind: 'few', slots: at(id)!.rests! }, asked < 3
      ? `The survey asks only ${asked === 1 ? 'one question' : 'two questions'} about this view so far. A full match needs answers to three, so this is as far as it can go.`
      : `Only ${few === 1 ? 'one of your answers supports' : 'two of your answers support'} this view. A full match needs three.`, 'qualified')
  }
  return out
}
