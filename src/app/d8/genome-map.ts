// The genome's layout, for pages that only need to know where a question sits (the survey's progress map).
import readingsJson from './genome-readings.json'

type Spec = {
  bands: Record<string, { slot: string; host?: string }>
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
