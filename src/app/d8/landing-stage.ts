// The landing page's one drawing: bands that start as a ring, roll off while the ordinary tests are shown, roll back in and
// knock them off the page, unroll into a strip, fold into chromosomes, then make room for a second genome.
// Every state is a pure function of the scroll position.
import { AMBER, grad, INK, NAMED, ORANGE, RED, VIOLET, type Example, type Genome } from './landing-data'

export type Box = { x: number; y: number; w: number; h: number }
/** width: the drawing area. roll: the returning ring's radius, its first and last centre, and the height of its centre. */
export type Slots = { ring: Box; strip: Box; kar: Box; same: Box; cmp: Box; width: number; roll: { r: number; x0: number; x1: number; y: number } }
/** out: the hero ring rolls off to the right. roll: it comes back, smaller, from the right. unroll: ring to strip.
 * fold: strip to chromosomes. split: second genome slides in.
 * dim: everything but the shared tradition's defining bands steps back. lift: move from the shared-label scene to the differences. count: how far the comparison has read. */
export type Pose = { out: number; roll: number; unroll: number; fold: number; split: number; dim: number; lift: number; count: number }
type Pt = [number, number]

const GAP = 3
const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const span = (x: number, a: number, b: number) => clamp((x - a) / (b - a))
const ease = (x: number) => x * x * (3 - 2 * x)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mixPt = (a: Pt, b: Pt, t: number): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
/** How far the returning ring has come, slowing a little as it arrives, and the moment its leading edge gets to x. */
const SLOW = 1.5
const rolled = (t: number) => 1 - Math.pow(1 - clamp(t), SLOW)
export function contact(slots: Slots, x: number): number {
  const { r, x0, x1 } = slots.roll
  return 1 - Math.pow(1 - clamp((x0 - r - x) / (x0 - x1)), 1 / SLOW)
}

/** The largest radius a corner can take before its curve would start beyond the ends of its own sides. Mid-fold, bars are
 *  slivers with near-flat corners, and an unchecked arcTo throws a spike across the page. */
function round(p: Pt[], i: number, r: number): number {
  if (r <= .3) return 0
  const a = p[i], end = p[3 - i], side = p[i ^ 1]
  const x1 = end[0] - a[0], y1 = end[1] - a[1], x2 = side[0] - a[0], y2 = side[1] - a[1], l1 = Math.hypot(x1, y1), l2 = Math.hypot(x2, y2)
  if (l1 < .5 || l2 < .5) return 0
  const half = Math.acos(Math.max(-1, Math.min(1, (x1 * x2 + y1 * y2) / (l1 * l2)))) / 2
  return Math.min(r, Math.min(l1 / 2, l2) * Math.tan(half))
}
/** Traces a four-cornered shape, rounding the corners it is told to. */
function trace(g: CanvasRenderingContext2D, p: Pt[], r: number[]) {
  const m = mixPt(p[0], p[1], .5)
  g.moveTo(m[0], m[1])
  for (let i = 1; i <= 4; i++) {
    const a = p[i % 4], b = p[(i + 1) % 4]
    const q = round(p, i % 4, r[i % 4])
    if (q > .3) g.arcTo(a[0], a[1], b[0], b[1], q); else g.lineTo(a[0], a[1])
  }
  g.closePath()
}
const blend = (a: Box, b: Box, t: number): Box => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t) })
const near = (h: number, half: number) => Math.max(0, Math.min(h, half) - .2)

/** group: the first band of a region or chromosome being pointed at, and the one after its last. */
export type Marks = { hover: number; group: [number, number] | null; scan: number; grow: number }
/** How wide one genome's bar is: the whole bar at first, then its share of it. */
const half = (thick: number, slit: number, split: number) => mix(thick, (thick - slit) / 2, split)

