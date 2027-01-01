import 'server-only'
// Drafts of changes to the unreleased edition. A draft is a row in d8_rule_drafts and nothing more: no survey or scorer
// reads that table. scripts/cases-3/apply_drafts.py puts approved ones into the repository.
import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import { asked, beliefValue, editable, EDITION, inWords, isProfile, locked, plain, profileName, questionValue, readOnly, roles, sharers, showTerms, type BeliefValue, type QuestionValue } from './matching-map'
import { parseLine, roleNames } from './rule-lines'

export const TABLE = 'd8_rule_drafts'
export const EXPORT_FORMAT = 'polyaxis-drafts/1'
export const statuses = ['draft', 'approved', 'applied', 'rejected'] as const
export type Status = (typeof statuses)[number]
export type DraftRow = {
  id: string; edition: string; item: string; note: string; status: Status; author_email: string | null; decided_email: string | null
  decided_at: string | null; created_at: string; updated_at: string; token: string; profile: string | null; old_answers: 'keep' | 'ask_again' | null
} & ({ kind: 'question'; base: QuestionValue; value: QuestionValue } | { kind: 'belief'; base: BeliefValue; value: BeliefValue })

const words = (max: number) => z.string().trim().max(max)
const two = (a: string, b: string) => z.object({ [a]: words(1000), [b]: words(1000) }).strict()
const question = z.object({
  setup: words(3000), prompt: words(2000).min(1, 'The question is empty'), help: words(3000),
  answers: z.array(z.object({ code: z.string().regex(/^[A-Za-z0-9_]{1,40}$/, 'An answer code may hold letters, digits and _'), label: words(600).min(1, 'An answer is empty') }).strict()).min(2, 'A question needs two answers or more').max(40),
  grid: two('heading', 'row').nullable(), second: two('setup', 'prompt').nullable(),
}).strict()
const lines = z.array(z.string().trim().min(1).max(4000)).max(40)
const belief = z.object({ claim: words(400).min(1, 'The sentence is empty'), role: z.enum(roles), support: lines.min(1, 'A belief needs a line that counts for it'), oppose: lines, shared: z.string().max(200).nullable() }).strict()
const common = { action: z.literal('save'), item: z.string().min(1).max(200), note: words(2000).min(1, 'Say why, in the note'), token: z.string().uuid().optional() }
export const requestSchema = z.union([
  z.object({ ...common, kind: z.literal('question'), seen: z.unknown(), value: question, old_answers: z.enum(['keep', 'ask_again'], 'Say whether earlier answers still count') }).strict(),
  z.object({ ...common, kind: z.literal('belief'), profile: z.string().max(64), seen: z.unknown(), value: belief }).strict(),
  z.object({ action: z.literal('status'), id: z.string().uuid(), token: z.string().uuid(), status: z.enum(statuses) }).strict(),
])
export type Save = Exclude<z.infer<typeof requestSchema>, { action: 'status' }>

/** What the repository that this server was built from holds now. */
export const current = (d: { kind: 'question' | 'belief'; item: string; profile?: string | null }) =>
  d.kind === 'question' ? (asked(d.item) ? questionValue(d.item) : undefined) : beliefValue(d.profile ?? '', d.item)

