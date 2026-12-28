import { AXES, FLAVOR_ARCHETYPES, type AxisId } from './instrument'
import type { FlavorMatch, AxisScore as AxisScoreSummary } from './supabase'
import type { AxisScore } from './database.types'

type Coverage = { axis_id: string; coverage: number; answered_primary_items?: number; available_primary_items?: number }
export const MODEL = 'archetypes-3.0'
export const CLOSE_MARGIN = .05
export const CENTER = .25

// Missing values never become moderate positions. Passing no coverage is
// reserved for pre-qualified scores, e.g. the interactive waveform.
export function qualifiedScores(scores: Record<string, number>, coverage?: Coverage[]) {
  const usable = coverage && new Set(coverage.filter(c =>
    Number.isFinite(c.coverage) && c.coverage >= .5 && c.coverage <= 1 &&
    (c.answered_primary_items === undefined || c.answered_primary_items >= Math.min(8, Math.ceil((c.available_primary_items ?? 16) / 2)))
  ).map(c => c.axis_id))
  return Object.fromEntries(Object.keys(AXES).filter(id =>
    (!usable || usable.has(id)) && Number.isFinite(scores[id]) && Math.abs(scores[id]) <= 1
  ).map(id => [id, scores[id]]))
}

export function matchStrengthLabel(affinity: number): string {
  if (affinity >= .9) return 'Very strong'
  if (affinity >= .75) return 'Strong'
  if (affinity >= .55) return 'Moderate'
  return 'Partial'
}

export function targetFor(weight: number) {
  return weight === 1 ? .60 : weight === .5 ? .40 : .30
}

export function evaluateType(type: typeof FLAVOR_ARCHETYPES[number], qualified: Record<string, number>, minimumMean = .30) {
  let total = 0, observed = 0, loss = 0, core = 0, count = 0, dimensions = 0
  for (const {axis, direction, weight} of type.components) {
    total += weight
    const value = qualified[axis]
    if (value === undefined) {
      if (weight === 1) return null
      continue
    }
    dimensions++
    observed += weight
    if (direction === 0) {
      if (Math.abs(value) > CENTER) return null
      continue
    }
    const alignment = direction * value
    if (weight === 1) {
      if (alignment < .10) return null
      core += alignment
      count++
    }
    // A large mismatch cannot be cancelled by going further on another axis.
    const gap = Math.max(0, targetFor(weight) - alignment)
    loss += weight * gap * gap
  }
  if (count < 2 || core / count < minimumMean || observed < .75 * total) return null
  const affinity = 1 - Math.sqrt(loss / observed)
  if (affinity < .30) return null
  return { affinity, observed, total, dimensions }
}

export function computeFlavorMatches(scores: Record<string, number>, coverage?: Coverage[]): FlavorMatch[] {
  const qualified = qualifiedScores(scores, coverage)
  if (Object.keys(qualified).length < 12) return []
  const matches: FlavorMatch[] = []
  for (const type of FLAVOR_ARCHETYPES) {
    const fit = evaluateType(type, qualified)
    if (!fit) continue
    matches.push({
      flavor_id: type.id, name: type.name, affinity: fit.affinity,
      model: MODEL, dimensions: fit.dimensions,
      match_strength: matchStrengthLabel(fit.affinity),
      description: type.description, color: type.color
    })
  }
  matches.sort((a,b) => b.affinity - a.affinity || a.flavor_id.localeCompare(b.flavor_id))
  const leaders = matches.filter(m => matches[0].affinity - m.affinity <= CLOSE_MARGIN + 1e-12)
  if (leaders.length > 1) for (const m of leaders) m.close = true
  return matches
}

function poleLabelFor(axis: { pole_negative: string; pole_positive: string }, score: number): string {
  if (score < -0.6) return `Strong ${axis.pole_negative}`
  if (score < -0.2) return `Moderate ${axis.pole_negative}`
  if (score <= 0.2) return 'Centrist / Mixed'
  if (score <= 0.6) return `Moderate ${axis.pole_positive}`
  return `Strong ${axis.pole_positive}`
}

/** Axis metadata as stored in the database's axes table. */
export interface DbAxisMeta {
  id: string
  name: string
  pole_negative?: string | null
  pole_positive?: string | null
  family?: string | null
}

/**
 * Convert raw axis scores into the display summaries stored on
 * survey_results (core_axes / facets), with pole labels resolved.
 *
 * When database axes rows are supplied, their `family` column is
 * authoritative for the core/facet split (and their names/pole labels
 * are used), so an axis added to the database never silently vanishes
 * from results. The static AXES registry is only the fallback.
 */
export function buildAxisSummaries(
  axisScores: Pick<AxisScore, 'axis_id' | 'score'>[],
  dbAxes?: DbAxisMeta[]
): { core_axes: AxisScoreSummary[]; facets: AxisScoreSummary[] } {
  const core_axes: AxisScoreSummary[] = []
  const facets: AxisScoreSummary[] = []
  const dbById: Record<string, DbAxisMeta> = Object.fromEntries(
    (dbAxes ?? []).map(a => [a.id, a])
  )

  for (const s of axisScores) {
    const db = dbById[s.axis_id]
    const staticMeta = AXES[s.axis_id as AxisId]
    if (!db && !staticMeta) continue

    const meta = {
      name: db?.name ?? staticMeta!.name,
      pole_negative: db?.pole_negative ?? staticMeta?.pole_negative ?? '',
      pole_positive: db?.pole_positive ?? staticMeta?.pole_positive ?? ''
    }

    const summary: AxisScoreSummary = {
      axis_id: s.axis_id,
      name: meta.name,
      score: s.score,
      pole_negative: meta.pole_negative,
      pole_positive: meta.pole_positive,
      pole_label: poleLabelFor(meta, s.score)
    }

    const isFacet = db?.family
      ? db.family === 'facet'
      : !!(staticMeta as { is_facet?: boolean } | undefined)?.is_facet
    if (isFacet) {
      facets.push(summary)
    } else {
      core_axes.push(summary)
    }
  }

  const byId = (a: AxisScoreSummary, b: AxisScoreSummary) =>
    a.axis_id.localeCompare(b.axis_id, undefined, { numeric: true })
  core_axes.sort(byId)
  facets.sort(byId)

  return { core_axes, facets }
}

/**
 * Convenience: scores array -> { axisId: score } map.
 */
export function scoresById(axisScores: Pick<AxisScore, 'axis_id' | 'score'>[]): Record<string, number> {
  return Object.fromEntries(axisScores.map(s => [s.axis_id, s.score]))
}
