'use client'

import { useCallback, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { DATA } from './landing-data'
import LandingStage from './landing-stage-view'
import { TryBand, type Mine } from './landing-try'
import { arc, tick } from './landing-stage'
import { CHR, grad, NAMED } from './landing-data'
import './landing.css'

const LEVELS = ['Strongly agree', 'Agree', 'Neither', 'Disagree', 'Strongly disagree']

export default function Landing() {
  const [mine, setMine] = useState<Mine>({})
  const set = useCallback((band: number, value: Mine[number]) => setMine(m => ({ ...m, [band]: value })), [])
  return (
    <main className="d8l">
      <div className="snaps" aria-hidden="true">{[0, .5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6].map(at => <i key={at} className={at % 1 ? 'half' : at === 6 ? 'rest' : undefined} style={{ '--at': at } as CSSProperties} />)}</div>
      <LandingStage />
      <TryBand mine={mine} onAnswer={set} />
      <Tension />
      <Matches />
      <Privacy />
      <Close mine={mine} />
    </main>
  )
}

/** One question asked twice with two words changed, and the two examples crossing each other. */
function Tension() {
  const { q, a } = DATA.tension, topics = ['gun sales', 'immigration']
  const [head, tail] = q[0].split(topics[0])
  const y = (s: string) => LEVELS.indexOf(s) * 25
  return (
    <section className="tension" aria-labelledby="t-h">
      <div className="in">
        <h2 id="t-h">Then it shows you where your own answers pull apart.</h2>
        <div className="t-grid">
          <div>
            <p className="t-q">{head}<span className="swap">{topics.map((t, i) => <b key={t}>{t}{!i && <i> or </i>}</b>)}</span>{tail}</p>
            <p className="t-note">The survey asks this both ways. Our two example genomes each changed their answer when the subject changed, and they changed it in opposite directions.</p>
          </div>
          <figure className="slope">
            <figcaption className="sr">
              Example genome A answered {a[0][0].toLowerCase()} for gun sales and {a[0][1].toLowerCase()} for immigration.
              Example genome B answered {a[1][0].toLowerCase()} for gun sales and {a[1][1].toLowerCase()} for immigration.
            </figcaption>
            <div className="s-top" aria-hidden="true">{topics.map(t => <b key={t}>{t}</b>)}</div>
            <div className="s-plot" aria-hidden="true">
              <ul>{LEVELS.map((l, i) => <li key={l} style={{ top: i * 25 + '%' }}><span>{l}</span></li>)}</ul>
              <div className="s-lines">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                  {a.map((x, i) => <line key={i} className={'l' + i} x1="0" x2="100" y1={y(x[0])} y2={y(x[1])} vectorEffect="non-scaling-stroke" />)}
                </svg>
                {a.map((x, i) => x.map((v, j) => <i key={i + '-' + j} className={'dot l' + i} style={{ left: j * 100 + '%', top: y(v) + '%' }}>{'AB'[i]}</i>))}
              </div>
            </div>
          </figure>
        </div>
        <p className="t-end">Pairs like this are called tensions. Some set a principle beside a concrete case; others change who is involved. They are prompts to look again, not verdicts. Only you know which detail made the difference.</p>
      </div>
    </section>
  )
}

const VIEWS = [
  { id: 1, label: 'Example A' },
  { id: 2, label: 'Example B' },
  { id: 3, label: 'Both' },
]

function Matches() {
  const [view, setView] = useState(1)
  const on = (m: number) => (view === 3 ? m === 3 : (m & view) > 0)
  const count = DATA.names.filter(x => on(x[1])).length, s = DATA.shared
  return (
    <section className="matches" aria-labelledby="m-h">
      <div className="in">
        <div className="m-head">
          <h2 id="m-h">You will probably fit more than one label.</h2>
          <p>Your answers are compared with 82 political traditions, tendencies and positions, each on its own defining beliefs. Many overlap or answer different questions, so several can fit at once. You see which ones you hold, where you agree and where you differ. There is no similarity percentage.</p>
        </div>
        <div className="m-bar">
          <div className="seg" role="group" aria-label="Whose matches to show">
            {VIEWS.map(v => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>)}
          </div>
          <p aria-live="polite">{view === 3 ? <><b>{count}</b> full matches in common</> : <><b>{count}</b> full matches</>}</p>
        </div>
        <ul className="wall">
          {DATA.names.map(([n, m]) => <li key={n} className={on(m) ? 'on' : undefined}>{n}{on(m) && <span className="sr"> (full match)</span>}</li>)}
        </ul>
        <p className="m-foot"><b>{s.name}</b> is on both lists. Example A agrees with {s.agree[0]} of its {s.core} defining beliefs and Example B with {s.agree[1] === s.core ? 'all ' + s.core : s.agree[1]}. Neither opposes any of them. These are the same two genomes that differ on {DATA.count.different} bands.</p>
      </div>
    </section>
  )
}

function Privacy() {
  return (
    <section className="privacy" aria-labelledby="p-h">
      <div className="in">
        <h2 id="p-h">Your results are private unless you choose to share them.</h2>
        <div>
          <p>To compare with someone, you create a link. It shares your position on each band. A band comes from one question, so nearly every displayed position can reveal your exact answer.</p>
          <p>The link does not include your name, your follow-up answers or your profile matches. It expires after 30 days, and you can revoke it sooner.</p>
          <p className="p-more"><Link href="/methodology">Read the methodology</Link></p>
        </div>
      </div>
    </section>
  )
}

/** The same ring with nothing in it, apart from any bands the visitor set further up the page. */
function Close({ mine }: { mine: Mine }) {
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
        <p>{set ? 'You set ' + set + ' of its 412 bands on this page, for practice. ' : 'All 412 bands are blank until you answer. '}The survey draws from 705 questions. You start with 556 decisions, grouped on fewer screens. Your answers determine the follow-ups.</p>
        <Link className="cta" href="/d8/survey">Start the survey</Link>
        <p className="len">Plan for 90 minutes or more. Progress saves automatically, so you can stop and come back.</p>
      </div>
    </section>
  )
}
