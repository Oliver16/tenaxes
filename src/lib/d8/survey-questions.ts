import scenarios from './scenarios.json'
import additions from '../../../d8_runtime/cases-2-additions.json'
import { cases2Bank, questions, type Question } from './bank'
import { newest } from './edition'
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

export function questionsForEdition(edition?: string): Record<string, Question> {
  if (edition === newest) return case2Questions
  return edition === 'cases-1' ? caseQuestions : surveyQuestions
}
