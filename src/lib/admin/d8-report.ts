import 'server-only'
import { visiblePositions } from '@/app/d8/genome-model'
import { readingsFor } from '@/app/d8/readings'
import { promptsForEdition } from '@/app/d8/application-prompts'
import { noteTopicsFor } from '@/app/d8/application-readings'
import { pairsFor } from '@/app/d8/survey-path'
import { presentProfiles } from '@/app/d8/profile-presentation'
import { route, type Answer, type Answers, type Question } from '@/lib/d8/bank'
import { editionOf } from '@/lib/d8/edition'
import { catalogFor } from '@/lib/d8/catalogs'
import taxonomy from '@/lib/d8/taxonomy.json'
import { withPlainLabels } from '@/lib/d8/labels'
import { questionsForEdition } from '@/lib/d8/survey-questions'

const grades = ['full', 'qualified', 'scoped', 'shared', 'hidden', 'missing'] as const
type Grade = typeof grades[number]
/** `conflict` is only ever a displayed grade, and only in an edition that compares profiles with each other. */
type GradeCounts = Record<Grade, number> & { conflict?: number }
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
/** An issue stance is graded like a profile. A finding only shows or does not. Both count only results that were scored for them, so one
 * saved before there were any is left out. */
export type StanceReport = ProfileReport & { scored: number }
export type FindingReport = { id: string; name: string; scored: number; shown: number; unanswered: number }
export type ConflictReport = {
  left: string; right: string; kind: string; n: number; count: number; note: string; flags: Record<string, number>
}
export type AgreementReport = { left: string; right: string; n: number; agreement: number | null; kappa: number | null }
export type DiscriminationReport = { id: string; n: number; spread: number | null; association: number | null; peers: number }
export type RedundancyReport = { left: string; right: string; n: number; association: number | null }
export type Report = {
  total: number; questions: QuestionReport[]; topics: TopicReport[]; bands: BandReport[]; profiles: ProfileReport[]; stances: StanceReport[]; findings: FindingReport[]; conflicts: ConflictReport[]
  measurement: { minimumSample: number; agreement: AgreementReport[]; discrimination: DiscriminationReport[]; redundancy: RedundancyReport[] }
}

const minimumSample = 30
const counts = (): Counts => ({ eligible: 0, exposed: 0, answered: 0, skip: 0, unsure: 0, carried: 0 })
const gradeCounts = (): GradeCounts => ({ full: 0, qualified: 0, scoped: 0, shared: 0, hidden: 0, missing: 0 })
const displayedCounts = (edition?: string): GradeCounts => {
  const { full, qualified, ...rest } = gradeCounts()
  return { full, qualified, ...(editionOf(edition).matching === 'none' ? {} : { conflict: 0 }), ...rest }
}
const gradeOf = (value: unknown): Grade => grades.find(grade => value === grade) ?? 'missing'
const substantive = (answer: Answer | undefined): answer is Answer => answer !== undefined && answer !== 'skip' && answer !== 'unsure'
const choices = (answer: Answer): string[] => Array.isArray(answer) ? answer : [answer]

const home: Record<string, string> = taxonomy.home
export function topicFor(slot: string, edition?: string) {
  const { slots, bands } = readingsFor(edition)
  const band = slots[slot]?.[0]
  return (band && bands[band]?.g) || noteTopicsFor(edition)[slot] || home[slot] || 'other'
}

function questionReport(q: Question, edition?: string): QuestionReport {
  return {
    id: q.slot, stem: q.stem, lead: q.lead, topic: topicFor(q.slot, edition), multi: q.multi, ...counts(),
    options: q.ids.map(id => ({ id, label: q.options[id], count: 0 })),
  }
}

function bandReport(id: string, bank: Record<string, Question>, edition?: string): BandReport {
  const readings = readingsFor(edition)
  const { t: name, g: topic, slot, k, lo, hi, map, ex, multi } = readings.bands[id]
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
    const valid = readings.codes(readings.bands[id])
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
  const readings = readingsFor(edition)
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
  for (const prompt of [...readings.prompts, ...promptsForEdition(edition)]) include(prompt.kind, prompt.l, prompt.r, prompt.lc, prompt.rc, prompt.note)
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
  const readings = readingsFor(edition)
  const bank = withPlainLabels(questionsForEdition(edition))
  const questionRows = new Map(Object.values(bank).map(q => [q.slot, questionReport(q, edition)]))
  const topicRows = new Map([...new Set([...questionRows.values()].map(q => q.topic))].map(id => [
    id, { id, name: readings.groups[id]?.name ?? 'Other topics', respondents: 0, ...counts() } satisfies TopicReport,
  ]))
  const bandRows = readings.ids.map(id => bandReport(id, bank, edition))
  const catalog = catalogFor(edition), kinds = { ...readings.kinds, ...catalog.stances?.kinds }
  const gradeRow = ([id, name]: [string, string]): ProfileReport => ({
    id, name, raw: gradeCounts(), displayed: displayedCounts(edition), changed: 0,
    transitions: Object.fromEntries(grades.map(grade => [grade, displayedCounts(edition)])) as Record<Grade, GradeCounts>,
    flags: { review: 0, conflicts: 0, direct: 0, weak: 0, paired: 0, missing: 0, boundary: 0, publishable: 0 },
  })
  const profileRows = Object.entries(catalog.names).map(gradeRow)
  const stated = Object.entries(catalog.stances?.names ?? {}), isFinding = ([id]: [string, string]) => kinds[id] === 'Specific finding'
  const stanceRows: StanceReport[] = stated.filter(row => !isFinding(row)).map(row => ({ ...gradeRow(row), scored: 0 }))
  const findingRows: FindingReport[] = (catalog.stances ? [...Object.entries(catalog.names), ...stated] : []).filter(isFinding)
    .map(([id, name]) => ({ id, name, scored: 0, shown: 0, unanswered: 0 }))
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
  candidatePairs.push(...pairsFor(edition).map(pair => pair.slots))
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
    for (const row of findingRows) {
      const raw = scores[row.id] as { observed?: unknown } | undefined
      if (!raw) continue
      row.scored++
      if (gradeOf((displayed[row.id] as { grade?: unknown } | undefined)?.grade) === 'scoped') row.shown++
      else if (raw.observed === 0) row.unanswered++
    }
    const held = stanceRows.filter(row => Object.hasOwn(scores, row.id))
    for (const row of held) row.scored++
    for (const row of [...profileRows, ...held]) {
      const raw = scores[row.id] as Record<string, unknown> | undefined
      const from = gradeOf(raw?.grade)
      const shown = (displayed[row.id] as { grade?: unknown } | undefined)?.grade
      const to = shown === 'conflict' && row.displayed.conflict !== undefined ? shown : gradeOf(shown)
      row.raw[from]++
      row.displayed[to]! += 1
      row.transitions[from][to]! += 1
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
      profiles: profileRows, stances: stanceRows, findings: findingRows, conflicts: conflicts.map(({ row }) => row),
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
