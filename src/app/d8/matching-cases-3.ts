// The matching step of the cases-3 edition: the last thing presentProfiles does for that edition, and for no other.
import catalog from '@/lib/d8/cases-3-catalog.json'
import { names } from '@/lib/d8/cases-3-profiles'
import type { Answers } from '@/lib/d8/bank'
import { reconcile, type Tables } from './reconcile'
import rules from './reconcile-cases-3.json'

// A comparison run names another way to decide a full match in CASES3_MODE, as in the scorer. The site never sets it.
const mode = (typeof process !== 'undefined' && process.env?.CASES3_MODE) || catalog.mode
export const cases3Tables = { ...rules, names, rules: catalog.rules, mode } as unknown as Tables
export const matchCases3 = (answers: Answers, profiles: Record<string, unknown>) => reconcile(answers, profiles, cases3Tables)
