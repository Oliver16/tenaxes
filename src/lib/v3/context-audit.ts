import definition from './rc3-definition.json'
import names from './context-names.json'
import proposals from './context-review.json'
import type { Position } from './bank'
import { RC3_GATE } from './rc3-profile'

const labels = new Map(Object.entries(names))
export const contextName = (id: string) =>
  labels.get(id) ?? (id.startsWith('ctx:') ? 'Separate situation for #' + id.slice(4) : id)
export const normalizeName = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()
export const reviewCases = proposals
type Review = (typeof proposals)[number]
const scopes = [
  ...definition.scopes.map((s) => ({ name: s.positive, scopes: [s.id], kind: 'Topic', withheld: false })),
  ...definition.roots.map((r) => ({
    name: r.name,
    scopes: r.scopes,
    kind: 'Commitment',
    withheld: r.disposition === 'Revise/withhold',
  })),
]
export function impact(before: Position[], after: Position[], claims: string[]) {
  return scopes
    .filter((g) => g.scopes.some((s) => claims.includes(s)))
    .map((g) => {
      const count = (rows: Position[]) => {
        const active = rows.filter((q) => q.enabled && g.scopes.includes(q.claimId))
        const distinct = (key: number) =>
          new Set(active.filter((i) => !key || i.key === key).map((i) => i.contextFamily)).size
        const positive = distinct(1),
          negative = distinct(-1)
        const covered = Math.min(positive, negative) >= RC3_GATE.contextsPerKey
        return {
          positive,
          negative,
          total: distinct(0),
          covered,
          active: active.length,
          eligible: covered && !g.withheld,
        }
      }
      return { ...g, before: count(before), after: count(after), baseline: count(baseline) }
    })
}
const baseline = definition.items.map((q) => ({
  ...q,
  key: q.key as Position['key'],
  itemType: q.itemType as Position['itemType'],
  enabled: true,
  weight: 1,
}))
const originalBySlot = new Map(baseline.map((q) => [q.slot, q]))
export function proposal(items: Position[], review: Review) {
  const changes = new Map(review.groups.flatMap((g) => g.slots.map((slot) => [slot, g.name] as const)))
  const affected = items.filter((q) => changes.has(q.slot))
  const previousIds = new Set(affected.map((q) => originalBySlot.get(q.slot)?.contextFamily))
  const newNames = new Set(review.groups.map((g) => normalizeName(g.name)))
  const stale =
    affected.length !== changes.size ||
    affected.some((q) => {
      const original = originalBySlot.get(q.slot)
      return (
        !original ||
        q.question !== original.question ||
        q.premise !== original.premise ||
        q.key !== original.key ||
        q.claimId !== original.claimId ||
        !q.enabled
      )
    }) ||
    items.some(
      (q) =>
        !changes.has(q.slot) &&
        (previousIds.has(q.contextFamily) || newNames.has(normalizeName(contextName(q.contextFamily)))),
    )
  const applied = !stale && affected.every((q) => changes.get(q.slot) === q.contextFamily)
  const edited =
    stale ||
    (!applied && affected.some((q) => originalBySlot.get(q.slot)?.contextFamily !== q.contextFamily))
  const next = items.map((q) => (changes.has(q.slot) ? { ...q, contextFamily: changes.get(q.slot)! } : q))
  const effects = impact(
    items,
    next,
    affected.map((q) => q.claimId),
  )
  const blocked = effects.some((e) => e.baseline.covered && !e.after.covered)
  return { edited, applied, next, affected, effects, blocked }
}
