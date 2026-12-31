// Turns one real result (answers + the 82 profile records) into the view model the genome renderer draws.
// Display only: nothing here feeds scoring. Band colours come from genome-key.json, a provisional projection.
// Items marked rv have a placement the semantic audit has not cleared yet; bands that rest only on those are flagged.
import { questions, order, type Answer, type Answers } from '@/lib/d8/bank'
import catalogJson from '@/lib/d8/catalog.json'
import taxonomyJson from '@/lib/d8/taxonomy.json'
import slotMapJson from '@/lib/d8/slot-map.json'
import reviewRulesJson from '@/lib/d8/review-rules.json'
import keyJson from './genome-key.json'
import positionsJson from './genome-positions.json'

type KeyItem = { slot: string; k: number | Record<string, number>; ap: number; rv?: number }
type KeyBand = { lo: string; hi: string; subs: { sign: number; items: KeyItem[] }[] }
type TaxBand = { name: string; kind: string; form: string; chromosome: string; region: string; slots: string[]; related: string[] }
type Taxonomy = {
  chromosomes: { id: string; name: string; regions: { id: string; name: string; bands: string[] }[] }[]
  bands: Record<string, TaxBand>
  home: Record<string, string>
  profiles: Record<string, { name: string; bands: string[]; regions: string[] }>
}
type SlotInfo = { aspectCandidate?: string | null; aspectReview?: boolean; numericCandidate?: boolean }
type ReviewRule = { kind: string; left: string; leftCodes: string[]; right: string; rightCodes: string[]; note: string }

const taxonomy = taxonomyJson as unknown as Taxonomy
const slotMap = slotMapJson as unknown as Record<string, SlotInfo>
const reviewRules = reviewRulesJson as unknown as ReviewRule[]
const key = keyJson as unknown as { version: string; bands: Record<string, KeyBand>; kinds: Record<string, string> }
type PosKey = { type: 'ordered' | 'named' | 'set'; pos: string[]; lead?: Record<string, Record<string, number | number[]>>; every?: Record<string, Record<string, number | number[]>> }
// Characteristic-level legend for beliefs whose questions do not sit on a two-ended scale: named positions, and which answers hold them.
const positions = (positionsJson as unknown as { version: string; bands: Record<string, PosKey> }).bands

/** Which of a characteristic's named positions these answers hold. null = no question that decides it was answered. */
function heldPositions(k: PosKey, answers: Answers): { held: number[]; used: string[]; state: string } {
  const read = (slot: string, map: Record<string, number | number[]>) => {
    const v = answers[slot]
    if (v === undefined || v === 'unsure' || v === 'skip') return null
    return (Array.isArray(v) ? v : [v]).flatMap(c => (has(map, c) ? map[c] : []))
  }
  const seen = (slots: string[]) => {
    const vs = slots.filter(s => has(answers, s)).map(s => answers[s])
    return !vs.length ? 'notasked' : vs.every(v => v === 'unsure' || v === 'skip') ? 'unsure' : 'offscale'
  }
  if (k.every) {
    const slots = Object.keys(k.every), got = slots.map(s => read(s, k.every![s]))
    const held = [...new Set(got.flatMap(g => g ?? []))].sort((a, b) => a - b)
    return { held, used: slots.filter((_, j) => got[j] !== null), state: held.length ? 'position' : got.some(g => g !== null) ? 'noneheld' : seen(slots) }
  }
  const slots = Object.keys(k.lead ?? {})
  for (const slot of slots) {
    const got = read(slot, k.lead![slot])
    if (got && got.length) return { held: [...new Set(got)].sort((a, b) => a - b), used: [slot], state: 'position' }
  }
  return { held: [], used: slots.filter(s => has(answers, s)), state: seen(slots) }
}

const catalog = catalogJson as unknown as { names: Record<string, string>; rules: Record<string, unknown>; grouping: Record<string, unknown> }

export const DISPLAY_KEY_VERSION = key.version + '-audited'
export const POSITION_KEY_VERSION = (positionsJson as { version: string }).version
export type Status = 'answered' | 'neutral' | 'unsure' | 'skipped' | 'not asked'
/** [slot, answer label, status, aspect, sets the colour (0/1), position on the band's scale, concrete case (0/1)] */
export type Evidence = [string, string, Status, string | null, 0 | 1, number | null, 0 | 1]
/** [position, in principle, in concrete cases, state] */
export type BandValue = [number | null, number | null, number | null, string]

