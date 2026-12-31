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
  const steps = displaySteps[slot]?.split(' ')
  if (steps && steps.every(id => choices.includes(id))) return new Set(steps)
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

// Display order only. These cases and follow-ups have a natural sequence even
// where no directional score exists. Keep all other responses outside the rail.
const displaySteps: Record<string, string> = {
  'EC-06/Common/1/Rent': '1 2 3',
  'EC-13/Clarify/1': 'general sector case',
  'EC-15/Common/1': 'opposed other permitted required',
  'EC-15/Common/2': 'opposed other permitted required',
  'EC-15/Common/3': 'opposed other permitted required',
  'EN-02/Common/2': 'opposed other permitted required',
  'EN-02/Common/3': 'opposed other permitted required',
  'BE-09/Common/1': 'opposed other permitted required',
  'BE-09/Common/2': 'opposed other permitted required',
  'EC-19/Common/2/Pay': 'individual workplace sector',
  'EC-19/Common/2/Hours': 'individual workplace sector',
  'EN-11/Cases/1': 'high balance low',
  'EN-11/Cases/2': 'high balance low',
  'EN-12/Repair/sunlight-reflection-research': 'opposed against permitted preferred required',
  'EN-12/Repair/sunlight-reflection-trials': 'opposed against permitted preferred required',
  'EN-12/D07/sunlight-reflection-use': 'opposed against permitted preferred required',
  'BE-06/Common/1': 'statehood unspecified autonomy none',
  'BE-06/Explore/1': 'statehood unspecified autonomy none',
  'BE-07/Clarify/1': 'small medium large deep near halt',
  'BE-09/Clarify/1': 'opposed reluctant permitted favored required',
  'BE-09/Clarify/2': 'opposed reluctant permitted favored required',
  'CU-06/Clarify/2': 'opposed reluctant permitted favored required',
  'BE-11/Common/1': 'different equal conditional excluded',
  'BE-11/Common/2': 'assured earned discretion unavailable',
  'C3b.b/Common/1': 'none voluntary compulsory',
  'C3b.b/Common/2': 'none voluntary compulsory',
  'CU-03/Common/1': '3 1 2 4',
  'O5.c/Common/1': 'unavailable voluntary required',
  'O5.c/Clarify/1': 'unavailable voluntary required',
  'SO-01/Common/1': 'never life grounds stage throughout',
  'SO-01/Clarify/1': 'six twelve eighteen twentyfour later',
  'SO-08/Common/1': 'milder same harsher',
  'SO-08/Explore/1': 'milder same harsher',
  'SO-08/D07b/other-severity': 'milder same harsher',
  'G1.a/Common/1': 'regional delegated central',
  'G1.a/Explore/1': 'regional delegated central',
  'G1.c/Clarify/1': 'local assist take_over',
  'S3.b/Common/1': 'prohibited suspicion preventive unrestricted',
  'S3.b/Clarify/1': 'prohibited suspicion preventive unrestricted',
  'S3.e/Common/2': 'favor neutral reject',
  'S5b.e/Cases/1': 'none independent unilateral',
  'S5b.e/Cases/2': 'none independent unilateral',
  'W2a.c/Cases/1': 'combat noncombat no_aid',
  'W2a.c/Cases/2': 'combat noncombat no_aid',
  'S1.b/P87/duty': 'yes consent none',
}

export function surveyChoices(slot: string, available: string[]) {
  const steps = displaySteps[slot]?.split(' ')
  if (steps && steps.every(id => available.includes(id))) {
    return [...steps, ...available.filter(id => !steps.includes(id))]
  }
  const rail = ladder(slot, available)
  if (!rail || rail.has(available[0])) return available
  return [...rail, ...available.filter(id => !rail.has(id))]
}
