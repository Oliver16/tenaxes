import type { Question } from './bank'

/** Answer labels may open with a bold option name. Only the survey card draws it, so every other place reads it plain. */
export const plain = (text: string) => text.replaceAll('**', '')

const done = new WeakMap<Record<string, Question>, Record<string, Question>>()
/** A question bank whose answer labels have no marks. A bank without any is returned as it is. */
export function withPlainLabels(bank: Record<string, Question>): Record<string, Question> {
  let result = done.get(bank)
  if (!result) {
    const marked = Object.values(bank).filter(q => Object.values(q.options).some(label => label.includes('**')))
    result = marked.length ? { ...bank, ...Object.fromEntries(marked.map(q => [q.slot, { ...q,
      options: Object.fromEntries(Object.entries(q.options).map(([code, label]) => [code, plain(label)])) }])) } : bank
    done.set(bank, result)
  }
  return result
}
