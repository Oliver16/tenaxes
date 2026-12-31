import data from './bank.generated.json'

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
}
type RoutedQuestion = Question & {
  when?: { id: string; values: string[] }[][]
  states?: Record<string, string | null>
  endorsedFrom?: Record<string, string>
}
export type Route = {
  used: Answers
  remaining: string[]
  active: string[]
  limited: boolean
}

const { questions: list, children, roots } = data as unknown as {
  questions: RoutedQuestion[]
  children: Record<string, string[]>
  roots: string[]
}
const bySlot: Record<string, RoutedQuestion> = Object.fromEntries(list.map(q => [q.slot, q]))
export const questions: Record<string, Question> = bySlot
// Frozen packet numbers are 1-based. Presentation order comes from route().active.
export const order = list.map(q => q.slot)
const domains = order.slice(479, 484)
const pilots = order.slice(698)
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)
const agrees = (v: Answer | undefined) => v === 'a' || v === 'sa'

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
  return true
}

export function validateAnswers(value: unknown): value is Answers {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return false
  return Object.entries(value).every(([key,v]) => own(bySlot,key) && valid(bySlot[key],v))
}

export function choicesFor(slot: string, used: Answers): string[] {
  if (!own(bySlot, slot)) throw new TypeError('Unknown question')
  const {ids, endorsedFrom, exclusive} = bySlot[slot]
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

// Exhaustive Draft 08 traversal. Only a reached question can open a child.
// Recompute from the roots so edits close stale branches on both client and server.
export function route(answers: Answers): Route {
  if (!validateAnswers(answers)) throw new TypeError('Invalid Draft 08 answers')
  const active: string[] = [], remaining: string[] = []
  const used: Answers = {}
  const evidence: Record<string,string[]> = {}
  const seen = new Set<string>()
  function visit(slot: string, extra = false) {
    if (seen.has(slot)) return
    const q = bySlot[slot]
    if (q.endorsedFrom && !Object.values(q.endorsedFrom).every(k => own(used,k))) return
    if (!extra && q.when && !q.when.some(group => group.every(({id,values}) => {
      if (!own(used,id)) return false
      if (values.includes('$notAffirmed')) return !evidence[id].includes('affirmed')
      return evidence[id].some(v => values.includes('*') || values.includes(v))
    }))) return
    seen.add(slot)
    active.push(slot)
    const v = answers[slot]
    if (!own(answers,slot) || (q.endorsedFrom && Array.isArray(v) &&
      v.some(id => !choicesFor(slot,used).includes(id)))) {
      remaining.push(slot)
      return
    }
    used[slot] = v
    evidence[slot] = signals(q,v)
    for (const child of children[slot] ?? []) visit(child)
  }
  for (const root of roots) visit(root)
  // genome87/packet.py supplements the base traversal after all regular branches.
  if (agrees(used[order[484]]) && used[order[477]] !== 'experts') {
    for (const slot of domains) visit(slot,true)
  }
  for (const slot of pilots) visit(slot)
  return {used, remaining, active, limited:false}
}
