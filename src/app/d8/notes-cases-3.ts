// The private sentences of the cases-3 edition, for the questions it rewords. Questions it left alone keep the sentences
// in application-readings.ts, and those it cut have none.
import type { Answer } from '@/lib/d8/bank'
import data from './notes-cases-3.json'

type Note = { title: string; topic: string; texts?: Record<string, string>; start?: string; end?: string; word?: string; parts?: Record<string, string>; alone?: Record<string, string> }
const notes = data.notes as unknown as Record<string, Note>

/** What the ticked boxes say together, in the order of the list. A box that stands alone has its own sentence. */
function read(note: Note, answer: Answer): string | undefined {
  const codes = Array.isArray(answer) ? answer : [answer]
  if (note.texts) return note.texts[codes[0]]
  const own = codes.map(c => note.alone?.[c]).filter(Boolean)
  const parts = Object.entries(note.parts ?? {}).filter(([code]) => codes.includes(code)).map(([, text]) => text)
  const joined = parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${note.word} ${parts[parts.length - 1]}`
  return [joined && note.start + joined + note.end, ...own].filter(Boolean).join(' ') || undefined
}

export const cases3Notes = Object.fromEntries(Object.entries(notes).map(([slot, note]) =>
  [slot, { title: note.title, topic: note.topic, interpret: (answer: Answer) => read(note, answer) }]))
/** Questions of cases-2 that cases-3 no longer asks. */
export const cutNotes: string[] = data.cut
