// The genome's layout, for pages that only need to know where a question sits (the survey's progress map).
import readingsJson from './genome-readings.json'

type Spec = {
  bands: Record<string, { slot: string; host?: string; k?: string; map?: Record<string, number | null> }>
  chromosomes: { id: string; name: string; regions: { id: string; name: string; bands: string[] }[] }[]
  slots: Record<string, [string | null | undefined, string]>
}
const spec = readingsJson as unknown as Spec

/** Chromosomes, regions and visible bands in genome order. Each band is decided by one question. */
export const GENOME_MAP = spec.chromosomes.map(c => ({
  id: c.id, name: c.name,
  regions: c.regions.map(r => ({ id: r.id, name: r.name, bands: r.bands.map(id => ({ id, slot: spec.bands[id].slot })) })),
}))

const place: Record<string, { band: string; chromosome: string; region: string }> = {}
for (const c of GENOME_MAP) for (const r of c.regions) for (const b of r.bands) place[b.id] = { band: b.id, chromosome: c.name, region: r.name }

/** The visible band a question belongs to: the one it decides, or the one its case, detail or follow-up sits under. */
export function whereIs(slot: string): { band: string; chromosome: string; region: string } | undefined {
  const s = Object.prototype.hasOwnProperty.call(spec.slots, slot) ? spec.slots[slot] : undefined
  const id = s?.[0]
  if (!id || !Object.prototype.hasOwnProperty.call(spec.bands, id)) return undefined
  return place[spec.bands[id].host ?? id]
}

const bySlot: Record<string, { map?: Record<string, number | null>; k?: string }> = {}
for (const b of Object.values(spec.bands)) bySlot[b.slot] = b

/**
 * For a question whose answers run in order from one end to the other: which of the shown choices are steps on that
 * ladder. Choices that are off it ("another approach") are left out. Null when the question is not an ordered ladder.
 */
export function ladder(slot: string, choices: string[]): Set<string> | null {
  const b = Object.prototype.hasOwnProperty.call(bySlot, slot) ? bySlot[slot] : undefined
  if (!b || b.k !== 'o' || !b.map) return null
  const map = b.map
  const rungs = choices.filter(c => typeof map[c] === 'number')
  const vals = rungs.map(c => map[c] as number)
  const up = vals.every((v, i) => i === 0 || v > vals[i - 1]), down = vals.every((v, i) => i === 0 || v < vals[i - 1])
  if (rungs.length < 3 || !(up || down)) return null
  // the steps must sit together, in order, ahead of any off-ladder choice
  const first = choices.indexOf(rungs[0])
  if (!rungs.every((c, i) => choices[first + i] === c)) return null
  return new Set(rungs)
}
