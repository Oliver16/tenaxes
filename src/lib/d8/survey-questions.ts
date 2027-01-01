import scenarios from './scenarios.json'
import { questions, type Question } from './bank'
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
