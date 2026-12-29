import { z } from 'zod'
import definition from './rc3-definition.json'
import stems from './rc3-agenda-stems.json'
import options from './rc3-agenda-options.json'

const text = z.string().trim().min(1).max(2000)
const item = z
  .object({
    slot: z.number().int().min(1).max(999999),
    claimId: text,
    displayFamily: text,
    key: z.union([z.literal(1), z.literal(-1)]),
    itemType: z.enum(['conceptual', 'applied']),
    question: text,
    premise: text.nullable(),
    contextFamily: text.max(100),
    enabled: z.boolean(),
  })
  .strict()
const prompt = z.object({ id: text, topic: text.max(180), stem: text, left: text, right: text }).strict()
export const contentSchema = z
  .object({ items: z.array(item).min(1).max(800), prompts: z.array(prompt).length(96) })
  .strict()
export type Content = z.infer<typeof contentSchema>
export type Bank = Content & { edition: number }
export type Position = Content['items'][number]
export type ChoicePrompt = Content['prompts'][number]
export type Edition = { edition: number; name: string; updated_at: string; published_at: string | null }
export type Draft = Edition & { content: Content; token: string }
export type EditorState = { live: Draft; draft: Draft | null; history: Edition[] }
export const launch: Content = contentSchema.parse({
  items: definition.items.map((q) => ({ ...q, enabled: true })),
  prompts: definition.scenarios.flatMap((s) => [
    {
      id: 'U' + s.id,
      topic: s.agenda.topic,
      stem: stems[s.id as keyof typeof stems],
      ...options[s.id as keyof typeof options],
    },
    { id: s.id, topic: s.direct.topic, stem: s.direct.stem, left: s.direct.left, right: s.direct.right },
  ]),
})
export function activeBank(content: Content, edition: number): Bank {
  return { edition, items: content.items.filter((q) => q.enabled), prompts: content.prompts }
}
export const original = activeBank(launch, 1)
export function checkContent(content: Content, previous: Content) {
  const errors: string[] = []
  if (JSON.stringify(content).length > 900000)
    errors.push('Bank is too large to publish. Shorten the question text or premises.')
  const ids = new Set(content.items.map((q) => q.slot))
  if (ids.size !== content.items.length || previous.items.some((q) => !ids.has(q.slot)))
    errors.push('Keep all existing IDs. Disable questions instead of deleting them.')
  if (launch.prompts.some((p, i) => p.id !== content.prompts[i]?.id))
    errors.push('Priority pairs must retain their original IDs and order.')
  const seen = new Set<string>()
  for (const q of content.items) {
    if (!definition.scopes.some((s) => s.id === q.claimId && s.displayFamily === q.displayFamily))
      errors.push('Invalid topic for #' + q.slot)
    if (!q.enabled) continue
    const key = (q.question + ' ' + (q.premise || '')).trim().replace(/\s+/g, ' ').toLowerCase()
    if (seen.has(key)) errors.push('Duplicate prompt at #' + q.slot)
    seen.add(key)
  }
  for (const p of content.prompts) {
    if (p.left.toLowerCase() === p.right.toLowerCase()) errors.push(p.id + ' needs distinct options.')
    const prior = previous.prompts.find((r) => r.id === p.id)
    if (prior && prior.left === p.right && prior.right === p.left)
      errors.push(p.id + ' cannot swap the meaning of its options.')
  }
  return errors
}
export function coverageWarnings(content: Content) {
  const items = content.items.filter((q) => q.enabled)
  const groups = [
    ...definition.roots,
    ...definition.scopes.map((s) => ({ name: s.positive, scopes: [s.id] })),
  ]
  return groups.flatMap((g) => {
    const covers = (rows: Content['items']) =>
      [1, -1].every(
        (k) =>
          new Set(
            rows
              .filter((q) => q.enabled && q.key === k && g.scopes.includes(q.claimId))
              .map((q) => q.contextFamily),
          ).size >= 2,
      )
    if (!items.some((q) => g.scopes.includes(q.claimId))) return [g.name + ' has no active questions.']
    return covers(launch.items) && !covers(items)
      ? [g.name + ' loses the two-context minimum for at least one key.']
      : []
  })
}
export function differences(a: Content, b: Content) {
  const old = new Map([...a.items, ...a.prompts].map((q) => ['slot' in q ? '#' + q.slot : q.id, q]))
  return [...b.items, ...b.prompts].flatMap((q) => {
    const id = 'slot' in q ? '#' + q.slot : q.id
    const before = old.get(id)
    return Object.entries(q).flatMap(([field, value]) => {
      const prior = before && Object.entries(before).find(([key]) => key === field)?.[1]
      return prior === value ? [] : [{ id, field, from: String(prior ?? '—'), to: String(value ?? '—') }]
    })
  })
}
