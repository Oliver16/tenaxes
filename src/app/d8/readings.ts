// The results page's reading list for each edition: bands, positions, chromosomes, principle-and-case pairs and review
// prompts. A saved result or shared link is always read through the list of its own edition.
import { editionOf } from '@/lib/d8/edition'
import { once, survey } from '@/lib/d8/cases-3'
import type { Edition } from '@/lib/d8/editions'
import readingsJson from './genome-readings.json'

type Case = { slot: string; map: Record<string, number | null> }
export type Reading = {
  t: string; g: string; slot: string; k: 'o' | 'c'
  lo?: string; hi?: string; map?: Record<string, number | null>
  codes?: string[]; ex?: string[]; multi?: number
  strong?: string[]; stops?: Record<string, string>; host?: string; cases?: Case[]
}
export type Spec = {
  version: string; compare: string
  bands: Record<string, Reading>
  groups: Record<string, { name: string; detail: string[] }>
  chromosomes: { id: string; name: string; regions: { id: string; name: string; bands: string[] }[] }[]
  slots: Record<string, [string | null | undefined, string]>
  cases: { id: string; p: string; c: string; flags: [string, string][]; note: string }[]
  prompts: { id: string; kind: string; l: string; lc: string[]; lb: string; r: string; rc: string[]; rb: string; note: string }[]
  profiles: Record<string, string[]>
  kinds: Record<string, string>
  /** How many answer pairs to show before "Show the rest", and the order of their kinds. */
  first?: number; order?: string[]
}
export type Readings = Spec & {
  /** The visible reading IDs, in genome order, and the place of each. */
  ids: string[]
  index: Record<string, number>
  /** The band that carries a topic's private notes. */
  topicBands: Map<string, number>
  /** Every answer a named band can show, in the order its labels are listed. */
  codes: (band: Reading) => string[]
}

const contextBands: Record<string, string> = {
  'EC-01':'EC-01~2', 'EC-02':'EC-02~2', 'W2b.c':'W2b.c~2',
}

/** `extra` adds answer codes to the named band of a question, after the ones in the file. */
function readings(spec: Spec, extra: Record<string, string[]> = {}): Readings {
  const ids = spec.chromosomes.flatMap(c => c.regions.flatMap(r => r.bands))
  const topicBands = new Map<string, number>()
  ids.forEach((id, i) => {
    const { g } = spec.bands[id]
    if ((contextBands[g] ?? id) === id && !topicBands.has(g)) topicBands.set(g, i)
  })
  return { ...spec, ids, index: Object.fromEntries(ids.map((id, i) => [id, i])), topicBands,
    codes: band => [...(band.codes ?? []), ...(extra[band.slot] ?? [])] }
}

const first = readingsJson as unknown as Spec
const readings3 = once(() => readings(survey().readings))
const sets: Record<Edition['readings'], Readings> = {
  original: readings(first),
  'cases-2': readings(first, { 'EC-02/D08b/title': ['working', 'private'] }),
  get 'cases-3'() { return readings3() },
}

export const readingsFor = (edition?: string): Readings => sets[editionOf(edition).readings]