const clean = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
/** Throws an error that a person can act on, or returns the row to store. */
export function checkDraft(body: Save) {
  if (!editable()) throw Error('This edition is released, so its questions and rules are frozen')
  // stances.json is converted from files outside the repository, so the next conversion would undo an edit.
  if (body.kind === 'belief' && readOnly(body.profile)) throw Error('Issue stances and their findings are read-only here')
  const base = current(body)
  if (!base) throw Error(body.kind === 'question' ? 'Unknown question' : 'Unknown belief')
  if (body.kind === 'question' && locked(body.item)) throw Error(locked(body.item))
  const value = clean(body.value) as QuestionValue & BeliefValue
  // Setup text and the like are trimmed on arrival. The stored base stays exactly what the files hold.
  if (isDeepStrictEqual(value, clean(base))) throw Error('This draft changes nothing')
  if (body.kind === 'question') {
    const was = base as QuestionValue
    if (!was.grid !== !value.grid || !was.second !== !value.second) throw Error('The draft does not have the parts this question has')
    if (new Set(value.answers.map(a => a.code)).size < value.answers.length) throw Error('Two answers have the same code')
    if (new Set(value.answers.map(a => a.label)).size < value.answers.length) throw Error('Two answers read the same')
    if (value.answers.some(a => a.code === 'skip' || a.code === 'unsure')) throw Error('“skip” and “unsure” are not answer codes')
  } else {
    const was = base as BeliefValue
    if (value.shared !== null && value.shared !== was.shared) throw Error('A draft cannot point a belief at another shared one')
    for (const line of value.support) if (parseLine(line, asked).some(t => t.codes.some(c => c[0] === '~'))) throw Error('An empty box can count against a belief, never for it')
    for (const line of value.oppose) parseLine(line, asked)
    if (was.shared && !value.shared && ['claim', 'support', 'oppose'].every(k => isDeepStrictEqual(value[k as 'claim'], was[k as 'claim'])))
      throw Error('A separate copy has to differ from the shared belief')
  }
  return {
    edition: EDITION, kind: body.kind, item: body.item, profile: body.kind === 'belief' ? body.profile : null, base: clean(base), value, note: body.note,
    old_answers: body.kind === 'question' ? body.old_answers : null,
  }
}

const fields: Record<string, string> = { setup: 'Setup', prompt: 'Question', help: 'Help', answers: 'Answers', heading: 'Heading of the card', row: 'Row label', secondSetup: 'Setup when it comes second', secondPrompt: 'Question when it comes second', claim: 'Sentence', role: 'Role', support: 'Counts for it', oppose: 'Counts against it', shared: 'Where it applies' }
function inLines(d: DraftRow, value: QuestionValue | BeliefValue): Record<string, string[]> {
  if (d.kind === 'question') {
    const q = value as QuestionValue
    return { setup: [q.setup], prompt: [q.prompt], help: [q.help], answers: q.answers.map(a => a.label + '  [' + a.code + ']'), heading: [q.grid?.heading ?? ''], row: [q.grid?.row ?? ''], secondSetup: [q.second?.setup ?? ''], secondPrompt: [q.second?.prompt ?? ''] }
  }
  const b = value as BeliefValue
  const read = (line: string) => { try { return inWords(showTerms(parseLine(line, asked))) } catch { return line } }
  return { claim: [b.claim], role: [roleNames[b.role]], support: b.support.map(read), oppose: b.oppose.map(read), shared: [b.shared ? 'The shared belief, for every profile that holds it' : 'This profile only'] }
}

/** A draft as the drafts page shows it. */
export function present(d: DraftRow) {
  const before = inLines(d, d.base), after = inLines(d, d.value), now = current(d)
  const q = d.kind === 'question' ? asked(d.item) : undefined
  return {
    id: d.id, kind: d.kind, item: d.item, profile: d.profile, edition: d.edition, status: d.status, note: d.note, token: d.token, old_answers: d.old_answers,
    author: d.author_email, created: d.created_at, updated: d.updated_at, decidedBy: d.decided_email, decided: d.decided_at, value: d.value,
    title: d.kind === 'question' ? plain(q?.stem) || plain(d.base.prompt) : plain(d.base.claim),
    profileName: d.profile && isProfile(d.profile) ? profileName(d.profile) : '',
    changes: Object.keys(before).filter(k => !isDeepStrictEqual(before[k], after[k])).map(k => ({ field: fields[k], before: before[k].filter(Boolean), after: after[k].filter(Boolean) })),
    alsoChanges: d.kind === 'belief' && d.value.shared && (['claim', 'support', 'oppose'] as const).some(k => !isDeepStrictEqual(d.base[k], d.value[k]))
      ? sharers(d.value.shared).filter(s => s.profile !== d.profile).map(s => s.name) : [],
    /** The files hold something else now, so the draft can no longer be applied. */
    stale: (d.status === 'draft' || d.status === 'approved') && !isDeepStrictEqual(clean(now), d.base) && !isDeepStrictEqual(clean(now), d.value),
    /** The files hold the new text already. */
    live: isDeepStrictEqual(clean(now), d.value),
  }
}
export type ShownDraft = ReturnType<typeof present>
