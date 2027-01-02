// What the share cards say about one result. The results page and the image routes both read this, so a card never
// says anything the page does not. Nothing here scores or ranks a match: the order only picks which few come first.
import { buildGenome } from './genome-model'
import { questionsForEdition } from '@/lib/d8/survey-questions'
import { plain } from './reconcile'
import type { Answers } from '@/lib/d8/bank'

export const storyCards = ['genome', 'matches', 'tension', 'chromosome'] as const
export type StoryCard = typeof storyCards[number]
export type Grade = 'full' | 'qualified'
export type StoryLabel = { name: string; grade: Grade }
/** `bands` are the genome bands this match was read from. */
export type StoryMatch = StoryLabel & { id: string; kind: string; bands: number[] }
export type StoryTension = { left: { question: string; answer: string }; right: { question: string; answer: string } }
/** `ends` are the beliefs held at the far end of their scale, as [belief, answer]. */
export type StoryChromosome = { index: number; name: string; ends: [number, string, string][]; of: number }
export type Story = { matches: StoryMatch[]; compared: boolean; tensions: StoryTension[]; chromosomes: StoryChromosome[] }

export const MAX_PICKS = 5
// The order of the Matches page. The last two say less about politics, so they are offered but never picked by default.
const KINDS = ['Political tradition', 'Political tendency', 'Philosophical position', 'Governing arrangement', 'Economic system', 'Issue stance', 'Personal belief']
const POLITICAL = 5
const MIN_ENDS = 3
// Faith and personal beliefs are nobody's business on a card about politics. No slide is made from these chromosomes.
// A person can still choose to show a match such as Religious faith by name.
const PRIVATE = ['Ethics and religion', 'Beyond politics']

type Row = { grade?: string; superseded?: unknown; display?: string; split?: { support?: string[] } }

export function buildStory(result: { answers: Answers; scores: Record<string, unknown>; edition?: string }): Story {
  const { D, C } = buildGenome(result.answers, result.scores, result.edition ? questionsForEdition(result.edition) : undefined, result.edition)
  const rows = Object.values(C.people)[0] as Record<string, Row>
  const index = new Map(D.chars.map((c, i) => [c.id, i]))
  const held = Object.keys(rows).filter(id => C.names[id] && rows[id]?.superseded !== true)
  const breadth = (id: string) => rows[id].split?.support?.length ?? 0
  const matches = held
    .filter(id => (rows[id].grade === 'full' || rows[id].grade === 'qualified') && KINDS.includes(D.kind[id]))
    .sort((a, b) => KINDS.indexOf(D.kind[a]) - KINDS.indexOf(D.kind[b]) || rows[a].grade!.localeCompare(rows[b].grade!) ||
      breadth(b) - breadth(a) || C.names[a].localeCompare(C.names[b]))
    .map(id => ({ id, name: plain(C.names[id]), kind: D.kind[id], grade: rows[id].grade as Grade,
      bands: Object.keys(C.overlay[id] ?? {}).flatMap(band => index.get(band) ?? []) }))

  const hidden = new Set(D.chr.filter(c => PRIVATE.includes(c.name)).flatMap(c => c.regions.flatMap(r => r.bands)))
  const pairs = (Object.values(D.rv)[0] ?? []).filter(t => !hidden.has(t.left.bi) && !hidden.has(t.right.bi))
  const order = D.tens?.order ?? []
  const rank = (kind: string) => (order.indexOf(kind) + order.length + 1) % (order.length + 1)
  const tensions = [...pairs].sort((a, b) => rank(a.kind) - rank(b.kind)).map(({ left, right }) => {
    // In full: whoever sees the card has not read the survey, so the page's short form would leave them guessing.
    const side = (s: typeof left) => ({ question: plainText(s.question), answer: plainText(s.answer) })
    return { left: side(left), right: side(right) }
  })

  const me = D.people[0]
  const chromosomes = D.chr.map((c, i) => {
    const read = c.regions.flatMap(r => r.bands).filter(b => D.chars[b].scaled && typeof me.cv[b] === 'number')
    const ends = read.filter(b => Math.abs(me.cv[b] as number) === 100)
      .map((b): [number, string, string] => [b, plainText(D.chars[b].t), plainText((me.cv[b] as number) > 0 ? D.chars[b].hi : D.chars[b].lo)])
    return { index: i, name: c.name, ends, of: read.length }
  }).filter(c => c.ends.length >= MIN_ENDS && !PRIVATE.includes(c.name)).sort((a, b) => b.ends.length / b.of - a.ends.length / a.of || a.index - b.index)

  return { matches, compared: held.some(id => !(rows[id].grade === 'hidden' && rows[id].display === 'insufficient')), tensions, chromosomes }
}
const plainText = (text: string) => text.replaceAll('**', '').replace(/\s+/g, ' ').trim()

/** A varied handful to start from: two of each political kind in turn, then the rest. Issue stances only if there is nothing else. */
export function defaultPicks(matches: StoryMatch[]): string[] {
  const political = matches.filter(m => KINDS.indexOf(m.kind) < POLITICAL)
  const pool = political.length ? political : matches.filter(m => m.kind === 'Issue stance')
  const first = pool.filter((m, i) => pool.slice(0, i).filter(x => x.kind === m.kind).length < 2)
  const picked = new Set([...first, ...pool].slice(0, MAX_PICKS).map(m => m.id))
  return pool.filter(m => picked.has(m.id)).map(m => m.id)
}

/** The chosen matches, in the page's order. Anything this result does not match is dropped. */
export function pickMatches(matches: StoryMatch[], picks: unknown): StoryMatch[] {
  if (!Array.isArray(picks)) picks = defaultPicks(matches)
  const wanted = new Set((picks as unknown[]).slice(0, MAX_PICKS))
  return matches.filter(m => wanted.has(m.id))
}

/** The cards this result can fill. */
export function cardsFor(story: Story, picked: number): StoryCard[] {
  return storyCards.filter(card =>
    card === 'genome' ||
    card === 'matches' && (picked > 0 || story.compared && !story.matches.length) ||
    card === 'tension' && story.tensions.length > 0 ||
    card === 'chromosome' && story.chromosomes.length > 0)
}
