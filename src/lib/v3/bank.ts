import { z } from 'zod'
import names from './context-names.json'
import definition from './rc3-definition.json'
import stems from './rc3-agenda-stems.json'
import options from './rc3-agenda-options.json'

const text = z.string().trim().min(1).max(2000)
const item = z
  .object({
    weight: z.number().min(0.01).max(100).default(1),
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

const link = z
  .object({
    claimId: text,
    direction: z.union([z.literal(1), z.literal(-1)]),
    relationship: z.enum(['exact', 'related']),
  })
  .strict()
  .nullable()
const mapping = z
  .object({ agendaId: text, family: z.number().int().min(1).max(12), left: link, right: link })
  .strict()
export type Mapping = z.infer<typeof mapping>
function initialMapping(id: string): Mapping | undefined {
  const scenario = definition.scenarios.find((s) => s.id === id)
  if (!scenario) return
  const [left, right] = scenario.options.map((o) => {
    const l = o.ordinaryLink
    return l
      ? link.parse({ claimId: l.claimId, direction: l.direction, relationship: l.relationship })
      : null
  })
  return { agendaId: 'U' + id, family: scenario.sourceFamily, left, right }
}
const prompt = z
  .object({
    id: text,
    topic: text.max(180),
    stem: text,
    left: text,
    right: text,
    mapping: mapping.optional(),
  })
  .strict()
  .transform((p) => (p.mapping || p.id.startsWith('U') ? p : { ...p, mapping: initialMapping(p.id) }))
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
  const aliases = new Map(Object.entries(names).map(([id, label]) => [label.toLowerCase(), id]))
  const seen = new Set<string>()
  for (const q of content.items) {
    if (!definition.scopes.some((s) => s.id === q.claimId && s.displayFamily === q.displayFamily))
      errors.push('Invalid topic for #' + q.slot)
    const group = q.contextFamily
    if (
      /^ctx:/i.test(group) &&
      !Object.hasOwn(names, group) &&
      !previous.items.some((p) => p.contextFamily === group)
    )
      errors.push('Use a descriptive situation name for #' + q.slot + '.')
    const label = group.replace(/\s+/g, ' ').toLowerCase()
    if (aliases.has(label) && aliases.get(label) !== group)
      errors.push('Choose the existing context group for #' + q.slot + ' instead of duplicating its name.')
    aliases.set(label, group)
    if (!q.enabled) continue
    const key = (q.question + ' ' + (q.premise || '')).trim().replace(/\s+/g, ' ').toLowerCase()
    if (seen.has(key)) errors.push('Duplicate prompt at #' + q.slot)
    seen.add(key)
  }

  const used = new Set<string>()
  for (const p of content.prompts) {
    const m = p.mapping
    if (p.id.startsWith('U') ? !!m : !m) errors.push('Invalid mapping for ' + p.id)
    if (m) {
      if (used.has(m.agendaId) || !launch.prompts.some((r) => r.id.startsWith('U') && r.id === m.agendaId))
        errors.push('Choose a unique policy question for ' + p.id)
      used.add(m.agendaId)
      for (const l of [m.left, m.right])
        if (l && !definition.scopes.some((s) => s.id === l.claimId))
          errors.push('Unknown belief for ' + p.id)
      if (m.left && m.right && m.left.claimId === m.right.claimId && m.left.direction === m.right.direction)
        errors.push(p.id + ' cannot assign the same belief to both sides.')
    }
    if (p.left.toLowerCase() === p.right.toLowerCase()) errors.push(p.id + ' needs distinct options.')
  }
  return errors
}
export function coverageWarnings(content: Content) {
  const items = content.items.filter((q) => q.enabled)
  const groups = [
    ...definition.roots,
    ...definition.scopes.map((s) => ({ name: s.positive, scopes: [s.id] })),
  ]

  const families = Array.from({ length: 12 }, (_, i) => i + 1).filter(
    (f) => content.prompts.filter((p) => p.mapping?.family === f).length < 2,
  )
  return [
    ...families.map((f) => 'Family ' + f + ' needs at least two pairs.'),
    ...groups.flatMap((g) => {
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
    }),
  ]
}
export function differences(a: Content, b: Content) {
  const old = new Map([...a.items, ...a.prompts].map((q) => ['slot' in q ? '#' + q.slot : q.id, q]))
  return [...b.items, ...b.prompts].flatMap((q) => {
    const id = 'slot' in q ? '#' + q.slot : q.id
    const before = old.get(id)

    const fields = (row: Position | ChoicePrompt | undefined): Record<string, unknown> => {
      if (!row) return {}
      if ('slot' in row) return row
      const { mapping: m, ...rest } = row
      if (!m) return rest
      return {
        ...rest,
        'Policy question': m.agendaId,
        'Sampling family': m.family,
        'Option A link': describeLink(m.left),
        'Option B link': describeLink(m.right),
      }
    }
    const priorFields = fields(before)
    return Object.entries(fields(q)).flatMap(([field, value]) => {
      const prior = priorFields[field]
      return prior === value ? [] : [{ id, field, from: String(prior ?? '—'), to: String(value ?? '—') }]
    })
  })
}

export function describeLink(l: Mapping['left']) {
  if (!l) return 'Unlinked'
  const scope = definition.scopes.find((s) => s.id === l.claimId)
  return (
    (l.direction === 1 ? scope?.positive : scope?.negative) + ' (' + l.relationship + ', ' + l.claimId + ')'
  )
}
