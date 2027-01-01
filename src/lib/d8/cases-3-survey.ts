// Everything the survey needs for cases-3: one download, loaded by cases-3.ts.
import type { Spec } from '@/app/d8/readings'
import type { Grid, Pair } from '@/app/d8/survey-path'
import readingsJson from '@/app/d8/readings-cases-3.json'
import assumptionsJson from '@/app/d8/cases-3-assumptions.json'
import cardsJson from '@/app/d8/cases-3-cards.json'
import bankJson from '../../../d8_runtime/cases-3-bank.json'
import type { RoutedQuestion } from './bank'
import carryJson from './cases-3-carry.json'
import orderJson from './cases-3-order.json'

export const bank = bankJson as unknown as { questions: Record<string, RoutedQuestion>; children: Record<string, string[]>; roots: string[] }
export const order = orderJson
export const cards = cardsJson as unknown as { pairs: Pair[]; grids: Grid[] }
/** Facts of the case that open or close a help line. They are shown with the question, at its size. */
export const assumptions: { slots: Record<string, string>; grids: Record<string, string> } = assumptionsJson
export const carry = carryJson
export const readings = readingsJson as unknown as Spec
