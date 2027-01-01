import { choicesFor, route, validateAnswers, type Answer, type Answers, type Route } from './bank'
import { isModular } from './edition'

/**
 * Answers to follow-ups that an edit closed. They are kept beside a draft's answers, never among them, so they are not
 * scored, shown or submitted. `gates` are the answers that held them open. They come back when those are given again.
 */
export type Closed = Record<string, { value: Answer; gates: Answers }>

const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)

export function same(a: Answer | undefined, b: Answer | undefined): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every(x => b.includes(x))
  return a === b
}

/** Keep well-formed entries only. An answer that is live cannot also be closed. */
export function parseClosed(raw: unknown, edition: string | undefined, answers: Answers): Closed {
  if (!isModular(edition) || !raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(Object.entries(raw as Closed).flatMap(([slot, entry]) =>
    !own(answers, slot) && entry && typeof entry === 'object' &&
    validateAnswers({ [slot]: entry.value }, edition) && validateAnswers(entry.gates, edition)
      ? [[slot, { value: entry.value, gates: entry.gates }]] : []))
}

export function withClosed(answers: Answers, closed: Closed = {}): Answers {
  return { ...Object.fromEntries(Object.entries(closed).map(([slot, { value }]) => [slot, value])), ...answers }
}

/** Route an edit. Set aside what it closes, and bring back what it reopens. */
export function settle({ before, next, closed: prior, edition, orderIndex }: {
  before: Answers; next: Answers; closed: Closed; edition?: string; orderIndex?: number
}): { answers: Answers; closed: Closed; routed: Route } {
  const closed: Closed = { ...prior }
  let answers = next
  const was = (slot: string) => before[slot] ?? prior[slot]?.value
  const changed = [...new Set([...Object.keys(before), ...Object.keys(next)])]
    .filter(slot => !same(before[slot], next[slot]) && was(slot) !== undefined)
  const gates = (slots: string[]): Answers => Object.fromEntries(slots.map(slot => [slot, was(slot)!]))

  // A case taken back to be asked again waits for the answer it followed.
  const taken = Object.keys(before).filter(slot => !own(next, slot))
  for (const slot of taken) closed[slot] ??= { value: before[slot], gates: gates(changed.filter(s => !taken.includes(s))) }

  let routed = route(answers, edition, orderIndex)
  for (;;) {
    const back = routed.remaining.find(slot => {
      const entry = closed[slot]
      if (!entry || own(answers, slot) || !Object.entries(entry.gates).every(([gate, value]) => same(answers[gate], value))) return false
      const choices = [...choicesFor(slot, routed.used, edition), 'unsure', 'skip']
      return [entry.value].flat().every(code => choices.includes(code))
    })
    if (!back) break
    answers = { ...answers, [back]: closed[back].value }
    delete closed[back]
    routed = route(answers, edition, orderIndex)
  }

  const kept = routed.draftAnswers ?? answers
  for (const slot of Object.keys(answers)) {
    if (own(kept, slot)) { delete closed[slot]; continue }
    // Name the one answer that closed it, so that changing back only that answer brings it back.
    const gate = changed.find(g => own(route({ ...answers, [g]: was(g)! }, edition, orderIndex).draftAnswers ?? {}, slot))
    closed[slot] ??= { value: answers[slot], gates: gates(gate ? [gate] : changed) }
  }
  return { answers: kept, closed, routed }
}

const count = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's')

/** One plain sentence on what an edit on this screen did to other questions. Empty if nothing opened or closed. */
export function editEffect(before: Route, after: Route, here: string[]): string {
  if (!here.some(slot => own(before.used, slot) && !same(before.used[slot], after.used[slot]))) return ''
  const elsewhere = (slots: string[]) => slots.filter(slot => !here.includes(slot))
  const wasOpen = new Set(before.remaining), active = new Set(after.active)
  const opened = elsewhere(after.remaining).filter(slot => !wasOpen.has(slot)).length
  const back = elsewhere(Object.keys(after.used)).filter(slot => !own(before.used, slot)).length
  const shut = elsewhere(Object.keys(before.used)).filter(slot => !active.has(slot)).length
  const parts = [
    opened && 'opens ' + count(opened, 'more question'),
    back && 'brings back your ' + (back === 1 ? 'answer' : 'answers') + ' to ' + count(back, 'follow-up'),
    shut && 'closes ' + count(shut, 'follow-up'),
  ].filter(Boolean)
  return !parts.length ? '' : 'Changing that answer ' + parts.join(' and ') + '.' +
    (shut ? ' We keep your ' + (shut === 1 ? 'answer to it' : 'answers to them') + ' in case you change it back.' : '')
}
