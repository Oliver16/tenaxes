import { route, type Answers } from './bank'
import scenarios from './scenarios.json'
import wordingOnly from './wording-only.json'

export const edition = 'cases-1'
const cosmetic = new Set<string>(wordingOnly)
export const askAgain = new Set(Object.keys(scenarios).filter(slot => !cosmetic.has(slot)))

// A branch stays closed until its parent is answered. Never revive answers to
// dependent questions by guessing whether a changed parent will still apply.
export function prepareUpdate(answers: Answers) {
  const original = route(answers)
  if (original.remaining.length || Object.keys(original.used).length !== Object.keys(answers).length)
    throw new Error('Incomplete source result')
  const retained = Object.fromEntries(Object.entries(answers).filter(([slot]) => !askAgain.has(slot)))
  return route(retained)
}
