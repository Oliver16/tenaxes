'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointer } from 'react'
import Link from 'next/link'
import { CHR, DATA, GRAD_CSS, NAMED, REGION, SIZE, START } from './landing-data'
import { draw, hit, span, tally, type Box, type Pose, type Slots } from './landing-stage'

const [A, B] = DATA.people, SH = DATA.shared
/** The hero reads one clear answer from each chromosome in turn. */
const STOPS = DATA.chr.map((_, c) => {
  const all = Array.from({ length: SIZE[c] }, (_, k) => START[c] + k).filter(n => A.v[n] !== null && Math.abs(A.v[n] as number) === 100 && A.r[n].length < 26 && !/^(dis)?agrees?$/i.test(A.r[n]) && !/^(Oppose|Support|Reject|Affirm)$/.test(A.r[n]))
  const any = Array.from({ length: SIZE[c] }, (_, k) => START[c] + k).filter(n => A.v[n] !== null && Math.abs(A.v[n] as number) === 100)
  const pool = all.length ? all : any
  return pool[Math.floor(pool.length / 2)] ?? START[c]
})
const POSES: Pose[] = [
  { unroll: 0, fold: 0, split: 0, dim: 0, lift: 0, count: 0 }, { unroll: 1, fold: 0, split: 0, dim: 0, lift: 0, count: 0 },
  { unroll: 1, fold: 1, split: 0, dim: 0, lift: 0, count: 0 }, { unroll: 1, fold: 1, split: 1, dim: 1, lift: 0, count: 0 },
  { unroll: 1, fold: 1, split: 1, dim: 0, lift: 1, count: 1 },
]
const poseAt = (p: number): Pose => ({ unroll: span(p, .18, 1), fold: span(p, 1.4, 2.2), split: span(p, 2.7, 3.1), dim: span(p, 2.8, 3.15) * (1 - span(p, 3.85, 4.15)), lift: span(p, 3.85, 4.15), count: span(p, 3.92, 4.8) })
const FADES = [[-2, -1, .12, .4], [.93, 1.08, 1.4, 1.58], [2, 2.2, 2.58, 2.74], [2.8, 3, 3.72, 3.88], [3.94, 4.12, 9, 10]]

type Tip = { n: number; x: number; y: number; both: boolean } | null

