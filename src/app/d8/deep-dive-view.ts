import type { Dive, Finding } from '@/lib/d8/deep-dive'

export type Report = {
  available: boolean
  generation: string | null
  upgradeAvailable: boolean
  revision: number
  rubric: string
  sections: { id: string; title: string }[]
  history: Dive[]
}
type Source = Dive['sources'][number]

export const REVISION_LIMIT = 8
export const REPLY_LIMIT = 600

export function isReport(x: unknown): x is Report {
  if (!x || typeof x !== 'object') return false
  const r = x as Record<string, unknown>
  return (
    typeof r.available === 'boolean' &&
    typeof r.revision === 'number' &&
    Array.isArray(r.sections) &&
    Array.isArray(r.history) &&
    r.history.length === r.revision &&
    r.history.every((v) => v && Array.isArray(v.findings) && Array.isArray(v.questions) && Array.isArray(v.sources))
  )
}

export const paragraphs = (reading: string) => reading.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)

/** Earlier readings this one can be compared with. IDs only mean the same thing inside one generation. */
export function comparisons(history: Dive[], index: number): { previous?: Dive; first?: Dive } {
  const shown = history[index]
  const before = history[index - 1]
  if (!shown || before?.generation !== shown.generation) return {}
  return { previous: before, first: history.find((v) => v.generation === shown.generation) }
}

const body = (f?: Finding) => f && JSON.stringify([f.title, f.reading, f.support, f.counter])

export function changedSince(shown: Dive, base: Dive | undefined, previous: Dive | undefined): string[] {
  if (!base) return []
  if (base === previous) return shown.changedIds
  return shown.findings.filter((f) => body(f) !== body(base.findings.find((x) => x.id === f.id))).map((f) => f.id)
}

/** Only nonblank replies are sent. Leaving one out asks for that finding's first reading back. */
export function nonblank(replies: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(replies)
      .map(([id, text]) => [id, text.trim()])
      .filter(([, text]) => text),
  )
}

export const sameReplies = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys({ ...a, ...b }).every((id) => a[id] === b[id])

/** Separates the chosen answer from its question. Falls back to the whole text when the boundary is unclear. */
export function splitAnswer(text: string): { question: string; answer?: string } {
  const marked = text.lastIndexOf('Selected — ')
  if (marked > 0) return { question: text.slice(0, marked).trim(), answer: text.slice(marked + 11).trim() }
  const scale = text.match(/^([\s\S]*[.?!])\s+((?:Strongly )?(?:dis)?agree|Neither agree nor disagree)$/i)
  if (scale) return { question: scale[1], answer: scale[2] }
  // Answers can hold two sentences and questions can be followed by instructions. Split only when both readings agree.
  const plain = text.match(/^([\s\S]*(?<![A-Z])[.?!])\s+([^.?!]+)$/)
  // A grid row follows the question mark too ("…each of these? All the workers together Ban it"), so its text stays whole.
  const row = plain && (/\beach of th(?:e|o)se\b[^?]*\?$/i.test(plain[1]) || /^(?:Now|In the long run)\s/.test(plain[2]))
  return plain && !row && !plain[1].slice(0, -1).includes('?') ? { question: plain[1], answer: plain[2] } : { question: text }
}

// The names the genome page uses for the same grades.
const grades: Record<string, string> = {
  full: 'Full match',
  qualified: 'Qualified match',
  scoped: 'Narrow finding',
  shared: 'Shared beliefs only',
}
export function profileGrade(source: Source): { name: string; grade: string; against: boolean } | null {
  const match = source.text.match(/^(.+?) · (\w+)\./)
  if (!match || !grades[match[2]]) return null
  return {
    name: match[1].replace(/ \([A-Z]+\)$/, ''),
    grade: grades[match[2]],
    against: source.text.includes('weighs against'),
  }
}

export function evidence(version: Dive, ids: string[]): Record<Source['kind'], Source[]> {
  const groups: Record<Source['kind'], Source[]> = { answer: [], profile: [], coverage: [], reply: [] }
  for (const id of ids) {
    const source = version.sources.find((s) => s.id === id)
    if (source) groups[source.kind].push(source)
  }
  return groups
}
