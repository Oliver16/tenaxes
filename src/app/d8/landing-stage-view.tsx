'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from 'react'
import Link from 'next/link'
import { BANDS, SUBJECTS } from '@/lib/d8/bands'
import { useExamples, type Drawn } from './landing-context'
import { GRAD_CSS, NAMED } from './landing-data'
import { contact, span, type Box, type Group, type Pose, type Slots } from './landing-stage'
import { CAPTIONS, Formats } from './landing-formats'

/** The hero reads one clear answer from each chromosome in turn. */
const stopsOf = ({ DATA, SIZE, START }: Drawn) => DATA.chr.map((_, c) => {
  const [A] = DATA.people
  const all = Array.from({ length: SIZE[c] }, (_, k) => START[c] + k).filter(n => A.v[n] !== null && Math.abs(A.v[n] as number) === 100 && A.r[n].length < 26 && !/^(dis)?agrees?$/i.test(A.r[n]) && !/^(Oppose|Support|Reject|Affirm)$/.test(A.r[n]))
  const any = Array.from({ length: SIZE[c] }, (_, k) => START[c] + k).filter(n => A.v[n] !== null && Math.abs(A.v[n] as number) === 100)
  const pool = all.length ? all : any
  return pool[Math.floor(pool.length / 2)] ?? START[c]
})
const ZERO: Pose = { out: 0, roll: 0, unroll: 0, fold: 0, split: 0, dim: 0, lift: 0, count: 0 }, STRIP: Pose = { ...ZERO, out: 1, roll: 1, unroll: 1 }
const POSES: Pose[] = [
  ZERO, { ...ZERO, out: 1 }, STRIP, { ...STRIP, fold: 1 }, { ...STRIP, fold: 1, split: 1, dim: 1 }, { ...STRIP, fold: 1, split: 1, lift: 1, count: 1 },
]
/** Where along the story the ring rolls back in through the ordinary tests. */
const ROLL = [1.08, 1.6]
/** Position along the story: 0 to 5, a whole number wherever a scene is at rest. Everything below is settled at whole numbers. */
const poseAt = (p: number): Pose => ({
  out: span(p, .04, .8), roll: span(p, ROLL[0], ROLL[1]), unroll: span(p, ROLL[1], 1.97), fold: span(p, 2.1, 2.92), split: span(p, 3.06, 3.72),
  dim: span(p, 3.74, 3.97) * (1 - span(p, 4.1, 4.5)), lift: span(p, 4.1, 4.5), count: span(p, 4.2, 4.97),
})
const FADES = [[-2, -1, .06, .32], [.6, .9, 1.98, 2], [1.72, 1.94, 2.04, 2.26], [2.76, 2.94, 3.02, 3.16], [3.3, 3.55, 4.02, 4.2], [4.3, 4.55, 9, 10]]
const LAST = POSES.length - 1
/** The two changes that tell a story by moving, the kick and the second genome arriving, get longer than the rest. */
const PACE = (p: number) => (p > 1 && p < 2 ? .00062 : p > 3 && p < 4 ? .0009 : .0018)
/** How each thing the ring hits flies: across, up and round, in fractions of the page and in turns. */
const KICKS = [[-.5, -1.15, -.55], [-.34, -1.5, .5], [-.5, -1.5, -.7], [-.75, -1.1, .9], [-.3, -1.25, -1.1], [-.62, -.85, .6]]

type Tip = { n: number; group: Group | null; x: number; y: number; scene: number; at: 'above' | 'below' | 'left' | 'right' } | null
const count = (g: Group, f: (n: number) => boolean) => { let k = 0; for (let n = g.from; n < g.to; n++) if (f(n)) k++; return k }

