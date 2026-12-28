export type Counts = { n: number; unsure: number; skipped: number; neutral: number; tracked: number }
export type Item = Counts & { id: number; bank: string; text: string; topic: string; axis: string; kind: string; family: string }
export const empty = (): Counts => ({ n: 0, unsure: 0, skipped: 0, neutral: 0, tracked: 0 })
export function sum(items: Counts[]) {
  return items.reduce((a, b) => {
    for (const key of Object.keys(a) as (keyof Counts)[]) a[key] += b[key]
    return a
  }, empty())
}

export type WindowedItem = Item & {week: Counts; month: Counts}
export function difference(row: Counts, total: Counts, metric: 'unsure'|'skipped'|'neutral') {
  const key = metric==='skipped' ? 'tracked' : 'n'
  const rest = total[key]-row[key]
  if (!row[key] || !rest) return null
  return 100*(row[metric]/row[key] - (total[metric]-row[metric])/rest)
}

export type Submission = {
  bank_version: string
  responses: Record<string, unknown>
  skipped_ids: number[] | null
}

export function tally(items: Map<string, Item | WindowedItem>, row: Submission, daysAgo = Infinity) {
  const outcomes = new Map(Object.entries(row.responses ?? {}))
  for (const id of row.skipped_ids ?? []) {
    if (!outcomes.has(String(id))) outcomes.set(String(id), undefined)
  }
  for (const [id, value] of outcomes) {
    const item = items.get(row.bank_version + '/' + id)
    if (!item) continue
    if (value !== null && value !== undefined && ![0,1,2,-1,-2].includes(value as number)) continue
    const counters: Counts[] = [item]
    if ('month' in item && daysAgo < 30) {
      counters.push(item.month)
      if (daysAgo < 7) counters.push(item.week)
    }
    for (const counts of counters) {
      if (value === null) counts.unsure++
      else if (value === undefined) counts.skipped++
      else if (value === 0) counts.neutral++
      counts.n++
      if (Array.isArray(row.skipped_ids)) counts.tracked++
    }
  }
}
