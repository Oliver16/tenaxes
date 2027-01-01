'use client'

import { useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { CHR, DATA, grad } from './landing-data'
import { arc, tick } from './landing-stage'
import { useReveal } from './landing-reveal'
import raw from './landing-tension.json'

type Pair = { i: number; v: [number, number]; lo: string; hi: string; q: string[]; a: string[] }
const { total, w, pairs } = raw as unknown as { total: number; w: (number | null)[]; pairs: Pair[] }

const MID = 368, AMP = 74
/** A point on a band's own scale, from one of its ends at the inner circle to the other at the outer one. */
const spot = (n: number, v: number) => tick(n, v / 100, v / 100, MID, AMP).slice(0, 2)
const f = (x: number) => x.toFixed(1)
const middle = (c: number) => { let a = CHR.indexOf(c), b = CHR.lastIndexOf(c); return Math.round((a + b) / 2) }

/** Where a person's principle and their choice in a case come apart, drawn from the sample profile. */
export function Tension() {
  const ring = useRef<HTMLDivElement>(null), state = useReveal(ring)
  const [at, setAt] = useState(0)
  const pick = pairs[at], go = (k: number) => setAt((k + pairs.length) % pairs.length)
  return (
    <section className={'tension ' + state} aria-labelledby="t-h">
      <div className="in">
        <div className="t-head">
          <h2 id="t-h">Then it shows you where your own answers pull apart.</h2>
          <p>The survey asks what you think in principle, then puts you in a concrete case. When the two point different ways, your genome marks the band.</p>
        </div>
        <div className="t-grid">
          <div ref={ring} className="t-ring">
            <svg viewBox="-16 -16 1032 1032" aria-hidden="true">
              {[-1, 0, 1].map(k => <circle key={k} className={k ? 'rim' : 'rim mid'} cx="500" cy="500" r={MID + k * AMP} />)}
              {DATA.chr.map((c, i) => { const [x, y] = tick(middle(i), 0, 0, 496, 0); return <g key={c.n} className={CHR[pick.i] === i ? 'chr on' : 'chr'}><path d={arc(i, 466)} /><text x={f(x)} y={f(y)}>{i + 1}</text></g> })}
              {w.map((v, n) => { if (v === null || pairs.some(p => p.i === n)) return null; const [x, y] = spot(n, v); return <circle key={n} className="rest" cx={f(x)} cy={f(y)} r="3.4" fill={grad(v)} /> })}
              {pairs.map((p, k) => {
                const a = spot(p.i, p.v[0]), b = spot(p.i, p.v[1]), rim = tick(p.i, -1.25, 1.2, MID, AMP)
                return (
                  <g key={p.i} className={k === at ? 'pull on' : 'pull'} onClick={() => setAt(k)}
                    style={{ '--x': f(a[0] - b[0]) + 'px', '--y': f(a[1] - b[1]) + 'px', '--k': Math.round(p.i / 412 * 9) } as CSSProperties}>
                    <line className="touch" x1={f(rim[0])} y1={f(rim[1])} x2={f(rim[2])} y2={f(rim[3])} />
                    <line className="bar" pathLength="1" x1={f(a[0])} y1={f(a[1])} x2={f(b[0])} y2={f(b[1])} />
                    <circle className="said" cx={f(a[0])} cy={f(a[1])} r="11" fill={grad(p.v[0])} />
                    <circle className="chose" cx={f(b[0])} cy={f(b[1])} r="9.5" stroke={grad(p.v[1])} />
                  </g>
                )
              })}
            </svg>
            <div className="t-core" aria-hidden="true">
              <span>{CHR[pick.i] + 1}. {DATA.chr[CHR[pick.i]].n}</span>
              <b>{DATA.b[pick.i][0]}</b>
            </div>
          </div>

          <div className="t-read">
            <div className="t-nav">
              <button type="button" aria-label="Previous pair" onClick={() => go(at - 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
              <button type="button" aria-label="Next pair" onClick={() => go(at + 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
              <p aria-live="polite">{at + 1} of {pairs.length}<span className="sr">: {DATA.b[pick.i][0]}</span></p>
            </div>
            <div className="t-pairs">
              {pairs.map((p, k) => (
                <article key={p.i} className={k === at ? 'on' : undefined} aria-hidden={k !== at}>
                  <h3>{DATA.b[p.i][0]}</h3>
                  <div className="scale" aria-hidden="true">
                    <i className="bar" style={{ left: 50 + Math.min(...p.v) / 2 + '%', width: Math.abs(p.v[0] - p.v[1]) / 2 + '%' }} />
                    <i className="said" style={{ left: 50 + p.v[0] / 2 + '%', background: grad(p.v[0]) }} />
                    <i className="chose" style={{ left: 50 + p.v[1] / 2 + '%', borderColor: grad(p.v[1]) }} />
                  </div>
                  <p className="ends"><span>{p.lo}</span><span>{p.hi}</span></p>
                  <dl>
                    {['In principle', 'In this case'].map((when, j) => (
                      <div key={when}>
                        <dt><i className={j ? 'chose' : 'said'} style={j ? { borderColor: grad(p.v[1]) } : { background: grad(p.v[0]) }} />{when}</dt>
                        <dd>{p.q[j]} <b>{p.a[j]}.</b></dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </div>
          </div>
        </div>
        <div className="t-end">
          <p>These are called tensions. They are prompts to look again, not verdicts. Only you know which detail made the difference.</p>
          <p>This is the sample profile, a fictional person with {total} pairs worth a second look. <Link href="/sample#view=tensions">See all {total}</Link></p>
        </div>
      </div>
    </section>
  )
}