const AGREE: Record<string, number | null> = { sa: 100, a: 50, n: null, d: -50, sd: -100 }
const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null)
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)

function label(slot: string, v: Answer): string {
  if (v === 'unsure') return 'Unsure'
  if (v === 'skip') return 'Skipped'
  const q = questions[slot]
  const codes = Array.isArray(v) ? v : [v]
  return codes.map(c => (q && has(q.options, c) ? q.options[c] : c)).join(' · ')
}

function status(slot: string, v: Answer | undefined): Status {
  if (v === undefined) return 'not asked'
  if (v === 'unsure') return 'unsure'
  if (v === 'skip') return 'skipped'
  const q = questions[slot]
  if (v === 'n' && q && q.ids.includes('sa') && q.ids.includes('sd')) return 'neutral'
  return 'answered'
}

function position(k: KeyItem['k'], v: Answer): [number | null, string] {
  if (v === 'unsure' || v === 'skip') return [null, 'unsure']
  if (typeof k === 'number') {
    const a = typeof v === 'string' && has(AGREE, v) ? AGREE[v] : null
    return a === null ? [null, 'nolean'] : [k * a, 'value']
  }
  const vals = (Array.isArray(v) ? v : [v]).filter(c => has(k, c)).map(c => k[c])
  return vals.length ? [mean(vals), 'value'] : [null, 'offscale']
}

const hit = (v: Answer | undefined, codes: string[]) =>
  v !== undefined && (Array.isArray(v) ? v : [v]).some(c => codes.includes(c))