export type Group = { c: number; name: string; from: number; to: number; whole: boolean; x: number; y: number; wide: number }
/** One band: its colour, or an open cell when it is blank. A dot means the answer sat outside the scale. */
function paint(g: CanvasRenderingContext2D, p: Pt[], r: number[], fill: string[] | null, state: number, u: number) {
  if (fill && fill.length > 1) {
    fill.forEach((f, i) => {
      const a = i / fill.length, b = (i + 1) / fill.length
      g.fillStyle = f; g.beginPath()
      trace(g, [mixPt(p[0], p[1], a), mixPt(p[0], p[1], b), mixPt(p[3], p[2], b), mixPt(p[3], p[2], a)],
        [i ? 0 : r[0], i === fill.length - 1 ? r[1] : 0, i === fill.length - 1 ? r[2] : 0, i ? 0 : r[3]])
      g.fill()
    })
    return
  }
  g.beginPath(); trace(g, p, r)
  g.fillStyle = fill ? fill[0] : u > .5 ? '#fff' : '#bcb7cf'
  g.fill()
  if (!fill && u > .5) {
    g.strokeStyle = '#d5d1e2'; g.lineWidth = .75; g.stroke()
    if (state === 2 || state === 3) {
      const x = (p[0][0] + p[2][0]) / 2, y = (p[0][1] + p[2][1]) / 2
      g.fillStyle = '#8f8aa6'; g.beginPath(); g.arc(x, y, 1.4, 0, 7); g.fill()
    }
  }
}

