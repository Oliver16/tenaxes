import 'server-only'
// What each profile, issue stance and finding asks for, for the public methodology pages. The rules come from the same
// view as the admin pages, which a test holds to the scorer's own tables. Nothing here is written by hand.
import { EDITION, profileList, profileView, type ProfileView } from '@/lib/admin/matching-map'
import catalogJson from './cases-3-catalog.json'
import sourcesJson from './cases-3-profile-sources.json'
import stanceSourcesJson from './cases-3-stance-sources.json'
import stancesJson from './cases-3-stances.json'
import { editionOf, newest } from './edition'

export type Source = { author: string; title: string; year: string; type: string; url: string | null; opened: boolean }
const sources = { ...sourcesJson, ...stanceSourcesJson } as unknown as Record<string, Source[]>
const rules = { ...catalogJson.rules, ...stancesJson.rules } as unknown as Record<string, Record<string, { family: string }>>

/** These pages describe one edition's rules. If its release is taken back, they go with it. */
export const published = editionOf(newest).matching === editionOf(EDITION).matching

export type Belief = ProfileView['beliefs'][number]
/** Beliefs of one family are one belief read in two ways, so the scorer counts them once. */
function families(id: string, beliefs: Belief[]): Belief[][] {
  const out = new Map<string, Belief[]>()
  for (const b of beliefs) {
    const key = rules[id]?.[b.id]?.family ?? b.id
    out.set(key, [...(out.get(key) ?? []), b])
  }
  return [...out.values()]
}
const slugOf = (name: string) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function make(id: string) {
  const view = profileView(id), of = (role: Belief['role']) => view.beliefs.filter(b => b.role === role)
  return {
    ...view, slug: slugOf(view.name),
    irreducible: families(id, of('irreducible')), usual: families(id, of('application')), common: of('common'), contrary: of('contrary'),
    /** Only what we opened, or read at least in part. The rest were candidates we could not get. */
    read: (sources[id] ?? []).filter(s => s.url),
  }
}
export type Criteria = ReturnType<typeof make>

let all: Criteria[] | undefined
export const criteria = () => (all ??= profileList().profiles.map(p => make(p.id)))
export const criteriaFor = (slug: string) => criteria().find(c => c.slug === slug)
export const pathTo = (c: { slug: string }) => '/methodology/profiles/' + c.slug
