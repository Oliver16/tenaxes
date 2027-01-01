// The matching step of the cases-3 edition: the last thing presentProfiles does for that edition, and for no other.
import catalog from '@/lib/d8/cases-3-catalog.json'
import type { Answers } from '@/lib/d8/bank'
import { reconcile, type Tables } from './reconcile'
import rules from './reconcile-cases-3.json'

export const cases3Tables = { ...rules, names: catalog.names, rules: catalog.rules } as unknown as Tables
export const matchCases3 = (answers: Answers, profiles: Record<string, unknown>) => reconcile(answers, profiles, cases3Tables)
