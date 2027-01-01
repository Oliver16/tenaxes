// The worked example is read from the public sample profile, so the page cannot drift from the scorer's own record.
import sample from '../sample/example.json'
import catalogJson from '@/lib/d8/catalog.json'
import { questions, type Answers } from '@/lib/d8/bank'

type Rule = { claim: string; role: string; quality: string }
type Evidence = { claim: string; slot: string; role: string; weight: number; value: number }
type Row = { grade: string; Core: number; Typical: number; evidence: Evidence[] }

const ID = 'AUTH.MIN'
const rules = (catalogJson as unknown as { rules: Record<string, Record<string, Rule>> }).rules[ID]
const record = (sample.scores as unknown as Record<string, Row>)[ID]
const answers = sample.answers as unknown as Answers
const grades: Record<string, number> = { full: 1, partial: .5 }

const text = (slot: string) => {
  const q = questions[slot], v = answers[slot]
  return { question: q.stem.replace(/\*\*/g, ''), answer: (Array.isArray(v) ? v : [v]).map(c => q.options[c] ?? c).join(', ') }
}

export type Line = { id: string; claim: string; grade: number; verdict: 1 | 0 | null; answers: { question: string; answer: string }[] }

function tier(role: 'Core' | 'Typical') {
  const lines: Line[] = Object.entries(rules).filter(([, r]) => r.role === role).map(([id, r]) => {
    const seen = record.evidence.filter(e => e.claim === id)
    return {
      id, claim: r.claim.replace(/\.$/, ''), grade: grades[r.quality],
      verdict: seen.length ? (seen[0].value > 0 ? 1 as const : 0 as const) : null,
      answers: seen.map(e => text(e.slot)),
    }
  }).sort((a, b) => Number(b.verdict ?? -1) - Number(a.verdict ?? -1) || b.grade - a.grade)
  const met = lines.filter(x => x.verdict !== null), sum = (xs: Line[]) => xs.reduce((n, x) => n + x.grade, 0)
  const mass = sum(met), support = sum(met.filter(x => x.verdict))
  return { lines, mass, support, count: lines.length, fit: support / mass, coverage: mass / lines.length }
}

export const example = { grade: record.grade, core: tier('Core'), typical: tier('Typical'), balance: { core: record.Core, typical: record.Typical }, evidence: record.evidence }
