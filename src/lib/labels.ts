import labels from './labels.json'
import catalog from './d8/catalog.json'
import readings from '../app/d8/genome-readings.json'

/** Words followed by the numbers of the notes that support them. */
export type Run = [string, ...number[]]
export type Source = { text: string; url: string | null; at: string }
export type Label = {
  id: string; slug: string; question: string
  lead: Run[]; beliefs: Run[][]; away: Run[]; differ: Run[]; near: { id: string; text: Run[] }[]; sources: Source[]
}
type Readings = {
  bands: Record<string, { t: string }>; kinds: Record<string, string>; profiles: Record<string, string[]>
  chromosomes: { id: string; name: string; regions: { bands: string[] }[] }[]
}
const R = readings as unknown as Readings

/** Built from content/labels by scripts/build-labels.py. */
export const LABELS = labels as unknown as Label[]
export const bySlug = (slug: string) => LABELS.find(l => l.slug === slug)
export const byId = (id: string) => LABELS.find(l => l.id === id)!
export const nameOf = (id: string) => (catalog as unknown as { names: Record<string, string> }).names[id].replace(/ \([A-Z]{2}\)$/, '')
export const kindOf = (id: string) => R.kinds[id]
export const KINDS: [kind: string, heading: string, note: string][] = [
  ['Political tradition', 'Political traditions', 'Schools of political thought with a history and writers of their own.'],
  ['Political tendency', 'Political tendencies', 'Leanings that turn up across several traditions.'],
  ['Governing arrangement', 'Governing arrangements', 'Views about who should hold power and how it should be limited.'],
  ['Economic system', 'Economic systems', 'Views about who owns productive property and how goods are shared out.'],
  ['Philosophical position', 'Philosophical positions', 'Views about morality, community and duty that shape political ones.'],
  ['Specific finding', 'Specific finding', 'One narrow kind of claim, reported only when answers state it.'],
]

/** The 18 chromosomes, each with the positions this label is read from and where they sit. */
export function positions(id: string) {
  const mine = new Set(R.profiles[id])
  return R.chromosomes.map(c => {
    const all = c.regions.flatMap(r => r.bands)
    return { id: c.id, name: c.name, size: all.length, on: all.flatMap((b, at) => mine.has(b) ? [{ at, name: R.bands[b].t }] : []) }
  })
}
export const text = (runs: Run[]) => runs.map(r => r[0]).join('').trim()
/** The opening as a search description: whole sentences where they fit, otherwise cut at a word. */
export function summary(runs: Run[], most = 160) {
  const all = text(runs), first = all.match(/^.*?[.](?= [A-Z]|$)/)?.[0] ?? all
  if (first.length <= most) return first.length >= 70 ? first : first + ' What its holders believe, where they differ and the sources.'
  return first.slice(0, most - 1).replace(/[,;:]?\s+\S*$/, '') + '…'
}