export default function LandingStage() {
  const wrap = useRef<HTMLDivElement>(null), pin = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  const scenes = useRef<(HTMLDivElement | null)[]>([]), slotEls = useRef<(HTMLDivElement | null)[]>([])
  const nDiff = useRef<HTMLSpanElement>(null)
  const [flat, setFlat] = useState(false)
  const [stop, setStop] = useState(0)
  const [paused, setPaused] = useState(false)
  const [ringHover, setRingHover] = useState(-1)
  const [tip, setTip] = useState<Tip>(null)
  const st = useRef({ slots: null as Slots | null, p: 0, goal: 0, grow: 0, hover: -1, scan: STOPS[0], columns: true, flat: false, raf: 0, dirty: true, seen: true })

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
    const m = { hover: s.hover, scan: s.scan, grow: s.grow }
    if (s.flat) POSES.forEach(p => draw(g, s.slots as Slots, p, { ...m, hover: -1, grow: 1 }, s.columns))
    else draw(g, s.slots, poseAt(s.p), m, s.columns)
    if (nDiff.current) nDiff.current.textContent = String(tally(s.flat ? 1 : poseAt(s.p).count))
  }, [])

  const wake = useCallback(() => {
    const s = st.current
    s.dirty = true
    if (s.raf) return
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(50, now - last); last = now
      const gap = s.goal - s.p
      s.p = Math.abs(gap) < .0008 ? s.goal : s.p + gap * (1 - Math.exp(-dt / 70))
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
      const o = el.getBoundingClientRect()
      const box = (i: number): Box => { const r = (slotEls.current[i] as HTMLElement).getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height } }
      s.slots = { ring: box(0), strip: box(1), kar: box(2), same: box(3), cmp: box(4) }
      s.columns = o.width >= 820
      // keep the backing store under the size phones refuse to draw
      const k = Math.min(devicePixelRatio || 1, 3, Math.sqrt(14e6 / (o.width * o.height)))
      const W = Math.round(o.width * k), H = Math.round(o.height * k)
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
      // resizing a canvas empties it, so redraw before the browser shows the frame
      paint()
    }
    const scroll = () => {
      const o = w.getBoundingClientRect(), h = el.clientHeight || 1
      const p = s.flat ? 0 : Math.min(o.height / h - 1, Math.max(0, -o.top / h))
      if (p === s.goal) return
      s.goal = p
      if (s.hover >= 0) { s.hover = -1; setTip(null); setRingHover(-1) }
      wake()
    }
    measure(); scroll()
    if (s.goal > .5 && s.grow < 1) { s.grow = 1; s.p = s.goal }
    wake()
    const ro = new ResizeObserver(() => { if (mounted()) { measure(); scroll(); wake() } })
    ro.observe(el); slotEls.current.forEach(x => x && ro.observe(x))
    addEventListener('scroll', scroll, { passive: true })
    return () => { ro.disconnect(); removeEventListener('scroll', scroll); if (s.raf) cancelAnimationFrame(s.raf); s.raf = 0 }
  }, [flat, wake, paint])

  // The hero's reader moves on every few seconds until someone pauses it, points at the ring or scrolls away.
  useEffect(() => {
    if (flat || paused || ringHover >= 0) return
    const id = setInterval(() => { if (st.current.goal < .15 && !document.hidden) setStop(x => (x + 1) % STOPS.length) }, 3200)
    return () => clearInterval(id)
  }, [flat, paused, ringHover])
  useEffect(() => { st.current.scan = STOPS[stop]; wake() }, [stop, wake])

  const point = (e: RPointer) => {
    const s = st.current, el = pin.current
    if (!s.slots || !el) return
    const o = el.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top
    let n = -1, which = 0
    if (s.flat) POSES.forEach((p, i) => { if (n < 0) { const f = hit(x, y, s.slots as Slots, p, s.columns); if (f >= 0) { n = f; which = i } } })
    else { const p = poseAt(s.p); n = hit(x, y, s.slots, p, s.columns); which = p.lift > .5 ? 4 : p.split > .5 ? 3 : p.fold > .5 ? 2 : p.unroll > .5 ? 1 : 0 }
    if (n !== s.hover) { s.hover = n; wake() }
    setRingHover(which === 0 ? n : -1)
    setTip(n >= 0 && which > 0 ? { n, x: Math.min(Math.max(x, 140), o.width - 140), y, both: which >= 3 } : null)
  }
  const leave = () => { const s = st.current; if (s.hover >= 0) { s.hover = -1; wake() } setTip(null); setRingHover(-1) }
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
            <p>Polyaxis is a political assessment that reads 412 separate beliefs and draws every one of them. The result is your belief genome.</p>
            <div className="acts">
              <Link className="cta" href="/d8/survey" onFocus={e => { if (st.current.goal > .1 && e.currentTarget.matches(':focus-visible')) top() }}>Start the survey</Link>
              <Link className="more" href="/methodology" onFocus={e => { if (st.current.goal > .1 && e.currentTarget.matches(':focus-visible')) top() }}>Read the methodology</Link>
            </div>
          </div>
          <div className="h-ring">
            <div ref={slot(0)} className="slot">
              <div className="core">
                <span>{CHR[read] + 1}. {DATA.chr[CHR[read]].n}</span>
                <b>{DATA.b[read][0]}</b>
                <em>{A.r[read]}</em>
              </div>
            </div>
            <p className="cap">Example genome A{!flat && <button type="button" aria-pressed={paused} onClick={() => setPaused(x => !x)}>{paused ? 'Resume' : 'Pause'}</button>}</p>
          </div>
        </div>

        <div ref={scene(1)} className="scene versus">
          <div className="v-text">
            <h2>Most political tests turn you into two, three or four numbers.</h2>
            <p>An average hides the places where you break with your own side. Polyaxis never averages one belief with another.</p>
          </div>
          <div className="v-rows">
            <div className="v-four">
              <p><b>4</b> readings from a four-axis test</p>
              <div aria-hidden="true">{[34, 61, 46, 72].map(x => <i key={x}><u style={{ left: x + '%' }} /></i>)}</div>
            </div>
            <div className="v-all">
              <p><b>412</b> bands in a belief genome</p>
              <div ref={slot(1)} className="slot" />
            </div>
          </div>
        </div>

        <div ref={scene(2)} className="scene map">
          <div className="m-text">
            <h2>Every belief has its own place.</h2>
            <div>
              <p>412 bands in 18 chromosomes, one for each subject, and 56 bracketed regions. The order is the same for everyone, so any two people can be laid side by side.</p>
              <ul className="key">
                <li><i className="g" style={{ background: GRAD_CSS }} />which side, and how far</li>
                <li><i style={{ background: 'linear-gradient(90deg,' + NAMED[0] + ' 50%,' + NAMED[1] + ' 50%)' }} />a named answer</li>
                <li><i className="e" />blank, with a reason</li>
              </ul>
            </div>
          </div>
          <div ref={slot(2)} className="slot" />
          <p className="hint"><span className="fine">Point at</span><span className="coarse">Tap</span> any band to read it. This is Example genome A.</p>
        </div>

        <div ref={scene(3)} className="scene pair">
          <div className="m-text">
            <h2>Same label: {SH.name.toLowerCase()}.</h2>
            <div>
              <p>Examples A and B are both full matches. Of its {SH.core} defining beliefs, A agrees with {SH.agree[0]} and B with {SH.agree[1]}. {SH.oppose[0] + SH.oppose[1] === 0 ? 'Neither opposes any.' : 'A opposes ' + SH.oppose[0] + ' and B opposes ' + SH.oppose[1] + '.'}</p>
              <ul className="key">
                <li><i className="k" />supports a defining belief, shown on {SH.traits.length} bands</li>
              </ul>
              <p className="traits">{SH.traits.map(t => DATA.b[t[0]][0]).join(', ')}.</p>
            </div>
          </div>
          <div ref={slot(3)} className="slot" />
          <p className="hint"><span className="wide">Left half and left mark: Example A. Right half and right mark: Example B.</span><span className="narrow">Top half and top mark: Example A. Bottom: Example B.</span> <span className="wide">Some defining beliefs are read from answers that do not color a band.</span></p>
        </div>

        <div ref={scene(4)} className="scene pair">
          <div className="m-text">
            <h2>Same label. <span className="nb"><span ref={nDiff} aria-hidden="true">{DATA.count.different}</span><span className="sr">{DATA.count.different}</span> differences.</span></h2>
            <div>
              <p>The same two genomes, with everything back in view. They differ on {DATA.count.different} of the {DATA.count.common} readings they both answered.</p>
              <ul className="key">
                <li><i className="r" />different position ({DATA.count.different - DATA.count.strength})</li>
                <li><i className="y" />same side, different strength ({DATA.count.strength})</li>
              </ul>
            </div>
          </div>
          <div ref={slot(4)} className="slot" />
          <p className="hint"><span className="wide">Left half of each band: Example A. Right half: Example B.</span><span className="narrow">Top half of each band: Example A. Bottom half: Example B.</span></p>
        </div>

        {tip && <div className={'tip' + (tip.y < 190 ? ' below' : '')} style={{ left: tip.x, top: tip.y }} aria-hidden="true">
          <span>{CHR[tip.n] + 1}. {DATA.chr[CHR[tip.n]].n}, {REGION[tip.n].toLowerCase()}</span>
          <b>{DATA.b[tip.n][0]}</b>
          {tip.both ? <><p><i>A</i>{A.r[tip.n]}</p><p><i>B</i>{B.r[tip.n]}</p></> : <p>{A.r[tip.n]}</p>}
        </div>}
      </div>
    </div>
  )
}