export default function LandingStage() {
  const examples = useExamples(), { CHR, DATA, REGION, stage: { draw, FEW, hit, hitGroup, tally } } = examples
  const [A, B] = DATA.people, SH = DATA.shared, STOPS = useMemo(() => stopsOf(examples), [examples])
  const FEW_DIFF = DATA.diff.filter((d, n) => d > 0 && FEW.includes(CHR[n])).length
  const ALL = (n: number) => (n === SH.core ? 'all ' : '') + n
  /** The chromosomes the shared label is defined on. A narrow screen may show others beside them. */
  const HOME = Array.from(new Set(SH.traits.map(t => CHR[t[0]])))
  const wrap = useRef<HTMLDivElement>(null), pin = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  const scenes = useRef<(HTMLDivElement | null)[]>([]), slotEls = useRef<(HTMLDivElement | null)[]>([])
  const tests = useRef<HTMLDivElement>(null), testText = useRef<(HTMLDivElement | null)[]>([])
  const nDiff = useRef<HTMLSpanElement>(null)
  const [flat, setFlat] = useState(false)
  const [stop, setStop] = useState(0)
  const [paused, setPaused] = useState(false)
  const [ringHover, setRingHover] = useState(-1)
  const [tip, setTip] = useState<Tip>(null)
  const st = useRef({ slots: null as Slots | null, p: 0, goal: 0, grow: 0, hover: -1, group: null as Group | null, kicks: [] as { el: HTMLElement; at: number }[], scan: STOPS[0], columns: true, flat: false, raf: 0, dirty: true, seen: true })

  // No pinned scroll when motion is reduced or the window is too short to hold a scene: every scene is drawn still, in order.
  useEffect(() => {
    // Height is read again only when the width changes: a phone's address bar sliding away must not switch layouts mid-scroll.
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    let w = innerWidth, low = innerHeight < 480
    const f = () => setFlat(mq.matches || low)
    const size = () => { if (innerWidth !== w || matchMedia('(hover: hover)').matches) { w = innerWidth; low = innerHeight < 480; f() } }
    f(); mq.addEventListener('change', f); addEventListener('resize', size)
    return () => { mq.removeEventListener('change', f); removeEventListener('resize', size) }
  }, [])

  const paint = useCallback(() => {
    const s = st.current, cv = canvas.current
    if (!cv || !s.slots) return
    const g = cv.getContext('2d')
    if (!g) return
    const k = cv.width / (cv.clientWidth || 1)
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, cv.clientWidth, cv.clientHeight)
    const m = { hover: s.hover, group: s.group ? [s.group.from, s.group.to] as [number, number] : null, scan: s.scan, grow: s.grow }
    if (s.flat) POSES.forEach(p => draw(g, s.slots as Slots, p, { ...m, hover: -1, group: null, grow: 1 }, s.columns))
    else draw(g, s.slots, poseAt(s.p), m, s.columns)
    // the ordinary tests stand still until the ring reaches them, then go
    const W = cv.clientWidth, H = cv.clientHeight
    s.kicks.forEach(({ el, at }, i) => {
      const t = s.flat ? 0 : Math.max(0, s.p - at) / .36, [x, y, r] = KICKS[i % KICKS.length]
      el.style.transform = t ? `translate(${(x * W * t).toFixed(1)}px,${((y * t + .55 * t * t) * H).toFixed(1)}px) rotate(${(r * t).toFixed(3)}turn)` : ''
      el.style.visibility = t > 1.6 ? 'hidden' : ''
    })
    const quiet = s.flat ? 1 : 1 - span(s.p, 1.04, 1.24)
    testText.current.forEach(el => { if (el) el.style.opacity = quiet.toFixed(3) })
    if (nDiff.current) nDiff.current.textContent = String(tally(s.flat ? 1 : poseAt(s.p).count))
  }, [draw, tally])

  const wake = useCallback(() => {
    const s = st.current
    s.dirty = true
    if (s.raf) return
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(50, now - last); last = now
      const gap = s.goal - s.p
      // follow the scroll, but let each change take about half a second even when the scroll itself is a flick
      const most = PACE(s.p + gap * .001) * dt * Math.max(1, gap * gap), move = gap * (1 - Math.exp(-dt / 80))
      s.p = Math.abs(gap) < .0008 ? s.goal : s.p + Math.max(-most, Math.min(most, move))
      if (s.grow < 1) s.grow = Math.min(1, s.grow + dt / 1500)
      scenes.current.forEach((el, i) => {
        if (!el) return
        const [a, b, c, d] = FADES[i], o = s.flat ? 1 : span(s.p, a, b) * (1 - span(s.p, c, d))
        el.style.opacity = o.toFixed(3); el.style.pointerEvents = o > .6 ? 'auto' : 'none'
      })
      paint()
      s.raf = s.p !== s.goal || s.grow < 1 ? requestAnimationFrame(step) : 0
    }
    s.raf = requestAnimationFrame(step)
  }, [paint])

  useEffect(() => {
    const s = st.current, w = wrap.current, el = pin.current, cv = canvas.current
    if (!w || !el || !cv) return
    s.flat = flat
    if (flat) s.grow = 1
    const mounted = () => pin.current === el && el.isConnected && [0,1,2,3,4].every(i => slotEls.current[i]?.isConnected)
    const measure = () => {
      if (!mounted()) return
      hold = parseFloat(css.getPropertyValue('--hold')) / 100 || 0; gap = parseFloat(css.getPropertyValue('--gap')) / 100 || 1
      const o = el.getBoundingClientRect()
      const box = (i: number): Box => { const r = (slotEls.current[i] as HTMLElement).getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height } }
      // the tests are measured where they stand, whatever the kick is doing to them
      const place = (e: HTMLElement): Box => { let x = 0, y = 0, n: HTMLElement | null = e; while (n && n !== el) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null } return { x, y, w: e.offsetWidth, h: e.offsetHeight } }
      const t = tests.current as HTMLElement, old = place(t), things = Array.from(t.querySelectorAll<HTMLElement>('[data-kick]')).map(e => ({ el: e, b: place(e) }))
      const r = Math.min(old.h / 2, o.width * .3, 210), left = Math.min(...things.map(k => k.b.x))
      s.slots = { ring: box(0), strip: box(1), kar: box(2), same: box(3), cmp: box(4), width: o.width, roll: { r, x0: o.width + r * 1.1, x1: left + r * 1.05, y: old.y + old.h - r } }
      s.kicks = things.map(({ el, b }) => ({ el, at: ROLL[0] + (ROLL[1] - ROLL[0]) * contact(s.slots as Slots, b.x + b.w * .94) }))
      s.columns = o.width >= 820
      // keep the backing store under the size phones refuse to draw
      const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(14e6 / (o.width * o.height)))
      const W = Math.round(o.width * k), H = Math.round(o.height * k)
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
      // resizing a canvas empties it, so redraw before the browser shows the frame
      paint()
    }
    // Each scene holds still for a stretch of scroll, then a shorter stretch carries it to the next. landing.css sets both lengths.
    const css = getComputedStyle(w), root = document.documentElement
    let hold = 0, gap = 1, raw = -1, rest: number | null = null, idle = 0
    let home = scrollY, far = 0, free: number | null = null, still = 0, seen = 0, from = 0, held = false, settle = 0
    const touch = matchMedia('(hover:none) and (pointer:coarse)')
    // Snapping belongs to the stage. The last snap area covers the rest of the page, so nothing pulls back there; past it, it is off.
    const snap = () => root.classList.toggle('d8l-snap', !s.flat && free === null && (w.parentElement as HTMLElement).getBoundingClientRect().bottom > innerHeight + 2)
    // Once the drawing has finished a change the scroll stopped partway through, the scroll catches up with it. The stage is
    // pinned, so nothing moves on screen; without this the next swipe would be spent covering a change already shown.
    const catchUp = () => {
      clearTimeout(settle)
      if (touch.matches && !s.flat) settle = window.setTimeout(() => {
        // a small movement that changed nothing is left alone, so several add up
        if (held || rest === null || Math.abs(raw - rest) <= .15) return
        const h = el.clientHeight || 1
        scrollTo({ top: scrollY + w.getBoundingClientRect().top + (rest * (hold + gap) + hold / 2) * h, behavior: 'instant' })
      }, 260)
    }
    const scroll = () => {
      catchUp()
      const o = w.getBoundingClientRect(), h = el.clientHeight || 1, x = Math.max(0, -o.top / h)
      const at = Math.floor(x / (hold + gap)), p = s.flat ? 0 : Math.min(LAST, at + span(x - at * (hold + gap), hold, hold + gap))
      snap()
      far = Math.max(far, Math.abs(scrollY - home))
      // back on once another scene is reached
      if (free !== null && p % 1 === 0 && p !== free) { free = null; snap() }
      if (p === raw) return
      const on = p > raw; raw = p
      // If the scroll stops partway through a change, the drawing (never the scroll) finishes it in the direction of travel and
      // picks up again without doubling back. A slight slip back, as when a swipe settles, does not undo the scene just shown.
      clearTimeout(idle)
      idle = window.setTimeout(() => {
        const back = raw < from
        if (back && from - raw < .18 && seen === Math.ceil(raw)) { rest = s.goal = seen; wake(); return }
        if (raw % 1) { rest = s.goal = back ? Math.floor(raw + .15) : Math.ceil(raw - .15); wake() }
        from = raw; seen = Math.round(s.goal)
      }, 120)
      if (rest !== null) { const g = on ? Math.max(rest, p) : Math.min(rest, p); if (g !== rest) rest = null; s.goal = g } else s.goal = p
      if (s.hover >= 0 || s.group) { s.hover = -1; s.group = null; setTip(null); setRingHover(-1) }
      wake()
    }
    // A drag too short to leave a scene is pulled back once. Snapping then lets go until another scene is reached, so small
    // movements add up and nobody is held in place. These only watch: the browser still does all the scrolling.
    const down = () => { held = true; clearTimeout(still); home = scrollY; far = 0 }
    const up = () => { held = false; catchUp(); clearTimeout(still); still = window.setTimeout(() => { if (far > 40 && Math.abs(scrollY - home) < 4 && raw < LAST) { free = Math.round(raw); snap() } }, 700) }
    measure(); scroll(); seen = Math.round(s.goal); from = raw
    if (s.goal > .5 && s.grow < 1) { s.grow = 1; s.p = s.goal }
    wake()
    const ro = new ResizeObserver(() => { if (mounted()) { measure(); scroll(); wake() } })
    ro.observe(el); slotEls.current.forEach(x => x && ro.observe(x))
    addEventListener('scroll', scroll, { passive: true })
    addEventListener('touchstart', down, { passive: true }); addEventListener('touchend', up, { passive: true }); addEventListener('touchcancel', up, { passive: true })
    return () => { root.classList.remove('d8l-snap'); clearTimeout(idle); clearTimeout(still); clearTimeout(settle); ro.disconnect(); removeEventListener('scroll', scroll); removeEventListener('touchstart', down); removeEventListener('touchend', up); removeEventListener('touchcancel', up); if (s.raf) cancelAnimationFrame(s.raf); s.raf = 0 }
  }, [flat, wake, paint])

  // The hero's reader moves on every few seconds until someone pauses it, points at the ring or scrolls away.
  useEffect(() => {
    if (flat || paused || ringHover >= 0) return
    const id = setInterval(() => { if (st.current.goal < .15 && !document.hidden) setStop(x => (x + 1) % STOPS.length) }, 3200)
    return () => clearInterval(id)
  }, [STOPS, flat, paused, ringHover])
  useEffect(() => { st.current.scan = STOPS[stop]; wake() }, [STOPS, stop, wake])

  const point = (e: RPointer) => {
    const s = st.current, el = pin.current
    if (!s.slots || !el) return
    const o = el.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top
    const slots = s.slots, boxes = [slots.ring, slots.ring, slots.strip, slots.kar, slots.same, slots.cmp]
    const now = poseAt(s.p), which = now.lift > .5 ? 5 : now.split > .5 ? 4 : now.fold > .5 ? 3 : now.unroll > .5 ? 2 : 0
    let n = -1, group: Group | null = null, scene = which
    for (const i of s.flat ? POSES.keys() : [which]) {
      const pose = s.flat ? POSES[i] : now
      n = hit(x, y, slots, pose, s.columns); if (n < 0) group = hitGroup(x, y, slots, pose, s.columns)
      if (n >= 0 || group) { scene = i; break }
    }
    if (n !== s.hover || group?.from !== s.group?.from || group?.to !== s.group?.to) { s.hover = n; s.group = group; wake() }
    setRingHover(scene === 0 ? n : -1)
    // a group's card stands beside its chromosome, so it never covers what it describes
    if (group && s.columns && scene > 2) {
      const left = group.x > o.width / 2, reach = group.wide / 2 + 20
      setTip({ n, group, x: group.x + (left ? -reach : reach), y: Math.min(group.y, o.height - 210), scene, at: left ? 'left' : 'right' })
      return
    }
    const on = group ?? { x, y }, half = Math.min(150, o.width / 2)
    setTip(group || (n >= 0 && scene > 0) ? { n, group, x: Math.min(Math.max(on.x, half), o.width - half), y: on.y, scene, at: on.y < boxes[scene].y + (group ? 200 : 130) ? 'below' : 'above' } : null)
  }
  const leave = () => { const s = st.current; if (s.hover >= 0 || s.group) { s.hover = -1; s.group = null; wake() } setTip(null); setRingHover(-1) }
  const top = () => { if (!st.current.flat) wrap.current?.scrollIntoView({ block: 'start' }) }

  const read = ringHover >= 0 ? ringHover : STOPS[stop]
  const scene = (i: number) => (el: HTMLDivElement | null) => { scenes.current[i] = el }
  const slot = (i: number) => (el: HTMLDivElement | null) => { slotEls.current[i] = el }
  return (
    <div ref={wrap} className={'stage' + (flat ? ' flat' : '')}>
      <div ref={pin} className="pin" onPointerMove={e => e.pointerType === 'mouse' && point(e)} onPointerLeave={e => e.pointerType === 'mouse' && leave()} onClick={e => { if (!(e.target as HTMLElement).closest('a,button')) point(e as unknown as RPointer) }}>
        <canvas ref={canvas} aria-hidden="true" />

        <div ref={scene(0)} className="scene hero">
          <div className="h-text">
            <h1>Your worldview has a fingerprint.</h1>
            <p>Polyaxis is an in-depth political test that reads {BANDS} separate beliefs and draws every one of them. The result is your belief genome.</p>
            <div className="acts">
              <Link className="cta" href="/d8/survey" onFocus={e => { if (st.current.goal > .1 && e.currentTarget.matches(':focus-visible')) top() }}>Start the survey</Link>
              <Link className="more" href="/methodology" onFocus={e => { if (st.current.goal > .1 && e.currentTarget.matches(':focus-visible')) top() }}>Read the methodology</Link>
            </div>
            <p className="len">Allow about 90 minutes. Progress saves automatically, so you can stop and come back.</p>
          </div>
          <div className="h-ring">
            <div ref={slot(0)} className="slot">
              <div className="core" aria-hidden="true">
                <span>{CHR[read] + 1}. {DATA.chr[CHR[read]].n}</span>
                <b>{DATA.b[read][0]}</b>
                <em>{A.r[read]}</em>
              </div>
            </div>
            <ul className="sr" aria-label="One reading from each chromosome of Example genome A">
              {STOPS.map((n, c) => <li key={c}>{c + 1}. {DATA.chr[c].n}. {DATA.b[n][0]}: {A.r[n]}</li>)}
            </ul>
            <p className="cap">Example genome A{!flat && <button type="button" aria-pressed={paused} onClick={() => setPaused(x => !x)}>{paused ? 'Resume' : 'Pause'}</button>}</p>
          </div>
        </div>

        <div ref={scene(1)} className="scene versus old">
          <div ref={el => { testText.current[0] = el }} className="v-text">
            <h2>Most political tests turn you into two, three or four numbers.</h2>
            <p>Dozens of answers are averaged into each one. The places where you break with your own side disappear.</p>
          </div>
          <div ref={tests} className="tests" aria-hidden="true"><Formats /></div>
          <div ref={el => { testText.current[1] = el }} className="t-caps">
            <ul>{CAPTIONS.map(([n, unit, values]) => <li key={n}><b>{n}</b> {unit}<span>{values}</span></li>)}</ul>
            <p className="hint">Common result formats, drawn with made-up scores.</p>
          </div>
        </div>

        <div ref={scene(2)} className="scene versus new">
          <div className="v-text">
            <h2>Polyaxis gives you {BANDS}.</h2>
            <p>One band for each belief, and no belief is averaged with another. This is a belief genome.</p>
          </div>
          <div ref={slot(1)} className="slot" />
          <p className="hint"><span className="fine">Point at</span><span className="coarse">Tap</span> a band to read it, or a number to see its subject. This is Example genome A.</p>
        </div>

        <div ref={scene(3)} className="scene map">
          <div className="m-text">
            <h2>Your worldview has {SUBJECTS} chromosomes.</h2>
            <div>
              <p>Each chromosome is a subject, divided into regions. Each band is one belief, recorded as a trait. The order is the same for everyone, so you can hold your genome up against anyone else&rsquo;s.</p>
              <ul className="key">
                <li><i className="g" style={{ background: GRAD_CSS }} />which side, and how far</li>
                <li><i style={{ background: 'linear-gradient(90deg,' + NAMED[0] + ' 50%,' + NAMED[1] + ' 50%)' }} />a named answer</li>
                <li><i className="e" />blank, with a reason</li>
              </ul>
            </div>
          </div>
          <div ref={slot(2)} className="slot" />
          <p className="hint"><span className="fine">Point at a band, a region&rsquo;s bracket or a chromosome&rsquo;s number.</span><span className="coarse">Tap a band, or a chromosome&rsquo;s number.</span> This is Example genome A.</p>
        </div>

        <div ref={scene(4)} className="scene pair">
          <div className="m-text">
            <h2>Two people. One label.</h2>
            <div>
              <Who />
              <p>Both are full matches for <b>{SH.name.toLowerCase()}</b>. {SH.agree.every(n => n === SH.core) ? <>Both agree with all {SH.core} of its defining beliefs.</> : <>Of its {SH.core} defining beliefs, A agrees with {ALL(SH.agree[0])} and B with {ALL(SH.agree[1])}. {SH.oppose[0] + SH.oppose[1] === 0 ? 'Neither opposes any.' : 'A opposes ' + SH.oppose[0] + ' and B opposes ' + SH.oppose[1] + '.'}</>}</p>
              <ul className="key">
                <li><i className="k" />supports a defining belief, shown on {SH.traits.length} bands</li>
              </ul>
              <p className="sr">{SH.traits.map(t => DATA.b[t[0]][0]).join(', ')}.</p>
            </div>
          </div>
          <div ref={slot(3)} className="slot" />
          <p className="hint"><span className="fine">Point at</span><span className="coarse">Tap</span> any band to read both answers. <span className="narrow">{HOME.length === FEW.length ? <>These {FEW.length} chromosomes hold all {SH.traits.length} bands.</> : <>All {SH.traits.length} bands are on chromosome{HOME.length > 1 ? 's' : ''} {HOME.map(c => c + 1).join(' and ')}.</>}</span>{SH.offBands !== false && <span className="wide">Some defining beliefs are read from answers that do not color a band.</span>}</p>
        </div>

        <div ref={scene(5)} className="scene pair">
          <div className="m-text">
            <h2>Same label. <span className="nb"><span ref={nDiff} aria-hidden="true">{DATA.count.different}</span><span className="sr">{DATA.count.different}</span> differences.</span></h2>
            <div>
              <Who />
              <p>The same two genomes, with everything back in view. They differ on {DATA.count.different} of the {DATA.count.common} readings they both answered.</p>
              <ul className="key">
                <li><i className="r" />different position ({DATA.count.different - DATA.count.strength})</li>
                <li><i className="y" />same side, different strength ({DATA.count.strength})</li>
              </ul>
            </div>
          </div>
          <div ref={slot(4)} className="slot" />
          <p className="hint"><span className="fine">Point at</span><span className="coarse">Tap</span> any band to read both answers. <span className="narrow">Shown here: {FEW.length}{' of the ' + DATA.chr.length + ' chromosomes, with '}{FEW_DIFF} of the {DATA.count.different} differences.</span></p>
        </div>

        {tip && <div className={'tip ' + tip.at} style={{ left: tip.x, top: tip.y }} aria-hidden="true">
          {tip.group ? <GroupTip g={tip.group} scene={tip.scene} /> : <>
            <span>{CHR[tip.n] + 1}. {DATA.chr[CHR[tip.n]].n}, {REGION[tip.n].toLowerCase()}</span>
            <b>{DATA.b[tip.n][0]}</b>
            {tip.scene >= 4 ? <><p><i>A</i>{A.r[tip.n]}</p><p><i>B</i>{B.r[tip.n]}</p></> : <p>{A.r[tip.n]}</p>}
          </>}
        </div>}
      </div>
    </div>
  )
}

