import { z } from 'zod'

export const shareFormats = {
  wide: { width: 1200, height: 630 },
  story: { width: 1080, height: 1920 }
} as const
export type ShareFormat = keyof typeof shareFormats
export function isShareFormat(value: string): value is ShareFormat {
  return value === 'wide' || value === 'story'
}

const axisSchema = z.object({
  id: z.string().regex(/^[CF]\d{1,2}$/),
  score: z.number().min(-1).max(1).nullable()
})
export const shareScopes = ['signature', 'full'] as const
export type ShareScope = typeof shareScopes[number]
export function isShareScope(value: unknown): value is ShareScope { return value === 'signature' || value === 'full' }
const score = z.number().min(-1).max(1).nullable()
const shortText = z.string().max(500)
export const reportSchema = z.object({
  bank: z.string().max(50).nullable(),
  answered: z.number().int().nonnegative(),
  unsure: z.number().int().nonnegative(),
  dimensions: z.array(z.object({
    id: z.string(), name: shortText, negative: shortText, positive: shortText,
    score, principles: score, choices: score,
    answered: z.number().int().nonnegative(), available: z.number().int().nonnegative(),
    confidence: z.string()
  })).max(32),
  patterns: z.array(z.object({ name: shortText, description: z.string().max(2000) })).max(20),
  alignment: z.object({ rating: z.number().min(0).max(100), label: shortText }).nullable(),
  tensions: z.array(z.object({ a: shortText, b: shortText, lean: score, answered: z.number().int().nonnegative(),
    confidence: shortText, classification: shortText })).max(200),
  answers: z.array(z.object({ axis: z.string(), prompt: z.string().max(10000), response: shortText })).max(1000).optional()
})
export type ShareReport = z.infer<typeof reportSchema>
export const snapshotSchema = z.object({
  version: z.literal(1),
  axes: z.array(axisSchema).min(2).max(32)
    .refine(axes => new Set(axes.map(axis => axis.id)).size === axes.length)
    .refine(axes => axes.some(axis => axis.score !== null)),
  report: reportSchema.optional()
})
export type ShareSnapshot = z.infer<typeof snapshotSchema>
export const shareTokenPattern = /^[A-Za-z0-9_-]{43}$/
export const resultIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Only the displayed, stored axis scores are copied. No identity, raw answers,
// session ID, archetype labels or live matcher dependencies enter the snapshot.
export function makeSnapshot(result: {
  core_axes: unknown; facets: unknown; response_coverage: unknown
}): ShareSnapshot | null {
  const coverage = new Map<string, number>()
  for (const row of Array.isArray(result.response_coverage) ? result.response_coverage : []) {
    if (row && typeof row.axis_id === 'string' && typeof row.answered_primary_items === 'number')
      coverage.set(row.axis_id, row.answered_primary_items)
  }
  const axes = [result.core_axes, result.facets].flatMap(group => Array.isArray(group) ? group : [])
    .map(axis => ({
      id: axis?.axis_id,
      score: (coverage.get(axis?.axis_id) ?? 0) > 0 ? axis?.score : null
    }))
  const parsed = snapshotSchema.safeParse({ version: 1, axes })
  return parsed.success ? parsed.data : null
}

export function sharePath(token: string) { return '/share/' + token }
export function imagePath(token: string, format: ShareFormat) { return sharePath(token) + '/image/' + format }
// Same midpoint cubic interpolation as SignaturePreview. Break the trace at
// missing axes rather than connecting or treating them as neutral.
export function waveform(snapshot: ShareSnapshot, width: number, height: number) {
  const step = width / snapshot.axes.length
  const x = (i: number) => step * (i + .5)
  const y = (score: number) => height / 2 - score * height * .45
  const points = snapshot.axes.map((axis, i) => ({
    ...axis, x: x(i), y: axis.score === null ? null : y(axis.score)
  }))
  const paths: string[] = []
  const bars: { x: number; y: number }[] = []
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[i + 1]
    if (a.y === null) continue
    bars.push({ x: a.x, y: a.y })
    if (!b || b.y === null) continue
    const mid = (a.x + b.x) / 2
    paths.push('M ' + a.x + ' ' + a.y + ' C ' + mid + ' ' + a.y + ' ' + mid + ' ' + b.y + ' ' + b.x + ' ' + b.y)
    for (let j = 1; j < 8; j++) {
      const t = j / 8, u = 1 - t
      bars.push({ x: u*u*u*a.x + 3*u*u*t*mid + 3*u*t*t*mid + t*t*t*b.x,
        y: u*u*u*a.y + 3*u*u*t*a.y + 3*u*t*t*b.y! + t*t*t*b.y! })
    }
  }
  return { points, paths, bars }
}



