'use client'

import { useCallback, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import LandingStage from './landing-stage-view'
import { Matches } from './landing-matches'
import { Tension } from './landing-tension'
import { TryBand, type Mine } from './landing-try'
import { BANDS } from '@/lib/d8/bands'
import { ExampleData, useExamples } from './landing-context'
import { grad, NAMED, type Examples, type Tensions, type Try } from './landing-data'
import './landing.css'

export default function Landing({ data, tensions, tries }: { data: Examples; tensions: Tensions; tries: Try[] }) {
  const [mine, setMine] = useState<Mine>({})
  const set = useCallback((band: number, value: Mine[number]) => setMine(m => ({ ...m, [band]: value })), [])
  return (
    <ExampleData data={data} tensions={tensions}><main className="d8l">
      <div className="snaps" aria-hidden="true">{[0, .25, .5, .75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75, 4, 4.25, 4.5, 4.75, 5, 6].map(at => <i key={at} className={at % 1 ? 'half' : at === 6 ? 'rest' : undefined} style={{ '--at': at } as CSSProperties} />)}</div>
      <LandingStage />
      <TryBand tries={tries} mine={mine} onAnswer={set} />
      <Tension />
      <Matches />
      <Privacy />
      <Close mine={mine} />
    </main></ExampleData>
  )
}

function Privacy() {
  return (
    <section className="privacy" aria-labelledby="p-h">
      <div className="in">
        <h2 id="p-h">Your results are private unless you choose to share them.</h2>
        <div>
          <p>You can make a link that opens a read-only copy of your results, or give a friend a code that lays your position on each band beside theirs. A band comes from one question, so either can reveal your exact answers.</p>
          <p>Your name is not on either unless you add one to the link. Both work until you turn them off, and you can give them an end date.</p>
          <p className="p-more"><Link href="/methodology">Read the methodology</Link></p>
        </div>
      </div>
    </section>
  )
}

/** The same ring with nothing in it, apart from any bands the visitor set further up the page. */
function Close({ mine }: { mine: Mine }) {
  const { CHR, DATA, stage: { arc, tick } } = useExamples()
  const set = Object.values(mine).filter(x => x.v !== null || x.k !== null).length
  return (
    <section className="close" aria-labelledby="c-h">
      <svg viewBox="0 0 1000 1000" aria-hidden="true">
        <circle cx="500" cy="500" r="392" />
        {DATA.chr.map((c, i) => <path key={c.n} d={arc(i, 478)} />)}
        {CHR.map((_, n) => {
          const m = mine[n], v = m?.v ?? null, k = m?.k ?? null, blank = v === null && k === null
          const [h0, h1] = blank ? [-.09, .09] : v === null ? [-.35, .35] : v === 0 ? [-.12, .12] : [0, v / 100]
          const [x1, y1, x2, y2] = tick(n, h0, h1).map(x => x.toFixed(2))
          return <line key={n} x1={x1} y1={y1} x2={x2} y2={y2} className={blank ? undefined : 'set'} style={blank ? undefined : { stroke: v !== null ? grad(v) : NAMED[(k as number) % NAMED.length] }} />
        })}
      </svg>
      <div className="c-in">
        <h2 id="c-h">This one is yours.</h2>
        <p>{set ? 'You set ' + set + ' of its ' + BANDS + ' bands on this page, for practice. ' : 'All ' + BANDS + ' bands are blank until you answer. '}Your answers determine the follow-ups.</p>
        <Link className="cta" href="/d8/survey">Start the survey</Link>
        <p className="len">Allow about 90 minutes. Progress saves automatically, so you can stop and come back.</p>
      </div>
    </section>
  )
}
