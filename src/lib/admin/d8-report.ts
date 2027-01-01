import 'server-only'
import { visiblePositions, VISIBLE_IDS } from '@/app/d8/genome-model'
import readings from '@/app/d8/genome-readings.json'
import { applicationPrompts } from '@/app/d8/application-prompts'
import { applicationTopics } from '@/app/d8/application-readings'
import cards from '@/app/d8/survey-cards.json'
import { presentProfiles } from '@/app/d8/profile-presentation'
import { route, type Answer, type Answers, type Question } from '@/lib/d8/bank'
import catalog from '@/lib/d8/catalog.json'
import taxonomy from '@/lib/d8/taxonomy.json'
import { newest } from '@/lib/d8/edition'
import { questionsForEdition } from '@/lib/d8/survey-questions'

const grades = ['full', 'qualified', 'scoped', 'shared', 'hidden', 'missing'] as const
type Grade = typeof grades[number]
type GradeCounts = Record<Grade, number>
type Counts = { eligible: number; exposed: number; answered: number; skip: number; unsure: number; carried: number }
export type QuestionReport = Counts & {
  id: string; stem: string; lead: string | null; topic: string; multi: boolean
  options: { id: string; label: string; count: number }[]
}
export type TopicReport = Counts & { id: string; name: string; respondents: number }
export type BandReport = {
  id: string; name: string; topic: string; slot: string; kind: 'ordinal' | 'categorical'; multi: boolean
  positions: { value: string | number; label: string; count: number }[]
  observed: number; missing: number; skip: number; unsure: number; notAsked: number; offscale: number; neutral: number
}
export type ProfileReport = {
  id: string; name: string; raw: GradeCounts; displayed: GradeCounts; changed: number
  transitions: Record<Grade, GradeCounts>; flags: Record<string, number>
}
export type ConflictReport = {
  left: string; right: string; kind: string; n: number; count: number; note: string; flags: Record<string, number>
}
export type AgreementReport = { left: string; right: string; n: number; agreement: number | null; kappa: number | null }
export type DiscriminationReport = { id: string; n: number; spread: number | null; association: number | null; peers: number }
export type RedundancyReport = { left: string; right: string; n: number; association: number | null }
export type Report = {
  total: number; questions: QuestionReport[]; topics: TopicReport[]; bands: BandReport[]; profiles: ProfileReport[]; conflicts: ConflictReport[]
  measurement: { minimumSample: number; agreement: AgreementReport[]; discrimination: DiscriminationReport[]; redundancy: RedundancyReport[] }
}

const minimumSample = 30
const counts = (): Counts => ({ eligible: 0, exposed: 0, answered: 0, skip: 0, unsure: 0, carried: 0 })
const gradeCounts = () => Object.fromEntries(grades.map(grade => [grade, 0])) as GradeCounts
const gradeOf = (value: unknown): Grade => grades.find(grade => value === grade) ?? 'missing'
const substantive = (answer: Answer | undefined): answer is Answer => answer !== undefined && answer !== 'skip' && answer !== 'unsure'
const choices = (answer: Answer): string[] => Array.isArray(answer) ? answer : [answer]

type Reading = { t: string; g: string; slot: string; k: 'o' | 'c'; lo?: string; hi?: string
  map?: Record<string, number | null>; codes?: string[]; ex?: string[]; multi?: number; host?: string }
const byBand = readings.bands as Record<string, Reading>
const topics = readings.groups as Record<string, { name: string }>
const slotBand = readings.slots as unknown as Record<string, [string | null, string]>
const topicForSlot = { ...taxonomy.home, ...applicationTopics } as Record<string, string>
export function topicFor(slot: string) {
  const band = slotBand[slot]?.[0]
  return (band && byBand[band]?.g) || topicForSlot[slot] || 'other'
}

function questionReport(q: Question): QuestionReport {
  return {
    id: q.slot, stem: q.stem, lead: q.lead, topic: topicFor(q.slot), multi: q.multi, ...counts(),
    options: q.ids.map(id => ({ id, label: q.options[id], count: 0 })),
  }
}

