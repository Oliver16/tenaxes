'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useExamples } from './landing-context'
import { GRAD_CSS, grad, NAMED, type Try } from './landing-data'

/** What the visitor set: a position on a two-ended band, the index of a named answer, or neither when it stays blank. */
export type Mine = Record<number, { o: number; v: number | null; k: number | null }>
const UNSURE = -1
/** Black or white, whichever reads better on a band's colour. */
function inkOn(c?: string): string | undefined {
  const m = c?.startsWith('#') ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c?.match(/\d+/g)?.map(Number)
  if (!m) return undefined
  const [r, g, b] = m.map(x => { const s = x / 255; return s <= .04 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4 })
  return .2126 * r + .7152 * g + .0722 * b > .19 ? '#17171c' : '#fff'
}

export function TryBand({ tries, mine, onAnswer }: { tries: Try[]; mine: Mine; onAnswer: (band: number, value: Mine[number]) => void }) {
  const { CHR, DATA, INDEX, REGION, SIZE, START } = useExamples()
  const [at, setAt] = useState(0), ask = useRef<HTMLDivElement>(null)
  const t = tries[at], [title, lo, hi] = DATA.b[t.i], named = lo === undefined, m = mine[t.i], c = CHR[t.i]
  const [A, B] = DATA.people
  const colour = (x?: Mine[number]) => (!x ? undefined : x.v !== null ? grad(x.v) : x.k !== null ? NAMED[x.k] : undefined)
  const timer = useRef<ReturnType<typeof setTimeout>>(), arrow = useRef(false), refocus = useRef(false)
  // An option reached with the arrow keys is only a candidate. Enter, Space or a click sets the band.
  const [draft, setDraft] = useState<number | null>(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  // The answered question is replaced, so whoever was in it is taken to the next one instead of losing their place.
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    const q = ask.current?.querySelector<HTMLElement>('input:checked') ?? ask.current?.querySelector<HTMLElement>('input')
    q?.focus({ preventScroll: true })
  }, [at])
  // Same as the survey: choosing an answer is the whole action. The band takes its colour, then the next question arrives.
  const choose = (o: number) => {
    const v = o === UNSURE ? null : t.o[o][1]
    onAnswer(t.i, { o, v: named ? null : v, k: named ? v : null })
    clearTimeout(timer.current); setDraft(null)
    if (at < tries.length - 1) timer.current = setTimeout(() => { refocus.current = !!ask.current?.querySelector('fieldset')?.contains(document.activeElement); setAt(at + 1) }, 1500)
  }
  const pick = (o: number) => {
    if (!arrow.current) return choose(o)
    arrow.current = false; clearTimeout(timer.current); setDraft(o)
  }
  const go = (i: number) => { clearTimeout(timer.current); setDraft(null); setAt(i) }
  const done = Object.keys(mine).length
  const say = () => {
    if (!m) return 'Blank until you answer.'
    if (m.o === UNSURE) return 'Blank, because you were not sure. A blank band says why; it is never guessed.'
    if (named) return m.k === null ? 'Blank, because your answer is outside the listed ones.' : t.o[m.o][0] + '.'
    if (m.v === null) return 'Blank, because neither side is not a position.'
    if (m.v === 0) return 'The middle position.'
    return Math.abs(m.v) === 100 ? 'All the way to “' + (m.v > 0 ? hi : lo) + '”.' : 'Toward “' + (m.v > 0 ? hi : lo) + '”.'
  }
  const pin = (v: number | null, who: string, cls: string) => v === null ? null : <span className={'mark ' + cls} style={{ left: (v + 100) / 2 + '%' }}>{who}</span>
  return (
    <section className="try" aria-labelledby="y-h">
      <div className="in">
        <div className="y-head">
          <h2 id="y-h">One question sets one band. Try it.</h2>
          <p>These are {['zero', 'one', 'two', 'three', 'four', 'five'][tries.length]} real questions from the survey. Nothing you choose here is saved.</p>
        </div>
        <div className="y-grid">
          <div className="y-ask" ref={ask}>
            <div className="y-nav" role="group" aria-label="Choose a question">
              {tries.map((x, i) => {
                const f = colour(mine[x.i])
                return <button key={x.i} type="button" aria-current={i === at ? 'step' : undefined} aria-label={'Question ' + (i + 1) + ': ' + DATA.b[x.i][0] + (mine[x.i] ? ', answered' : '')} onClick={() => go(i)}><i style={f ? { background: f, borderColor: f } : undefined} /></button>
              })}
            </div>
            <p className="sr" role="status">Question {at + 1} of {tries.length}</p>
            <fieldset key={t.i} onKeyDown={e => {
              arrow.current = e.key.startsWith('Arrow')
              if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); choose(Number(e.target.value)) }
            }}>
              <legend>{t.q}</legend>
              {[...t.o.map(x => x[0]), 'Not sure'].map((label, j) => {
                const o = j === t.o.length ? UNSURE : j
                return <label key={label}><input type="radio" name={'try-' + t.i} value={o} checked={(draft ?? m?.o) === o} onChange={() => {}} onClick={() => pick(o)} /><span>{label}</span></label>
              })}
            </fieldset>
            {draft !== null && draft !== m?.o && <p className="y-tip" role="status">Press Enter to set this band.</p>}
            {at === tries.length - 1 && m && <p className="y-end">{done === tries.length ? 'That is all five.' : 'You have answered ' + done + ' of the five.'} <Link href="/d8/survey">Start the survey</Link></p>}
          </div>
          <div className="y-band">
            <div className={'cell' + (colour(m) ? ' full' : '')} style={{ background: colour(m), color: inkOn(colour(m)) }} aria-live="polite"><p>{say()}</p></div>
            <h3>{title}</h3>
            {named
              ? <ul className="shades" aria-label="The named answers, which have no direction">{t.o.map((x, k) => x[1] !== null && <li key={k} className={m?.k === x[1] ? 'on' : undefined}><i style={{ background: NAMED[x[1]] }} />{x[0]}</li>)}</ul>
              : <div className="scale">
                <div className="track" style={{ background: GRAD_CSS }}>
                  {m && (A.v[t.i] === B.v[t.i] ? pin(A.v[t.i], 'A, B', 'a') : <>{pin(A.v[t.i], 'A', 'a')}{pin(B.v[t.i], 'B', 'b')}</>)}{pin(m?.v ?? null, 'You', 'you')}
                </div>
                <div className="ends"><span>{lo}</span><span>{hi}</span></div>
              </div>}
            <p className={'others' + (m ? '' : ' wait')}>{m ? <><b>Example A:</b> {A.r[t.i]}. <b>Example B:</b> {B.r[t.i]}.</> : 'Answer to see where the two examples stand.'}</p>
            <div className="home">
              <svg viewBox={'0 0 ' + (SIZE[c] * 20 + 2) + ' 30'} preserveAspectRatio="xMinYMid" aria-hidden="true">
                <defs><clipPath id="d8l-try"><rect x="1" y="4" width={SIZE[c] * 20} height="22" rx="11" /></clipPath></defs>
                <g clipPath="url(#d8l-try)">
                  {Array.from({ length: SIZE[c] }, (_, k) => {
                    const n = START[c] + k, f = colour(mine[n])
                    return <rect key={k} x={1 + k * 20} y="4" width="20" height="22" fill={f ?? '#fff'} stroke="#dcd8e8" strokeWidth=".8" />
                  })}
                </g>
                <rect className="shell" x="1" y="4" width={SIZE[c] * 20} height="22" rx="11" />
                <rect className="here" x={1 + INDEX[t.i] * 20} y="1.5" width="20" height="27" rx="2" />
              </svg>
              <p>Chromosome {c + 1}, {DATA.chr[c].n}. Region: {REGION[t.i]}.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
