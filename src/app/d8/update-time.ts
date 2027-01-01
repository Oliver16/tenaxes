import type { Route } from '@/lib/d8/bank'
import { surveyScreens } from './survey-path'

/** The same figure the landing page and survey introduction give for a whole survey. */
export const SURVEY_MINUTES = 90

/** An update's share of a whole survey, by screens still open on this person's own path. Later follow-ups can add to it. */
export function updateTime(plan: Route, orderIndex = 0): string {
  const open = new Set(plan.remaining)
  const screens = surveyScreens(plan, orderIndex)
  const minutes = SURVEY_MINUTES * screens.filter(s => s.slots.some(slot => open.has(slot))).length / Math.max(1, screens.length)
  return minutes < 4 ? 'a few minutes' : 'about ' + Math.max(5, Math.round(minutes / 5) * 5) + ' minutes'
}