function bandReport(id: string, bank: Record<string, Question>, edition?: string): BandReport {
  const { t: name, g: topic, slot, k, lo, hi, map, codes, ex, multi } = byBand[id]
  const q = bank[slot]
  let positions: BandReport['positions'] = []
  if (q && k === 'o') {
    const mapped = new Map<number, string[]>()
    for (const code of q.ids) {
      const value = map?.[code]
      if (typeof value !== 'number') continue
      const labels = mapped.get(value) ?? []
      labels.push(q.options[code])
      mapped.set(value, labels)
    }
    positions = [...mapped].sort(([a], [b]) => a - b).map(([value, labels]) => ({
      value, label: (value === -100 ? lo : value === 100 ? hi : undefined) ?? labels.join(' / '), count: 0,
    }))
  } else if (q) {
    const valid = edition === newest && slot === 'EC-02/D08b/title' ? [...(codes ?? []), 'working', 'private'] : codes ?? []
    positions = q.ids.filter(code => valid.includes(code) && !ex?.includes(code)).map(code => ({
      value: code, label: q.options[code], count: 0,
    }))
  }
  return {
    id, name, topic, slot, kind: k === 'o' ? 'ordinal' : 'categorical', multi: !!multi, positions,
    observed: 0, missing: 0, skip: 0, unsure: 0, notAsked: 0, offscale: 0, neutral: 0,
  }
}

type Conflict = { row: ConflictReport; rules: { left: string[]; right: string[] }[] }
function conflictPairs(bank: Record<string, Question>, edition?: string) {
  const pairs = new Map<string, Conflict>()
  function include(kind: string, left: string, right: string, l: string[], r: string[], note: string) {
    if (!Object.hasOwn(bank, left) || !Object.hasOwn(bank, right)) return
    const pair = left <= right ? { left, right } : { left: right, right: left }
    const rule = left <= right ? { left: l, right: r } : { left: r, right: l }
    const key = JSON.stringify([kind, pair.left, pair.right])
    if (!pairs.has(key)) pairs.set(key, { row: { ...pair, kind, n: 0, count: 0, note, flags: {} }, rules: [] })
    const { row, rules } = pairs.get(key)!
    rules.push(rule)
    for (const a of rule.left) {
      for (const b of rule.right) row.flags[a + ' / ' + b] = 0
    }
  }
  for (const c of readings.cases) {
    for (const [l, r] of c.flags) include('principle and case', c.p, c.c, [l], [r], c.note)
  }
  const prompts = edition === newest ? [...readings.prompts, ...applicationPrompts] : readings.prompts
  for (const prompt of prompts) include(prompt.kind, prompt.l, prompt.r, prompt.lc, prompt.rc, prompt.note)
  return [...pairs.values()]
}

type Contingency = { left: string; right: string; cols: number; rows: number; cells: Float64Array; n: number }
function contingency(left: Question, right: Question): Contingency {
  return { left: left.slot, right: right.slot, cols: right.ids.length, rows: left.ids.length,
    cells: new Float64Array(left.ids.length * right.ids.length), n: 0 }
}

function margins({ rows, cols, cells }: Contingency) {
  const left = new Float64Array(rows), right = new Float64Array(cols)
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const observed = cells[i * cols + j]
      left[i] += observed
      right[j] += observed
    }
  }
  return { left, right }
}

function association(table: Contingency): number | null {
  const { n, cols, cells } = table
  if (n < minimumSample) return null
  const { left, right } = margins(table)
  const rowsUsed = left.filter(m => m > 0).length, colsUsed = right.filter(m => m > 0).length
  if (rowsUsed < 2 || colsUsed < 2) return null
  let chiSq = 0, small = 0
  for (let i = 0; i < left.length; i++) {
    for (let j = 0; j < right.length; j++) {
      const expected = left[i] * right[j] / n
      if (expected === 0) continue
      if (expected < 1) return null
      if (expected < 5) small++
      chiSq += (cells[i * cols + j] - expected) ** 2 / expected
    }
  }
  if (small / (rowsUsed * colsUsed) > 0.2) return null
  const bias = (rowsUsed - 1) * (colsUsed - 1) / (n - 1)
  const correctedDimension = (size: number) => size - 1 - (size - 1) ** 2 / (n - 1)
  return Math.sqrt(Math.max(0, chiSq / n - bias) / Math.min(correctedDimension(rowsUsed), correctedDimension(colsUsed)))
}

