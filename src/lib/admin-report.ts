import {original,type Bank} from './v3/bank'
import { empty, tally, type Item } from './item-stats'
import { aggregateByDay, computeAxisAggregates } from './analytics-utils'
import {
  rc3Bank,

  rc3Order,
  interpretRc3,
  rc3PriorityReport,
  evaluatePatterns,
  RC3_GATE,
} from './v3/rc3-profile'
import { rc3CandidatePatterns } from './v3/rc3-catalog'
import type { Submission } from './v3/submission'
type Evidence = { trace: ReturnType<typeof rc3PriorityReport>; comparisons: { aligned: boolean }[] }
export const minimum = 30
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
function variance(a: number[]) {
  const m = mean(a)
  return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)
}
function correlation(pairs: number[][]) {
  const n = pairs.length
  if (n < minimum) return { n, r: null }
  const x = mean(pairs.map((p) => p[0])),
    y = mean(pairs.map((p) => p[1]))
  let a = 0,
    b = 0,
    c = 0
  for (const [i, j] of pairs) {
    a += (i - x) ** 2
    b += (j - y) ** 2
    c += (i - x) * (j - y)
  }
  return { n, r: a * b ? c / Math.sqrt(a * b) : null }
}
function alpha(matrix: number[][], k: number) {
  if (matrix.length < minimum || k < 2) return null
  const total = variance(matrix.map((row) => row.reduce((a, b) => a + b, 0)))
  return total
    ? (k / (k - 1)) *
        (1 - matrix[0].reduce((s, _, j) => s + variance(matrix.map((row) => row[j])), 0) / total)
    : null
}
function priorities(records: Evidence[]) {
  const stages = (['agenda', 'direct'] as const).map((kind) => {
    const entries = records.flatMap((r) => r.trace.filter((t) => t.kind === kind))
    const count = (value: unknown) => entries.filter((x) => x.answer === value).length
    return {
      kind,
      n: entries.length,
      unsure: count(null),
      skipped: count('skip'),
      ties: count(0),
      reject: count('reject'),
      only: count('onlyA') + count('onlyB'),
      directional: entries.filter((t) => typeof t.answer === 'number' && t.answer !== 0).length,
    }
  })
  const paired = records.flatMap((r) => r.comparisons)

  const prompts = new Map<
    string,
    { id: string; kind: string; topic: string; text: string; n: number; unsure: number; skipped: number }
  >()
  for (const { trace } of records)
    for (const p of trace) {
      const id = p.kind + '-' + p.source
      const row = prompts.get(id) ?? {
        id,
        kind: p.kind,
        topic: p.topic,
        text: p.stem + ' — ' + [p.left, p.right].sort().join(' / '),
        n: 0,
        unsure: 0,
        skipped: 0,
      }
      row.n++
      if (p.answer === null) row.unsure++
      if (p.answer === 'skip') row.skipped++
      prompts.set(id, row)
    }
  return {
    stages,
    paired: paired.length,
    aligned: paired.filter((c) => c.aligned).length,
    prompts: Array.from(prompts.values()).sort(
      (a, b) => (b.unsure + b.skipped) / b.n - (a.unsure + a.skipped) / a.n,
    ),
  }
}
export type Input = { created_at: string; payload: Submission }
export function report(rows: Input[], now: Date,edition:Bank=original) {
  const bank = String(edition.edition)
  const questions = edition.items.map((q) => {
    const root = rc3Bank.roots.find((r) => r.scopes.includes(q.claimId))
    const scope = rc3Bank.scopes.find((s) => s.id === q.claimId)!
    return {
      id: q.slot,
      axis_id: root?.id ?? scope.id,
      name: root?.name ?? scope.positive,
      topic: scope.positive + ' / ' + scope.negative,
      family: q.displayFamily,
      text: q.question,
      key: q.key,
      question_type: q.itemType,
    }
  })
  const items = new Map<string, Item>()
  for (const q of questions)
    items.set(bank + '/' + q.id, {
      ...empty(),
      id: q.id,
      bank,
      axis: q.axis_id,
      topic: q.topic,
      text: q.text,
      family: q.family,
      kind: q.question_type,
    })
  const evidence: Evidence[] = []
  const saved: { core_axes: { axis_id: string; name: string; score: number }[]; facets: never[] }[] = []
  const patterns = rc3CandidatePatterns.map((p) => ({
    id: p.id,
    name: p.name,
    count: 0,
    qualified: 0,
    related: 0,
  }))
  let abstained = 0
  const profiles: ReturnType<typeof interpretRc3>[] = []
  const sample = rows.map(({ payload, created_at }) => {
    const { ordinary, seed, priority } = payload
    const responses: Record<number, number | null> = {},
      skipped_ids: number[] = []
    for (const [id, x] of Object.entries(ordinary))
      if (x === 'skip') skipped_ids.push(+id)
      else if (x !== undefined) responses[+id] = x
    const profile = interpretRc3(ordinary,edition)
    profiles.push(profile)
    const trace = rc3PriorityReport(seed, priority, profile,edition)
    const comparisons = trace.flatMap((p) => {
      if (p.kind !== 'direct' || typeof p.normalized !== 'number' || !p.normalized) return []
      const v = trace.find((a) => a.kind === 'agenda' && a.source === p.source)?.normalized
      return typeof v === 'number' && v ? [{ aligned: v * p.normalized > 0 }] : []
    })
    evidence.push({ trace, comparisons })
    const match = evaluatePatterns(profile, rc3CandidatePatterns, true)
    if (!match.selected.length) abstained++
    for (const p of patterns) {
      if (match.selected.includes(p.id)) p.count++
      const evaluation = match.evaluations.find((e) => e.pattern.id === p.id)
      if (evaluation?.qualified) p.qualified++
      if (evaluation?.possible) p.related++
    }
    return {
      responses,
      skipped_ids,
      bank_version: bank,
      created_at,
      question_order: rc3Order(seed,edition).map((q) => q.slot),
    }
  })
  const grouped = new Map<string, number[]>()
  for (const item of items.values()) {
    const ids = grouped.get(item.topic) ?? []
    ids.push(item.id)
    grouped.set(item.topic, ids)
  }
  const recurrence = Array.from(grouped, ([topic, ids]) => {
    let eligible = 0,
      unsure = 0,
      tracked = 0,
      skipped = 0
    for (const row of sample) {
      const omitted = new Set(row.skipped_ids)
      const known = ids.filter((id) => id in row.responses || omitted.has(id))
      if (known.length < 2) continue
      eligible++
      if (known.filter((id) => row.responses[id] === null).length >= 2) unsure++
      if (Array.isArray(row.skipped_ids)) {
        tracked++
        if (known.filter((id) => omitted.has(id)).length >= 2) skipped++
      }
    }
    return { topic, eligible, tracked, unsure, skipped, questions: ids.length }
  })
  const segments = Array.from({ length: 4 }, empty)
  const blanks = new Map<number, number>()
  let ordered = 0

  const scores = sample.map((row, index) => {
    tally(items, row)
    const order = row.question_order
    if (
      order?.length &&
      order.length === items.size &&
      new Set(order).size === order.length &&
      order.every((id) => items.has(bank + '/' + id))
    ) {
      ordered++
      const skipped = new Set(row.skipped_ids)
      order.forEach((id, i) => {
        const c = segments[Math.floor((i * 4) / order.length)],
          v = row.responses[id]
        if (v === undefined && !skipped.has(id)) {
          blanks.set(id, (blanks.get(id) ?? 0) + 1)
          return
        }
        c.n++
        if (Array.isArray(row.skipped_ids)) c.tracked++
        if (v === null) c.unsure++
        if (v === 0) c.neutral++
        if (v === undefined) c.skipped++
      })
    }

    const profile = profiles[index]
    const core_axes = [...profile.commitments, ...profile.unpooled].flatMap((c) =>
      c.score !== null &&
      c.status !== 'descriptive' &&
      c.status !== 'insufficient' &&
      c.observed >= Math.ceil(RC3_GATE.coverage * c.total)
        ? [{ axis_id: c.id, name: questions.find((q) => q.axis_id === c.id)?.name ?? c.name, score: c.score }]
        : [],
    )
    saved.push({ core_axes, facets: [] })
    return new Map(core_axes.map((c) => [c.axis_id, c.score]))
  })
  const matrix = new Map(
    questions.map((q) => [
      q.id,
      sample.map((row) => {
        const x = row.responses[q.id]
        return typeof x === 'number' ? x * q.key : null
      }),
    ]),
  )
  const numeric = (x: number | null): x is number => x !== null
  const diagnostics = questions.map((q) => {
    const item = items.get(bank + '/' + q.id)!
    const own = matrix.get(q.id)!
    const values = own.filter(numeric)
    const others = questions
      .filter((s) => s.axis_id === q.axis_id && s.id !== q.id)
      .map((s) => matrix.get(s.id)!)
    const rest = correlation(
      own.flatMap((x, i) => {
        if (x === null || others.length < 2) return []
        const other = others.map((col) => col[i]).filter(numeric)
        return other.length >= others.length / 2 ? [[x, mean(other)]] : []
      }),
    )
    const sd = values.length > 1 ? Math.sqrt(variance(values)) : null
    const flags: string[] = []
    if (rest.r !== null && rest.r < 0.2) flags.push('Low item–rest')
    if (sd !== null && values.length >= minimum && sd < 0.6) flags.push('Low spread')
    if (item.tracked >= minimum && item.skipped / item.tracked > 0.1) flags.push('High skip')
    if (item.n >= minimum && item.unsure / item.n > 0.1) flags.push('High uncertainty')
    return {
      ...item,
      blank: blanks.get(q.id) ?? 0,
      histogram: [-2, -1, 0, 1, 2].map((v) => values.filter((x) => x * q.key === v).length),
      answered: values.length,
      mean: values.length ? mean(values) * q.key : null,
      sd,
      rest,
      flags,
    }
  })
  const axes = Array.from(new Set(questions.map((q) => q.axis_id)))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((id) => {
      const qs = questions.filter((q) => q.axis_id === id)
      const complete = sample
        .map((_, i) => qs.map((q) => matrix.get(q.id)![i]))
        .filter((r): r is number[] => r.every(numeric))

      const cells = profiles.flatMap((p) => [...p.commitments, ...p.unpooled].filter((c) => c.id === id))
      return {
        id,
        name: qs[0].name,
        k: qs.length,
        complete: complete.length,
        alpha: alpha(complete, qs.length),
        eligible: scores.filter((s) => s.has(id)).length,
        both: cells.filter((c) => c.keyMeans.every((v) => v !== null)).length,
        mixed: cells.filter((c) => c.status === 'mixed').length,
        backed: cells.filter((c) => c.supportedDirection).length,
        contrary: cells.filter((c) => c.contraryScopes.length).length,
      }
    })
  const pairs = axes
    .flatMap(({ id: a }, i) =>
      axes.slice(i + 1).map(({ id: b }) => ({
        a,
        b,
        ...correlation(scores.flatMap((s) => (s.has(a) && s.has(b) ? [[s.get(a)!, s.get(b)!]] : []))),
      })),
    )
    .sort((a, b) => Math.abs(b.r ?? 0) - Math.abs(a.r ?? 0))

  return {
    recurrence,
    n: sample.length,
    tracked: sample.length,
    ordered,
    segments,
    items: diagnostics,
    axes,
    pairs,
    priority: priorities(evidence),
    daily: aggregateByDay(
      rows.map((r) => ({ created_at: new Date(r.created_at).toISOString() })),
      now,
    ),
    averages: computeAxisAggregates(saved),
    patterns: patterns.sort((a, b) => b.count - a.count),
    abstained,
  }
}
export type Report = ReturnType<typeof report> & {
  editions: number[]
  edition: number
  total: number
  generated: string
  days: number
  excluded: number
}
