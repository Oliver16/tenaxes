import assumptions from './card-assumptions.json'

type Marked = { slots: Record<string, string>; grids: Record<string, string> }
const marked: Record<string, Marked | undefined> = assumptions

/**
 * Some help lines open with a fact of the case that a person needs in order to answer. card-assumptions.json names them,
 * word for word. They are shown with the question at its size. Definitions, examples and instructions stay as help.
 */
export function splitHelp(help: string | null | undefined, edition: string | undefined, kind: keyof Marked, id: string) {
  const text = help ?? ''
  const given = marked[edition ?? '']?.[kind][id]
  if (!given || !text.startsWith(given)) return { given: '', help: text }
  return { given, help: text.slice(given.length).trim() }
}