function agreement(table: Contingency, bank: Record<string, Question>): AgreementReport {
  const { left, right, cols, cells, n } = table
  const result: AgreementReport = { left, right, n, agreement: null, kappa: null }
  if (n < minimumSample) return result
  const sums = margins(table)
  const rightIds = bank[right].ids
  let matches = 0, chance = 0
  for (const [i, code] of bank[left].ids.entries()) {
    const j = rightIds.indexOf(code)
    matches += cells[i * cols + j]
    chance += sums.left[i] * sums.right[j] / n ** 2
  }
  result.agreement = matches / n
  result.kappa = chance >= 1 ? null : (result.agreement - chance) / (1 - chance)
  return result
}

function spread(n: number, byOption: readonly number[], multi: boolean) {
  if (n < minimumSample || byOption.length < 2) return null
  // Multi-select options are separate binary responses, and can sum beyond n.
  if (multi) return byOption.reduce((sum, value) => sum + 4 * (value / n) * (1 - value / n), 0) / byOption.length
  return (1 - byOption.reduce((sum, value) => sum + (value / n) ** 2, 0)) / (1 - 1 / byOption.length)
}

export function createReport(edition: string | undefined) {
  const bank = questionsForEdition(edition)
  const questionRows = new Map(Object.values(bank).map(q => [q.slot, questionReport(q)]))
  const topicRows = new Map([...new Set([...questionRows.values()].map(q => q.topic))].map(id => [
    id, { id, name: topics[id]?.name ?? 'Other topics', respondents: 0, ...counts() } satisfies TopicReport,
  ]))
  const bandRows = VISIBLE_IDS.map(id => bandReport(id, bank, edition))
  const profileRows: ProfileReport[] = Object.entries(catalog.names).map(([id, name]) => ({
    id, name, raw: gradeCounts(), displayed: gradeCounts(), changed: 0,
    transitions: Object.fromEntries(grades.map(grade => [grade, gradeCounts()])) as Record<Grade, GradeCounts>,
    flags: { review: 0, conflicts: 0, direct: 0, weak: 0, paired: 0, missing: 0, boundary: 0, publishable: 0 },
  }))
  const conflicts = conflictPairs(bank, edition)
  const byTopic = Map.groupBy(Object.values(bank).filter(q => !q.multi), q => questionRows.get(q.slot)!.topic)
  const tables = new Map<string, Contingency>()
  function tableFor(left: string, right: string) {
    if (left > right) [left, right] = [right, left]
    const key = JSON.stringify([left, right])
    if (!tables.has(key)) tables.set(key, contingency(bank[left], bank[right]))
    return tables.get(key)!
  }
  const redundancy = [...byTopic].filter(([topic]) => topic !== 'other').flatMap(([, group]) =>
    group.flatMap((q, i) => group.slice(i + 1).map(peer => tableFor(q.slot, peer.slot))))
  const candidatePairs = conflicts.filter(({ row }) => row.kind === 'paired cases')
    .map(({ row }) => [row.left, row.right])
  if (edition === newest) candidatePairs.push(...cards.pairs.map(pair => pair.slots))
  const matched = [...new Set(candidatePairs.filter(([left, right]) => {
    const q = bank[left], peer = bank[right]
    return q && peer && !q.multi && !peer.multi && q.ids.length === peer.ids.length &&
      q.ids.every(code => peer.ids.includes(code) && q.options[code] === peer.options[code])
  }).map(([left, right]) => tableFor(left, right)))]
  const diagnostics = new Map(Object.values(bank).map(q => [q.slot, { n: 0, byOption: q.ids.map(() => 0) }]))
  let total = 0

  function add(input: Answers, scores: Record<string, unknown>, carried: string[], orderIndex?: number) {
    const { used: answers, active } = route(input, edition, orderIndex)
    total++
    const inherited = new Set(carried)
    const seenTopics = new Set<string>()
    const indices = new Map<string, number>()
    for (const id of active) {
      const row = questionRows.get(id)!
      row.eligible++
      topicRows.get(row.topic)!.eligible++
    }
    for (const [id, answer] of Object.entries(answers)) {
      const row = questionRows.get(id)!
      const topic = topicRows.get(row.topic)!
      seenTopics.add(row.topic)
      row.exposed++
      topic.exposed++
      const wasCarried = inherited.has(id)
      if (wasCarried) {
        row.carried++
        topic.carried++
      }
      if (answer === 'skip' || answer === 'unsure') {
        row[answer]++
        topic[answer]++
        continue
      }
      row.answered++
      topic.answered++
      const diagnostic = diagnostics.get(id)!
      if (!wasCarried) {
        diagnostic.n++
        if (typeof answer === 'string') indices.set(id, bank[id].ids.indexOf(answer))
      }
      for (const code of choices(answer)) {
        const index = bank[id].ids.indexOf(code)
        row.options[index].count++
        if (!wasCarried) diagnostic.byOption[index]++
      }
    }
    for (const id of seenTopics) topicRows.get(id)!.respondents++

    const { positions } = visiblePositions(answers, edition)
    for (const row of bandRows) {
      const value = positions[row.id]
      if (value === null) {
        row.missing++
        const answer = Object.hasOwn(answers, row.slot) ? answers[row.slot] : undefined
        const q = bank[row.slot]
        if (answer === undefined) row.notAsked++
        else if (answer === 'skip' || answer === 'unsure') row[answer]++
        else if (answer === 'n' && q.ids.includes('sa') && q.ids.includes('sd')) row.neutral++
        else row.offscale++
        continue
      }
      row.observed++
      const values = typeof value === 'number' ? [value] : value.split('|')
      for (const key of values) {
        let bin = row.positions.find(p => p.value === key)
        // An ordinal band based on a checklist can have a rounded mean of mapped choices.
        if (!bin && typeof key === 'number') {
          bin = { value: key, label: String(key), count: 0 }
          row.positions.push(bin)
        }
        if (bin) bin.count++
      }
    }

    const displayed = presentProfiles(answers, scores, edition)
    for (const row of profileRows) {
      const raw = scores[row.id] as Record<string, unknown> | undefined
      const from = gradeOf(raw?.grade)
      const to = gradeOf((displayed[row.id] as { grade?: unknown } | undefined)?.grade)
      row.raw[from]++
      row.displayed[to]++
      row.transitions[from][to]++
      if (from !== to) row.changed++
      if (!raw) continue
      for (const flag of ['review', 'conflicts', 'direct', 'weak', 'paired', 'missing', 'publishable']) {
        const value = raw[flag]
        if (value === true || (Array.isArray(value) && value.length)) row.flags[flag]++
      }
      if (Array.isArray(raw.boundarySlots) && raw.boundarySlots.length) row.flags.boundary++
    }

    for (const { row, rules } of conflicts) {
      const left = answers[row.left], right = answers[row.right]
      if (!substantive(left) || !substantive(right)) continue
      row.n++
      const leftCodes = choices(left), rightCodes = choices(right)
      const matched = new Set<string>()
      for (const rule of rules) {
        for (const l of rule.left) {
          if (!leftCodes.includes(l)) continue
          for (const r of rule.right) if (rightCodes.includes(r)) matched.add(l + ' / ' + r)
        }
      }
      if (matched.size) row.count++
      for (const flag of matched) row.flags[flag] = (row.flags[flag] ?? 0) + 1
    }

    for (const table of tables.values()) {
      const left = indices.get(table.left), right = indices.get(table.right)
      if (left === undefined || right === undefined || left < 0 || right < 0) continue
      table.cells[left * table.cols + right]++
      table.n++
    }
  }

  function finish(): Report {
    const relations = redundancy.map(table => ({
      left: table.left, right: table.right, n: table.n, association: association(table),
    }))
    const peers = new Map<string, { count: number; strongest: number }>()
    for (const pair of relations) {
      if (pair.association === null) continue
      for (const id of [pair.left, pair.right]) {
        const current = peers.get(id) ?? { count: 0, strongest: 0 }
        current.count++
        current.strongest = Math.max(current.strongest, pair.association)
        peers.set(id, current)
      }
    }
    const report = {
      total, questions: [...questionRows.values()], topics: [...topicRows.values()], bands: bandRows,
      profiles: profileRows, conflicts: conflicts.map(({ row }) => row),
      measurement: {
        minimumSample, agreement: matched.map(pair => agreement(pair, bank)), redundancy: relations,
        discrimination: [...diagnostics].map(([id, { n, byOption }]) => ({
          id, n, spread: spread(n, byOption, bank[id].multi), association: peers.get(id)?.strongest ?? null,
          peers: peers.get(id)?.count ?? 0,
        })),
      },
    }
    return structuredClone(report)
  }

  return { add, finish }
}
