/** Two simulated respondents, reduced to positions. Each edition has its own file, and the page hands the browser only the
 *  one for the edition people get now: see landing-edition.ts. */
export type Example = { v: (number | null)[]; s: number[]; k: Record<string, number[]>; r: string[] }
export type Try = { i: number; q: string; o: [string, number | null, 0 | 1][] }
/** What the browser gets. */
export type Examples = {
  chr: { n: string; r: [string, number][] }[]
  b: string[][]
  people: Example[]
  diff: number[]
  count: { common: number; different: number; strength: number }
  names: [string, number][]
  /** offBands: some of its defining beliefs are read from answers that color no band. */
  shared: { name: string; core: number; agree: number[]; oppose: number[]; traits: [number, number, number][]; offBands?: boolean }
}
/** A file also holds the questions to try, whose wording landing-edition.ts replaces with the survey's. */
export type Data = Examples & { tries: Try[] }
export type Pair = { i: number; v: [number, number]; lo: string; hi: string; q: string[]; a: string[] }
/** The sample profile: how many pairs it has, where each of its bands sits, and the pairs the page shows. */
export type Tensions = { total: number; w: (number | null)[]; pairs: Pair[] }

/** Where everything in one edition's genome sits. */
export function genomeOf(DATA: Examples) {
  const N = DATA.b.length
  /** The bands where the shared tradition's defining beliefs land: [supports or opposes for A, the same for B]. */
  const TRAIT: Record<number, [number, number]> = Object.fromEntries(DATA.shared.traits.map(([i, a, b]) => [i, [a, b]]))

  /** Which chromosome and region each band sits in, and where each chromosome starts. */
  const CHR: number[] = []
  const REGION: string[] = []
  const START: number[] = []
  /** Offset of a band inside its chromosome, counted in bands, plus the number of region gaps before it. */
  const INDEX: number[] = []
  const GAPS: number[] = []
  const SIZE: number[] = []
  DATA.chr.forEach((c, ci) => {
    START.push(CHR.length)
    let k = 0
    c.r.forEach(([name, n], ri) => { for (let j = 0; j < n; j++) { CHR.push(ci); REGION.push(name); INDEX.push(k++); GAPS.push(ri) } })
    SIZE.push(k)
  })
  return { DATA, N, TRAIT, CHR, REGION, START, INDEX, GAPS, SIZE }
}
export type Genome = ReturnType<typeof genomeOf>

const STOPS = [[0, 163, 155], [26, 143, 224], [89, 57, 223], [214, 51, 154]], PALE = [236, 234, 244]
/** The genome gradient: hue is the side, strength of colour is how far. Same formula as the results page. */
export function grad(x: number): string {
  const t = (x + 100) / 200 * 3, i = Math.min(2, Math.floor(t)), f = t - i, w = .16 + .84 * Math.pow(Math.abs(x) / 100, .85)
  return 'rgb(' + STOPS[i].map((c, j) => Math.round(PALE[j] + (c + (STOPS[i + 1][j] - c) * f - PALE[j]) * w)).join(',') + ')'
}
export const GRAD_CSS = 'linear-gradient(90deg,' + [-100, -75, -50, -25, 0, 25, 50, 75, 100].map(grad).join(',') + ')'
export const NAMED = ['#3f3c55', '#a9a5c0', '#6b6788', '#cdc9df', '#55516f', '#8d89a8', '#2b2940', '#bdb9d2', '#77739a', '#e0ddec']
export const RED = '#d92f49', AMBER = '#e8a11c', ORANGE = '#e8650f', INK = '#17171c', VIOLET = '#5939df'