/** Which genome is which, said the same way the drawing says it. */
function Who() {
  return (
    <ul className="who">
      <li><i>A</i>Example A<span className="wide">, left of each pair</span></li>
      <li><i>B</i>Example B<span className="wide">, right of each pair</span></li>
    </ul>
  )
}

/** A whole chromosome lists its regions; a region lists the beliefs in it. Comparison scenes add what the two do there. */
function GroupTip({ g, scene }: { g: Group; scene: number }) {
  const { DATA, TRAIT } = useExamples()
  const size = g.to - g.from, shared = count(g, n => !!TRAIT[n]), names = g.whole ? DATA.chr[g.c].r.map(r => r[0]) : DATA.b.slice(g.from, g.to).map(b => b[0]), most = g.whole ? names.length : 5
  return (
    <>
      <span>{g.whole ? 'Chromosome ' + (g.c + 1) : g.c + 1 + '. ' + DATA.chr[g.c].n}</span>
      <b>{g.name}</b>
      <p>{size} {size === 1 ? 'belief' : 'beliefs'}{g.whole && ' in ' + names.length + ' regions'}{scene === 4 && shared > 0 && ', ' + shared + ' defining'}{scene === 5 && ', A and B differ on ' + count(g, n => DATA.diff[n] > 0)}</p>
      <ul>{names.slice(0, most).map((x, i) => <li key={i}>{x}</li>)}{names.length > most && <li>and {names.length - most} more</li>}</ul>
    </>
  )
}
