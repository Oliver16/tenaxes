import type { Answer, Answers, Route } from '@/lib/d8/bank'
import data from './survey-cards.json'

export type Pair = {
  id: string
  rule: string | null
  slots: string[]
  switches: string[]
  prompt?: string
}

export type Grid = {
  id: string
  stem: string
  rows: { slot: string; label: string; help?: string }[]
  options: Record<string, string | undefined>
  help?: string
  sameForAll?: boolean
  rowOptions?: boolean
}

type Module = NonNullable<Route['modules']>[number]
export type Screen = { key: string; slots: string[]; module?: Module } & (
  { kind: 'single' } | { kind: 'pair'; pair: Pair; rule?: string } | { kind: 'grid'; grid: Grid }
)

const pairs: Pair[] = data.pairs
const grids: Grid[] = data.grids
const gridFrom = new Map(grids.flatMap(grid => grid.rows.map(({ slot }) => [slot, grid] as const)))
const pairedSlots = new Set(pairs.flatMap(pair => pair.slots))
/** The other case of each matched pair. */
export const otherCase = new Map(pairs.flatMap(({ slots: [a, b] }) => [[a, b], [b, a]] as const))
const pairFrom = new Map(pairs.flatMap(pair =>
  [...pair.slots, ...(pair.rule && !gridFrom.has(pair.rule) && !pairedSlots.has(pair.rule) ? [pair.rule] : [])]
    .map(slot => [slot, pair] as const),
))

function isReversed(orderIndex: number, pair: Pair) {
  // Every pair has 64 assignments in each direction. The mask gives different
  // pair orders within the same checked module order without another stored seed.
  let mask = 0
  for (const char of pair.id) mask = Math.imul(mask, 31) + char.charCodeAt(0)
  const bits = orderIndex & (1 + ((mask >>> 0) % 127))
  let parity = 0
  for (let bit = bits; bit; bit >>>= 1) parity ^= bit & 1
  return parity === 1
}

export function surveyScreens(route: Route, orderIndex?: number): Screen[] {
  if (!route.modules || orderIndex === undefined) {
    return route.active.map(slot => ({ kind: 'single', key: slot, slots: [slot] }))
  }
  return route.modules.flatMap(module => {
    const seen = new Set<string>()
    const inModule = new Set(module.slots)
    const screens: Screen[] = []
    for (const slot of module.slots) {
      if (seen.has(slot)) continue
      const grid = gridFrom.get(slot)
      const pair = pairFrom.get(slot)
      let screen: Screen
      if (grid) {
        const slots = grid.rows.map(row => row.slot).filter(s => inModule.has(s))
        screen = { kind: 'grid', key: 'grid:' + grid.id + ':' + module.id, slots, grid, module }
      } else if (pair?.slots.every(s => inModule.has(s))) {
        const rule = pair.rule && pairFrom.get(pair.rule) === pair && inModule.has(pair.rule) ? pair.rule : undefined
        if (rule && rule !== slot) continue
        const cases = isReversed(orderIndex, pair) ? pair.slots.slice().reverse() : pair.slots
        screen = { kind: 'pair', key: 'pair:' + pair.id, slots: rule ? [rule, ...cases] : cases, pair, rule, module }
      } else {
        screen = { kind: 'single', key: slot, slots: [slot], module }
      }
      screens.push(screen)
      for (const s of screen.slots) seen.add(s)
    }
    return screens
  })
}

export function same(a: Answer | undefined, b: Answer | undefined): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every(x => b.includes(x))
  return a === b
}

/** The second case was answered in the light of the first. Once the first changes, take the second back and ask it again. */
export function reaskSecond(screens: Screen[], before: Answers, next: Answers): Answers {
  const stale = screens.flatMap(screen => {
    if (screen.kind !== 'pair') return []
    const [first, second] = screen.slots.slice(-2)
    return before[first] !== undefined && before[second] !== undefined &&
      !same(before[first], next[first]) && same(before[second], next[second]) ? [second] : []
  })
  return stale.length ? Object.fromEntries(Object.entries(next).filter(([slot]) => !stale.includes(slot))) : next
}

/** Find the next unfinished screen, wrapping around for new follow-ups opened by an edit. */
export function nextOpenScreen(route: Route, screens: Screen[], from: string | null): string | null {
  const open = new Set(route.remaining)
  const at = screens.findIndex(screen => from !== null && screen.slots.includes(from))
  const ordered = [...screens.slice(at + 1), ...screens.slice(0, at + 1)]
  return ordered.map(screen => screen.slots.find(slot => open.has(slot))).find(slot => slot !== undefined) ?? null
}

// After reopening a draft, only reconstruct cards with a decision made in this edition.
// An untouched update can have hundreds of prefilled cards before its first open one.
export function resumeTrail(route: Route, screens: Screen[], carried: string[] = []) {
  const inherited = new Set(carried)
  const firstOpen = nextOpenScreen(route, screens, null)
  const trail: string[] = []
  for (const screen of screens) {
    if (firstOpen && screen.slots.includes(firstOpen)) break
    if (screen.slots.some(slot => !inherited.has(slot) && Object.hasOwn(route.used, slot))) trail.push(screen.key)
  }
  return trail
}

export function previousVisit(trail: string[], screens: Screen[], current?: string) {
  const active = new Map(screens.map(s => [s.key, s]))
  for (let i = trail.length - 1; i >= 0; i--) {
    const card = active.get(trail[i])
    if (card && card.key !== current) return { slot: card.slots[0], index: i }
  }
  return null
}
