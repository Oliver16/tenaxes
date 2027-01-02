import scenarios from './scenarios.json'
import additions from '../../../d8_runtime/cases-2-additions.json'
import { cases2Bank, questions, type Question } from './bank'
import { once, survey } from './cases-3'
import { editionOf } from './edition'
import type { Edition } from './editions'
import cases2Copy from './cases-2-copy.json'
import revised from './survey-copy.json'

// Present clearer wording in the survey and review only. Keep the original result labels stable.
const copy: Record<string, Pick<Question, 'stem'> & Partial<Pick<Question, 'options'>>> = revised
export const surveyQuestions: Record<string, Question> = Object.fromEntries(Object.values(questions).map(q => [
  q.slot, copy[q.slot] ? { ...q, ...copy[q.slot] } : q,
]))

const changes: Record<string, Partial<Pick<Question, 'stem'|'lead'|'help'|'options'>>> = scenarios
export const caseQuestions: Record<string, Question> = Object.fromEntries(Object.values(surveyQuestions).map(q => [
  q.slot, changes[q.slot] ? { ...q, ...changes[q.slot] } : q,
]))
export const caseEdits = { ...revised, ...scenarios }

// The matched cards are based on the original survey copy, with a different overlay from cases-1.
const cases2Changes: Record<string, Partial<Pick<Question, 'stem'|'lead'|'help'|'options'>>> = cases2Copy
export const case2Questions: Record<string, Question> = Object.fromEntries(Object.values(cases2Bank).map(q => [
  q.slot, { ...q, ...copy[q.slot], ...cases2Changes[q.slot] },
]))
export const case2Edits = { ...revised, ...cases2Copy, ...additions }

// Every text is in the cases-3 bank. Its "Rewritten questions" are those that read differently from the original.
const reads = (q: Question | undefined) => q && JSON.stringify([q.lead || null, q.stem, q.help || null, q.ids.map(id => q.options[id])])
const case3 = once((): Wording => {
  const bank: Record<string, Question> = survey().bank.questions
  return { questions: bank, edits: Object.fromEntries(Object.values(bank).filter(q => reads(q) !== reads(questions[q.slot])).map(q => [q.slot, q])) }
})

type Wording = {
  questions: Record<string, Question>
  /** Slots rewritten since the original bank, for the "Rewritten questions" filter. */
  edits: Record<string, unknown>
}
const wordings: Record<Edition['wording'], Wording> = {
  original: { questions: surveyQuestions, edits: revised },
  'cases-1': { questions: caseQuestions, edits: caseEdits },
  'cases-2': { questions: case2Questions, edits: case2Edits },
  get 'cases-3'() { return case3() },
}
export const questionsForEdition = (edition?: string) => wordings[editionOf(edition).wording].questions
export const editsForEdition = (edition?: string) => wordings[editionOf(edition).wording].edits