export function buildModel(answers: Answers, scores: Record<string, unknown>, mode: 'preview'|'audited' = 'preview') {
  const cleared = (item: KeyItem) => !item.rv && slotMap[item.slot]?.numericCandidate === true
  const fallback = mode === 'preview'
  const ids = taxonomy.chromosomes.flatMap(c => c.regions.flatMap(r => r.bands))
  const index: Record<string, number> = {}
  ids.forEach((id, i) => { index[id] = i })

  // Questions the navigation file does not place (the pilot slots) attach to the band named in their slot.
  const extra: Record<string, string[]> = {}
  for (const slot of order) {
    if (has(taxonomy.home, slot)) continue
    const band = slot.split('/')[0]
    if (has(index, band)) (extra[band] ||= []).push(slot)
  }

  const chars = ids.map(id => {
    const t = taxonomy.bands[id], k = key.bands[id], pk = fallback && has(positions, id) ? positions[id] : null
    if (pk) return {
      id, t: t.name, lo: pk.type === 'ordered' ? pk.pos[0] : '', hi: pk.type === 'ordered' ? pk.pos[pk.pos.length - 1] : '',
      form: t.form, kind: t.kind, rel: t.related ?? [], scaled: pk.type === 'ordered', review: true,
      pos: { type: pk.type, labels: pk.pos },
    }
    return {
      id, t: t.name, lo: k?.lo ?? '', hi: k?.hi ?? '', form: t.form, kind: t.kind, rel: t.related ?? [],
      scaled: !!k && k.subs.some(s => s.sign !== 0 && s.items.some(it => fallback || cleared(it))),
      // true when none of the questions that set this band's colour has a placement cleared by the audit
      review: !!k && !k.subs.some(s => s.sign !== 0 && s.items.some(it => !it.rv)),
    }
  })

  const w: BandValue[] = [], ev: Record<number, Evidence[]> = {}, ps: Record<number, number[]> = {}
  ids.forEach((id, i) => {
    const k = key.bands[id]
    type Keyed = Record<string, { pos: number | null; ap: 0 | 1; sign: number }>
    const read = (include: (item: KeyItem) => boolean) => {
      const keyed: Keyed = {}, P: number[] = [], A: number[] = [], states = new Set<string>()
      for (const sub of k?.subs ?? []) {
        const sp: number[] = [], sa: number[] = []
        for (const item of sub.items) {
          if (!include(item) || !has(answers, item.slot)) continue
          const [pos, st] = position(item.k, answers[item.slot])
          if (sub.sign !== 0) states.add(st)
          keyed[item.slot] = { pos: pos === null ? null : pos * (sub.sign || 1), ap: item.ap ? 1 : 0, sign: sub.sign }
          if (pos !== null) (item.ap ? sa : sp).push(pos)
        }
        const mp = mean(sp), ma = mean(sa)
        if (sub.sign !== 0 && mp !== null) P.push(sub.sign * mp)
        if (sub.sign !== 0 && ma !== null) A.push(sub.sign * ma)
      }
      return { keyed, P, A, states }
    }
    // Cleared placements decide. One still under review is read only when no cleared question gave a position (never for comparisons).
    let r = read(cleared)
    if (fallback && !r.P.length && !r.A.length) r = read(() => true)
    const { keyed, P, A, states } = r
    let p = mean(P), a = mean(A), v = p !== null ? p : a
    // comparisons (audited mode) use cleared placements only, so the position legend is left out there
    const pk = fallback && has(positions, id) ? positions[id] : null
    const hp = pk ? heldPositions(pk, answers) : null
    if (pk && hp) {
      // the legend decides: an ordered characteristic sits at its position's stop on the gradient, any other takes its position's own colour
      p = a = null
      v = pk.type === 'ordered' && hp.held.length ? Math.round(-100 + (200 * hp.held[0]) / (pk.pos.length - 1)) : null
      p = v
      ps[i] = hp.held
      for (const s of Object.keys(keyed)) delete keyed[s]
      for (const s of hp.used) keyed[s] = { pos: null, ap: 0, sign: 1 }
    }
    const slots = [...taxonomy.bands[id].slots, ...(extra[id] ?? [])].filter(s => has(questions, s))
    const rows: Evidence[] = slots.map(slot => {
      const val = has(answers, slot) ? answers[slot] : undefined
      const info = slotMap[slot], kk = keyed[slot]
      const aspect = info && info.aspectCandidate && !info.aspectReview ? info.aspectCandidate : null
      return [slot, val === undefined ? '' : label(slot, val), status(slot, val), aspect,
        kk && kk.sign !== 0 ? 1 : 0, kk ? kk.pos : null, kk ? kk.ap : 0]
    })
    const answered = rows.some(r => r[2] !== 'not asked')
    const st = hp ? (v !== null ? 'value' : hp.state) : v !== null ? 'value' : !answered ? 'notasked' : !chars[i].scaled || states.size === 0 ? 'named'
      : states.has('nolean') ? 'nolean' : states.size === 1 && states.has('unsure') ? 'unsure' : 'offscale'
    w.push([v, p, a, st]); ev[i] = rows
  })

  const side = (slot: string) => {
    const band = taxonomy.home[slot]
    if (band === undefined || !has(index, band) || !has(questions, slot)) return null
    return { slot, band, bi: index[band], question: questions[slot].stem, answer: label(slot, answers[slot]) }
  }
  const reviews = reviewRules.flatMap(rule => {
    if (!hit(answers[rule.left], rule.leftCodes) || !hit(answers[rule.right], rule.rightCodes)) return []
    const left = side(rule.left), right = side(rule.right)
    return left && right ? [{ id: rule.left + '|' + rule.right, kind: rule.kind, note: rule.note, left, right }] : []
  })

  const me = '01'
  const D = {
    chars,
    // Private categorical rendering. Each station has its own legend. Never average these IDs.
    choices: chars.map((_,i) => ev[i].map(([slot,,state]) => {
      const q = questions[slot]
      const v = answers[slot]
      const codes = Array.isArray(v) ? v : [v]
      const options = q.ids.map((code,index) => ({
        id: slot+'#'+code, label:q.options[code], swatch:'choice-'+(index+1),
        selected: state==='answered' && codes.includes(code),
      }))
      return {slot,state,multi:q.multi,options}
    })),
    chr: taxonomy.chromosomes.map(c => ({
      id: c.id, name: c.name, regions: c.regions.map(r => ({ id: r.id, name: r.name, bands: r.bands.map(b => index[b]) })),
    })),
    people: [{ name: 'You', w, ev, ps }] as { name: string; w: BandValue[]; ev: Record<number, Evidence[]>; ps?: Record<number, number[]> }[],
    rv: { [me]: reviews },
    prof: Object.fromEntries(Object.entries(taxonomy.profiles).map(([id, p]) => [id, p.regions])),
    kind: key.kinds,
  }
  const C = {
    names: catalog.names, rules: catalog.rules, grouping: catalog.grouping,
    people: { [me]: scores }, answers: { [me]: answers }, questions,
  }
  return { D, C }
}