/** The drawing of one genome pair. */
export function stageOf({ CHR, DATA, GAPS, INDEX, N, SIZE, START, TRAIT }: Genome) {
  const C = DATA.chr.length, UNITS = N + C * GAP
  const [A, B] = DATA.people
  /** Start of a band on the ring, in band widths, with a gap between chromosomes. */
  const at = (n: number) => n + CHR[n] * GAP + GAP / 2

  function height(n: number): [number, number] {
    const v = A.v[n]
    if (v === null) return A.k[n] ? [-.2, .2] : [-.035, .035]
    return v === 0 ? [-.05, .05] : [0, v / 100]
  }
  const colours = (p: Example, n: number): string[] | null => {
    const v = p.v[n]
    if (v !== null) return [grad(v)]
    return p.k[n] ? p.k[n].slice(0, 4).map(k => NAMED[k % NAMED.length]) : null
  }
  const FILL_A = Array.from({ length: N }, (_, n) => colours(A, n)), FILL_B = Array.from({ length: N }, (_, n) => colours(B, n))

  /** The ring and its unrolling: a line of bars whose curvature goes from a full circle to nothing. */
  function curve(slots: Slots, { out, roll, unroll }: Pose) {
    const { ring, strip } = slots, e = ease(unroll), back = roll > 0 || unroll > 0
    const R = back ? slots.roll.r : Math.min(ring.w, ring.h) / 2, mid = R * .715
    // it turns by exactly as much as it travels, and comes back with its cut at the bottom, ready to open
    const away = out * out * (slots.width + R * 1.15 - ring.x - ring.w / 2), x = back ? mix(slots.roll.x0, slots.roll.x1, rolled(roll)) : ring.x + ring.w / 2 + away
    const cy = back ? slots.roll.y : ring.y + ring.h / 2, turn = back ? (x - slots.roll.x1) / R : Math.PI + away / R
    const theta = 2 * Math.PI * (1 - e), amp = mix(R * .175, strip.h * .3, e)
    // while it opens, the arc may not grow wider than the drawing area
    const reach = mix(R, strip.w / 2, e), arcMax = theta < .002 ? strip.w : theta * (reach / Math.sin(Math.min(theta, Math.PI) / 2) - amp * 1.45)
    const len = Math.min(mix(2 * Math.PI * mid, strip.w, e), arcMax)
    const cx = mix(x, strip.x + strip.w / 2, e), top = mix(cy - mid, strip.y + strip.h * .56, e)
    const s = Math.sin(turn), c = Math.cos(turn)
    const P = (q: number, h: number): Pt => {
      const u = q / UNITS - .5, d = h * amp
      let x: number, y: number
      if (theta < .002) { x = cx + u * len; y = top - d }
      else { const r = len / theta; x = cx + (r + d) * Math.sin(theta * u); y = top + r - (r + d) * Math.cos(theta * u) }
      if (turn) { const dx = x - cx, dy = y - cy; x = cx + dx * c - dy * s; y = cy + dx * s + dy * c }
      return [x, y]
    }
    return { P, R }
  }

  /** Narrow screens have no room for every pair, so a comparison there keeps the chromosomes the shared label is defined on. Where
   *  those are fewer than four, the ones on which the two differ most fill the space. */
  const FEW = Array.from(new Set(DATA.shared.traits.map(t => CHR[t[0]])))
  const apart = DATA.chr.map((_, c) => DATA.diff.filter((d, n) => d > 0 && CHR[n] === c).length)
  for (const c of apart.map((_, c) => c).sort((a, b) => apart[b] - apart[a] || a - b)) if (FEW.length < 4 && !FEW.includes(c)) FEW.push(c)
  FEW.sort((a, b) => a - b)
  const kept = (c: number) => FEW.includes(c)

  /** Where each chromosome and band settles. Columns on wide screens, rows on narrow ones, where the few that stay spread out. */
  function layout(box: Box, columns: boolean, wide: number) {
    const gap = columns ? 3 : 2, head = columns ? mix(26, 44, wide) : 0, lead = columns ? 0 : 20
    const most = Math.max(...SIZE), pitch = (columns ? box.w : box.h) / C
    const unit = ((columns ? box.h - head : box.w - lead) - 3 * gap) / most
    // side by side, the two genomes need room for the slit between them and the marks on either side
    const roomy = box.h / FEW.length
    const thick = columns ? mix(Math.min(34, Math.max(pitch * .38, Math.min(22, pitch - 20))), Math.min(44, pitch - 24), wide) : mix(Math.min(16, pitch * .38), Math.max(14, Math.min(44, roomy - 31)), wide)
    const first = columns ? box.x + (pitch - thick) / 2 : box.y + (pitch - thick) * .7
    const band = (n: number): Box => {
      const c = CHR[n], a = INDEX[n] * unit + GAPS[n] * gap, k = FEW.indexOf(c), row = first + c * pitch
      return columns ? { x: first + c * pitch, y: box.y + head + a, w: thick, h: unit } : { x: box.x + lead + a, y: k < 0 ? row : mix(row, box.y + k * roomy + 22, wide), w: unit, h: thick }
    }
    const whole = (c: number): Box => {
      const p = band(START[c]), q = band(START[c] + SIZE[c] - 1)
      return { x: p.x, y: p.y, w: q.x + q.w - p.x, h: q.y + q.h - p.y }
    }
    const slit = (columns ? Math.min(6, thick * .16) : Math.min(5, thick * .14)) * wide
    return { band, whole, unit, thick, slit }
  }

  function draw(g: CanvasRenderingContext2D, slots: Slots, pose: Pose, m: Marks, columns: boolean) {
    const { out, roll, unroll, fold, split, dim, lift, count } = pose
    // the ring is off the page while the ordinary tests are on it
    if (out === 1 && !roll && !unroll) return
    const home = !out && !roll && !unroll
    const { P, R } = curve(slots, pose)
    const se = ease(span(split, 0, .45)), back = ease(dim), box = blend(blend(slots.kar, slots.same, se), slots.cmp, ease(lift))
    const L = layout(box, columns, se)
    // the second genome comes in from the right edge, chromosome by chromosome
    const dock = (c: number) => { const t = 1 - span(split, .1 + c / C * .42, .58 + c / C * .42); return t * t * t * (slots.width - box.x) }
    const held = (n: number) => !m.group || (n >= m.group[0] && n < m.group[1])
    // on narrow screens the chromosomes that do not stay step out as the second genome comes in
    const here = (c: number) => columns || kept(c) ? 1 : 1 - span(se, 0, .4)
    const stage = (c: number) => ease(span(fold * 1.5, c / C * .5, c / C * .5 + 1))
    const line = (q0: number, q1: number, h: number) => {
      g.beginPath()
      for (let i = 0; i <= 16; i++) { const p = P(mix(q0, q1, i / 16), h); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]) }
      g.stroke()
    }
    const small = R < 210, live = m.hover >= 0 ? m.hover : m.scan, font = 'Arial,Helvetica,sans-serif'
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'round'

    // the ring's furniture: middle line, chromosome arcs and their numbers
    const open = 1 - span(fold, 0, .25)
    if (open > 0) {
      for (let c = 0; c < C; c++) {
        const q0 = at(START[c]), q1 = q0 + SIZE[c], on = m.group ? m.group[0] === START[c] && !home : live >= 0 && CHR[live] === c && home
        const shown = clamp(m.grow * 1.6 - c / C * .6)
        g.globalAlpha = open * shown
        g.lineWidth = 1; g.strokeStyle = '#c4bfd6'; line(q0 - 1, q1 + 1, 0)
        g.lineWidth = on ? 5 : small ? 2 : 2.75; g.strokeStyle = on ? VIOLET : INK; line(q0, q1, 1.17)
        const t = P((q0 + q1) / 2, small ? 1.44 : 1.36)
        g.fillStyle = on ? VIOLET : INK; g.font = (on ? '700 ' : '400 ') + (small ? 10.5 : 13) + 'px ' + font
        if (R > 90) g.fillText(String(c + 1), t[0], t[1])
      }
      g.globalAlpha = 1
    }

    // the bands
    for (let n = 0; n < N; n++) {
      const c = CHR[n], u = stage(c), grow = ease(clamp(m.grow * 2.2 - n / N * 1.2)), q = at(n)
      if (!grow || !here(c)) continue
      const [h0, h1] = height(n), first = INDEX[n] === 0, last = INDEX[n] === SIZE[c] - 1
      let p: Pt[] = [P(q + .13, h0 * grow), P(q + .87, h0 * grow), P(q + .87, h1 * grow), P(q + .13, h1 * grow)]
      let r = [0, 0, 0, 0], edge: Pt[] | null = null
      const f = FILL_A[n]
      if (u > 0) {
        const b = L.band(n), hair = Math.min(1, L.unit * .09)
        const cut = columns ? mix(b.x + b.w, b.x + (b.w - L.slit) / 2, se) : mix(b.y + b.h, b.y + (b.h - L.slit) / 2, se)
        const k: Pt[] = columns
          ? [[b.x, b.y], [b.x, b.y + b.h - hair], [cut, b.y + b.h - hair], [cut, b.y]]
          : [[b.x, cut], [b.x + b.w - hair, cut], [b.x + b.w - hair, b.y], [b.x, b.y]]
        p = p.map((x, i) => mixPt(x, k[i], u))
        const rad = near(half(L.thick, L.slit, se) / 2, columns ? b.h : b.w) * u
        r = [first ? rad : 0, last ? rad : 0, last ? rad : 0, first ? rad : 0]
        if (split > 0 && (columns || kept(c))) {
          const d = dock(c), h = (columns ? b.w - L.slit : b.h - L.slit) / 2
          edge = columns
            ? [[b.x + b.w + d, b.y], [b.x + b.w + d, b.y + b.h - hair], [b.x + b.w - h + d, b.y + b.h - hair], [b.x + b.w - h + d, b.y]]
            : [[b.x + d, b.y + b.h], [b.x + b.w - hair + d, b.y + b.h], [b.x + b.w - hair + d, b.y + b.h - h], [b.x + d, b.y + b.h - h]]
        }
      }
      // pointing at a group brings it back to full strength even where the rest has stepped back
      g.globalAlpha = here(c) * (m.group ? (held(n) ? 1 : mix(.2, .1, back)) : TRAIT[n] ? 1 : 1 - back * .84)
      paint(g, p, r, f, A.s[n], u)
      if (edge) { const rad = near(half(L.thick, L.slit, 1) / 2, L.unit); paint(g, edge, [first ? rad : 0, last ? rad : 0, last ? rad : 0, first ? rad : 0], FILL_B[n], B.s[n], 1) }
      g.globalAlpha = 1
    }

    // chromosome outlines, numbers and region brackets, once the bands arrive
    for (let c = 0; c < C; c++) {
      const a = span(stage(c), .8, 1) * here(c)
      if (!a) continue
      const w = L.whole(c), h = half(L.thick, L.slit, se), rad = near(h / 2, L.unit) + .7
      const quiet = a * (!m.group ? 1 - back * .6 : m.group[0] >= START[c] + SIZE[c] || m.group[1] <= START[c] ? .35 : 1)
      g.globalAlpha = quiet; g.lineWidth = 1; g.strokeStyle = 'rgba(23,23,28,.62)'
      const shell = (x: number, y: number) => { g.beginPath(); g.roundRect(x - .8, y - .8, (columns ? h : w.w - .6) + 1.6, (columns ? w.h - .6 : h) + 1.6, rad); g.stroke() }
      shell(w.x, w.y)
      if (split > 0 && (columns || kept(c))) { const d = dock(c); if (columns) shell(w.x + w.w - h + d, w.y); else shell(w.x + d, w.y + w.h - h) }
      const on = m.hover >= 0 ? CHR[m.hover] === c : !!m.group && m.group[0] >= START[c] && m.group[1] <= START[c] + SIZE[c]
      // whose is whose: A is always ink and on the left, B is always violet and on the right
      if (columns && se > .9 && h > 8) {
        g.globalAlpha = a; g.font = '700 12px ' + font
        g.fillStyle = INK; g.fillText('A', w.x + h / 2, w.y - 12); g.fillStyle = VIOLET; g.fillText('B', w.x + w.w - h / 2 + dock(c), w.y - 12)
        g.globalAlpha = quiet
      }
      g.fillStyle = on ? VIOLET : INK; g.font = (columns ? '600 13px ' : '600 11px ') + font
      if (columns) g.fillText(String(c + 1), w.x + w.w / 2, w.y - mix(16, 31, se))
      else {
        g.textAlign = 'right'; g.globalAlpha = quiet * (1 - se); g.fillText(String(c + 1), w.x - 7, w.y + w.h / 2 + .5)
        if (se > .5 && kept(c)) {
          // with room to spare, each pair says its subject and whose half is whose
          g.globalAlpha = quiet * (se * 2 - 1); g.font = '700 11px ' + font
          g.fillStyle = INK; g.fillText('A', w.x - 7, w.y + h / 2 + .5); g.fillStyle = VIOLET; g.fillText('B', w.x - 7 + dock(c), w.y + w.h - h / 2 + .5)
          g.textAlign = 'left'; g.font = '600 12.5px ' + font; g.fillStyle = on ? VIOLET : INK; g.globalAlpha = a * (se * 2 - 1)
          g.fillText(c + 1 + '. ' + DATA.chr[c].n, w.x, w.y - 12.5)
        }
        g.textAlign = 'center'; g.globalAlpha = quiet
      }
      // brackets step aside for the difference marks
      const off = mix(columns ? 6 : 3.5, columns ? 10 : 5.5, se); 
      if (columns || se < .5) {
        if (!columns) g.globalAlpha = quiet * (1 - se * 2)
        let n = START[c]
        for (const [, size] of DATA.chr[c].r) {
          const p = L.band(n), q = L.band(n + size - 1), lit = m.hover >= 0 ? m.hover >= n && m.hover < n + size : !!m.group && m.group[0] <= n && m.group[1] >= n + size
          n += size; g.strokeStyle = lit ? VIOLET : '#aaa4c2'; g.lineWidth = lit ? 2.5 : 1
          g.beginPath()
          if (columns) { g.moveTo(p.x - off + 3, p.y + .5); g.lineTo(p.x - off, p.y + .5); g.lineTo(p.x - off, q.y + q.h - 1.5); g.lineTo(p.x - off + 3, q.y + q.h - 1.5) }
          else { g.moveTo(p.x + .5, p.y - off + 2); g.lineTo(p.x + .5, p.y - off); g.lineTo(q.x + q.w - 1.5, p.y - off); g.lineTo(q.x + q.w - 1.5, p.y - off + 2) }
          g.stroke()
        }
      }
      g.globalAlpha = 1
    }

    // the shared tradition: each defining band is outlined, with a black block on the side of each example that supports it
    if (back > 0) for (const [n, a, b] of DATA.shared.traits) {
      const q = L.band(n), t = columns ? 7 : 3, d = columns ? 3.5 : 2, o = columns ? 1.5 : 1
      g.globalAlpha = back * (held(n) ? 1 : .2); g.strokeStyle = INK; g.lineWidth = columns ? 2 : 1.5
      g.strokeRect(q.x - (columns ? o : .5), q.y - (columns ? .5 : o), q.w + (columns ? 2 * o : .3), q.h + (columns ? .3 : 2 * o))
      ;[a, b].forEach((v, side) => {
        if (!v) return
        g.fillStyle = v > 0 ? INK : ORANGE
        if (columns) g.fillRect(side ? q.x + q.w + d : q.x - d - t, q.y + .5, t, q.h - 1.7)
        else g.fillRect(q.x + .5, side ? q.y + q.h + d : q.y - d - t, q.w - 1.5, t)
      })
      g.globalAlpha = 1
    }

    // a bar on both sides of every band where the two genomes differ
    if (count > 0) for (let n = 0; n < Math.round(count * N); n++) {
      if (DATA.diff[n] < 1 || (!columns && !kept(CHR[n]))) continue
      const b = L.band(n), t = 3, d = columns ? 3 : 2
      g.fillStyle = DATA.diff[n] === 2 ? RED : AMBER; g.globalAlpha = held(n) ? 1 : .15
      if (columns) { g.fillRect(b.x - d - t, b.y + 1, t, b.h - 3); g.fillRect(b.x + b.w + d, b.y + 1, t, b.h - 3) }
      else { g.fillRect(b.x + 1, b.y - d - t, b.w - 2.5, t); g.fillRect(b.x + 1, b.y + b.h + d, b.w - 2.5, t) }
      g.globalAlpha = 1
    }

    // the band being read
    if (live >= 0) {
      if (home) {
        const q = at(live) + .5
        g.strokeStyle = VIOLET; g.lineWidth = 1.25; g.globalAlpha = m.grow
        const a = P(q, -1.12), [h0, h1] = height(live), v = Math.min(h0, h1), w = Math.max(h0, h1)
        g.beginPath(); g.moveTo(a[0], a[1]); let p = P(q, v - .07); g.lineTo(p[0], p[1]); g.stroke()
        if (w < .98) { p = P(q, w + .07); const o = P(q, 1.12); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(o[0], o[1]); g.stroke() }
        g.fillStyle = VIOLET; g.beginPath(); g.arc(a[0], a[1], small ? 2.5 : 3.5, 0, 7); g.fill(); g.globalAlpha = 1
      } else if (fold > .99 && m.hover >= 0) {
        const b = L.band(m.hover); g.strokeStyle = INK; g.lineWidth = 2.5
        g.strokeRect(b.x - 2, b.y - 2, b.w + 4 - (columns ? 0 : 1), b.h + 4 - (columns ? 1 : 0))
      } else if (unroll > .98 && fold < .02 && m.hover >= 0) {
        const q = at(m.hover) + .5, a = P(q, -1.05), b = P(q, 1.1); g.strokeStyle = VIOLET; g.lineWidth = 1.5
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke()
      }
    }
  }

  /** The band under the pointer, or -1. Only the settled states can be read. */
  function hit(x: number, y: number, slots: Slots, pose: Pose, columns: boolean): number {
    if (!pose.roll && !pose.unroll) {
      if (pose.out > .02) return -1
      const { ring } = slots, R = Math.min(ring.w, ring.h) / 2, dx = x - ring.x - ring.w / 2, dy = y - ring.y - ring.h / 2, d = Math.hypot(dx, dy)
      if (d < R * .48 || d > R * 1.02) return -1
      const q = ((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * UNITS
      return closest(q)
    }
    if (pose.unroll > .98 && pose.fold < .02) {
      const { strip: s } = slots
      // the numbers above the strip belong to the chromosomes
      if (y < s.y + s.h * (.56 - .3 * 1.06) || y > s.y + s.h || x < s.x || x > s.x + s.w) return -1
      return closest((x - s.x) / s.w * UNITS)
    }
    if (pose.fold > .99 && (pose.split < .01 || pose.split > .99) && (pose.lift < .01 || pose.lift > .99)) {
      const L = layout(pose.lift > .5 ? slots.cmp : pose.split > .5 ? slots.same : slots.kar, columns, pose.split > .5 ? 1 : 0), few = !columns && pose.split > .5, pad = columns ? 0 : few ? 6 : (slots.kar.h / C - L.thick) / 2
      for (let n = 0; n < N; n++) {
        if (few && !kept(CHR[n])) continue
        const b = L.band(n)
        if (columns ? y >= b.y && y < b.y + b.h && x >= b.x - pad && x <= b.x + b.w + 10 : x >= b.x && x < b.x + b.w && y >= b.y - pad && y <= b.y + b.h + pad) return n
      }
    }
    return -1
  }
  /** A region or a whole chromosome under the pointer: its brackets and its number. Read when no band is. x is its middle, wide its breadth. */
  function hitGroup(x: number, y: number, slots: Slots, pose: Pose, columns: boolean): Group | null {
    const all = (c: number, gx: number, gy: number, wide = 0): Group => ({ c, name: DATA.chr[c].n, from: START[c], to: START[c] + SIZE[c], whole: true, x: gx, y: gy, wide })
    if (pose.unroll > .98 && pose.fold < .02) {
      const { strip: s } = slots
      if (y < s.y || y > s.y + s.h * .245 || x < s.x || x > s.x + s.w) return null
      const c = CHR[closest((x - s.x) / s.w * UNITS)]
      return all(c, s.x + (at(START[c]) + SIZE[c] / 2) / UNITS * s.w, s.y + s.h * .2)
    }
    if (!(pose.fold > .99 && (pose.split < .01 || pose.split > .99) && (pose.lift < .01 || pose.lift > .99))) return null
    const L = layout(pose.lift > .5 ? slots.cmp : pose.split > .5 ? slots.same : slots.kar, columns, pose.split > .5 ? 1 : 0)
    for (let c = 0; c < C; c++) {
      const w = L.whole(c), few = !columns && pose.split > .5
      if (few && !kept(c)) continue
      if (few ? y < w.y - 4 && y > w.y - 26 : columns ? y < w.y - 1 && y > w.y - 44 && Math.abs(x - w.x - w.w / 2) < w.w / 2 + 10 : x < w.x - 1 && x > w.x - 30 && y > w.y - 4 && y < w.y + w.h + 4) return all(c, w.x + w.w / 2, w.y, w.w)
      // everything left of the bar, up to its neighbour, reads as the bracket, so a one-pixel line is not the target
      if (!columns || x >= w.x || x < w.x - 22) continue
      let n = START[c]
      for (const [name, size] of DATA.chr[c].r) {
        const p = L.band(n), q = L.band(n + size - 1)
        if (y >= p.y - 1.5 && y < q.y + q.h + 1.5) return { c, name, from: n, to: n + size, whole: false, x: w.x + w.w / 2, y: p.y, wide: w.w }
        n += size
      }
    }
    return null
  }
  function closest(q: number): number {
    let best = 0, gap = 1e9
    for (let n = 0; n < N; n++) { const d = Math.abs(at(n) + .5 - q); if (d < gap) { gap = d; best = n } }
    return best
  }
  /** Differences among the bands counted so far. */
  function tally(count: number) {
    let different = 0
    for (let n = 0; n < Math.round(count * N); n++) if (DATA.diff[n] > 0) different++
    return different
  }
  /** Ring coordinates for the closing drawing, in a 1000 by 1000 box. */
  function tick(n: number, h0: number, h1: number, mid = 392, amp = 72): [number, number, number, number] {
    const a = (at(n) + .5) / UNITS * 2 * Math.PI, s = Math.sin(a), c = -Math.cos(a), p = mid + h0 * amp, q = mid + h1 * amp
    return [500 + p * s, 500 + p * c, 500 + q * s, 500 + q * c]
  }
  function arc(c: number, r: number): string {
    const a = at(START[c]) / UNITS * 2 * Math.PI, b = (at(START[c]) + SIZE[c]) / UNITS * 2 * Math.PI, f = (x: number) => (500 + r * Math.sin(x)).toFixed(2) + ' ' + (500 - r * Math.cos(x)).toFixed(2)
    return 'M' + f(a) + ' A' + r + ' ' + r + ' 0 0 1 ' + f(b)
  }
  return { FEW, draw, hit, hitGroup, tally, tick, arc }
}
export type Stage = ReturnType<typeof stageOf>
